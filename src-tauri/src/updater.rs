use anyhow::{Context, Result};
use futures_util::StreamExt;
use regex::Regex;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter};
use zip::ZipArchive;

use crate::config::read_build_info;
use crate::models::{
    BuildInfo, LauncherConfig, ReleaseAssetInfo, ReleaseInfo, UpdateProgressEvent,
};
use crate::util::tr;

const GITHUB_RELEASES_URL: &str = "https://api.github.com/repos/larpcity/larp/releases?per_page=15";
const CODEBERG_ORG_RELEASES_URL: &str =
    "https://codeberg.org/api/v1/repos/larpcity/larp/releases?limit=15";
const OFFICIAL_DOWNLOAD_PREFIXES: [&str; 2] = [
    "https://github.com/larpcity/larp/releases/download/",
    "https://codeberg.org/larpcity/larp/releases/download/",
];
const USER_AGENT: &str = concat!("LARP-Launcher/", env!("CARGO_PKG_VERSION"));

#[derive(Deserialize)]
struct ApiAsset {
    name: String,
    browser_download_url: String,
    #[serde(default)]
    size: u64,
    /// GitHub Releases native digest field (e.g. `"sha256:5476a555..."`, used in LarpCity v1.2.4+).
    #[serde(default)]
    digest: Option<String>,
}

#[derive(Deserialize)]
struct ApiRelease {
    tag_name: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    published_at: String,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    body: Option<String>,
    #[serde(default)]
    html_url: String,
    #[serde(default)]
    assets: Vec<ApiAsset>,
}

fn parse_cache_impact(body: &str) -> String {
    if let Ok(re) = Regex::new(
        r"(?i)shader\s*(?:/\s*pipeline)?\s*cache\s*impact[^:\r\n]*:\s*\*?\*?(NONE|PARTIAL|FULL)",
    ) {
        if let Some(cap) = re.captures(body) {
            return cap[1].to_ascii_uppercase();
        }
    }
    // v1.3.0+ multi-line heading section:
    // ### Shader cache impact
    // - **Coming from `v1.3.0-rc.1`...: NONE.**
    // - **Coming from `v1.2.x`: FULL, once.**
    if let Ok(sec_re) =
        Regex::new(r"(?im)^#{1,4}\s*shader\s*(?:/\s*pipeline)?\s*cache\s*impact[^\r\n]*$")
    {
        if let Some(m) = sec_re.find(body) {
            let after = &body[m.end()..];
            let section = if let Ok(next_h) = Regex::new(r"(?m)^#{1,4}\s+") {
                if let Some(nm) = next_h.find(after) {
                    &after[..nm.start()]
                } else {
                    after
                }
            } else {
                after
            };
            if let Ok(tok_re) = Regex::new(r"(?i):\s*\*?\*?(NONE|PARTIAL|FULL)\b") {
                let mut has_full = false;
                let mut has_partial = false;
                let mut has_none = false;
                for cap in tok_re.captures_iter(section) {
                    match cap[1].to_ascii_uppercase().as_str() {
                        "FULL" => has_full = true,
                        "PARTIAL" => has_partial = true,
                        "NONE" => has_none = true,
                        _ => {}
                    }
                }
                // Prefer worst-case impact (e.g. stable v1.2.x -> v1.3.0 is FULL even if RC -> v1.3.0 is NONE).
                if has_full {
                    return "FULL".into();
                }
                if has_partial {
                    return "PARTIAL".into();
                }
                if has_none {
                    return "NONE".into();
                }
            }
        }
    }
    if let Ok(re) = Regex::new(r"(?i)cache:\s*\*?\*?(NONE|PARTIAL|FULL)") {
        if let Some(cap) = re.captures(body) {
            return cap[1].to_ascii_uppercase();
        }
    }
    let lc = body.to_ascii_lowercase();
    if lc.contains("no shader/pipeline recompile")
        || lc.contains("no shader recompile")
        || lc.contains("no recompile")
        || lc.contains("no rebuild")
        || lc.contains("keeps your shader cache and pipelines")
    {
        return "NONE".into();
    }
    if lc.contains("rebuilds some pipelines")
        || lc.contains("shader translations are kept")
        || lc.contains("partial recompile")
    {
        return "PARTIAL".into();
    }
    if lc.contains("recompiles the shader cache")
        || lc.contains("recompiles all shaders")
        || lc.contains("full recompile")
    {
        return "FULL".into();
    }
    "UNKNOWN".into()
}

fn parse_asset_digest(digest: Option<&str>) -> Option<String> {
    let raw = digest?.trim();
    let hex = raw
        .strip_prefix("sha256:")
        .or_else(|| raw.strip_prefix("SHA256:"))
        .unwrap_or(raw)
        .trim();
    if hex.len() == 64 && hex.bytes().all(|b| b.is_ascii_hexdigit()) {
        Some(hex.to_ascii_uppercase())
    } else {
        None
    }
}

fn parse_sha256_table(body: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    // 1. Markdown table rows: | `larp-v1.2.0-windows-UPDATE.zip` | 16.65 MB | `CF42...` |
    if let Ok(re) = Regex::new(r"`([^`]+\.zip)`[^\r\n]*?`([A-Fa-f0-9]{64})`") {
        for cap in re.captures_iter(body) {
            map.insert(cap[1].to_ascii_lowercase(), cap[2].to_ascii_uppercase());
        }
    }
    // 2. v1.3.0+ fenced code block rows: larp-v1.3.0-windows-UPDATE.zip   19497E9D...
    if let Ok(re) = Regex::new(r"(?m)^\s*([^\s`|]+\.zip)\s+([A-Fa-f0-9]{64})\s*$") {
        for cap in re.captures_iter(body) {
            map.entry(cap[1].to_ascii_lowercase())
                .or_insert_with(|| cap[2].to_ascii_uppercase());
        }
    }
    // 3. Standard sha256sum format: <64-hex>  *larp-v1.3.0-windows-UPDATE.zip
    if let Ok(re) = Regex::new(r"(?m)^\s*([A-Fa-f0-9]{64})\s+\*?([^\s`|]+\.zip)\s*$") {
        for cap in re.captures_iter(body) {
            map.entry(cap[2].to_ascii_lowercase())
                .or_insert_with(|| cap[1].to_ascii_uppercase());
        }
    }
    map
}

fn classify_asset(name: &str) -> (String, String) {
    let lc = name.to_ascii_lowercase();
    let kind = if lc.contains("update") {
        "update".into()
    } else if lc.contains("full") {
        "full".into()
    } else {
        "other".into()
    };

    let channel = if lc.contains("linux") || lc.contains("proton") {
        "linux".into()
    } else if lc.contains("amd") {
        "amd".into()
    } else if lc.contains("windows") || lc.contains("nvidia") {
        "nvidia".into()
    } else {
        "other".into()
    };
    (kind, channel)
}

fn convert_releases(raw: Vec<ApiRelease>, source: &str) -> Vec<ReleaseInfo> {
    raw.into_iter()
        .filter(|r| !r.draft && !r.assets.is_empty())
        .map(|r| {
            let body = r.body.unwrap_or_default();
            let impact = parse_cache_impact(&body);
            let sha_map = parse_sha256_table(&body);
            let assets = r
                .assets
                .into_iter()
                .filter(|a| a.name.to_ascii_lowercase().ends_with(".zip"))
                .map(|a| {
                    let (kind, channel) = classify_asset(&a.name);
                    let sha256 = parse_asset_digest(a.digest.as_deref())
                        .or_else(|| sha_map.get(&a.name.to_ascii_lowercase()).cloned());
                    ReleaseAssetInfo {
                        name: a.name,
                        download_url: a.browser_download_url,
                        size_bytes: a.size,
                        sha256,
                        kind,
                        channel,
                    }
                })
                .collect();

            ReleaseInfo {
                tag_name: r.tag_name,
                name: r.name,
                published_at: r.published_at,
                prerelease: r.prerelease,
                body,
                html_url: r.html_url,
                source: source.into(),
                shader_cache_impact: impact,
                assets,
            }
        })
        .collect()
}

fn http_client(timeout_secs: Option<u64>) -> Result<reqwest::Client> {
    let mut b = reqwest::Client::builder().user_agent(USER_AGENT);
    if let Some(t) = timeout_secs {
        b = b.timeout(std::time::Duration::from_secs(t));
    }
    // Downloads are long: bound connect/read stalls instead of the whole transfer.
    b = b
        .connect_timeout(std::time::Duration::from_secs(20))
        .read_timeout(std::time::Duration::from_secs(60));
    Ok(b.build()?)
}

/// Fetches releases from the official GitHub repository, with the official
/// Codeberg mirror (`larpcity/larp`) as a listing fallback.
pub async fn fetch_releases() -> Result<Vec<ReleaseInfo>> {
    let client = http_client(Some(20))?;
    let last_err;
    match client.get(GITHUB_RELEASES_URL).send().await {
        Ok(resp) if resp.status().is_success() => {
            if let Ok(raw) = resp.json::<Vec<ApiRelease>>().await {
                return Ok(convert_releases(raw, "github"));
            }
            last_err = "GitHub: resposta inválida".into();
        }
        Ok(resp) => last_err = format!("GitHub: HTTP {}", resp.status()),
        Err(e) => last_err = format!("GitHub: {e}"),
    }

    if let Ok(resp) = client.get(CODEBERG_ORG_RELEASES_URL).send().await {
        if resp.status().is_success() {
            if let Ok(raw) = resp.json::<Vec<ApiRelease>>().await {
                return Ok(convert_releases(raw, "codeberg"));
            }
        }
    }
    anyhow::bail!("falha ao consultar GitHub e mirror Codeberg ({last_err})")
}

/// Only release downloads from the official LarpCity repositories are accepted.
pub fn is_official_download_url(url: &str) -> bool {
    OFFICIAL_DOWNLOAD_PREFIXES
        .iter()
        .any(|p| url.starts_with(p))
}

/// Finds an asset in a previously fetched release list. The webview only names the
/// release and asset; URL and SHA-256 always come from the backend's own fetch.
pub fn resolve_asset(
    releases: &[ReleaseInfo],
    tag_name: &str,
    asset_name: &str,
) -> Result<ReleaseAssetInfo> {
    let rel = releases
        .iter()
        .find(|r| r.tag_name == tag_name)
        .with_context(|| {
            format!("release {tag_name} não encontrada; verifique as releases de novo")
        })?;
    let asset = rel
        .assets
        .iter()
        .find(|a| a.name == asset_name)
        .with_context(|| format!("asset {asset_name} não encontrado em {tag_name}"))?
        .clone();
    if !is_official_download_url(&asset.download_url) {
        anyhow::bail!(
            "Download recusado: {} não vem do repositório oficial larpcity/larp.",
            asset.download_url
        );
    }
    if asset.sha256.is_none() {
        anyhow::bail!(
            "Download recusado: a release não publica SHA-256 para {}. Baixe manualmente em github.com/larpcity/larp/releases e confira o checksum.",
            asset.name
        );
    }
    Ok(asset)
}

/// Downloads an UPDATE or FULL release ZIP, verifies its SHA-256 (mandatory),
/// and extracts it over `larp_dir` through a staging folder with rollback, WITHOUT
/// ever touching `data\`, `cache\`, `logs\`, `mods\`, `mfg\`, `game-dir.txt`,
/// `controls.ini`, or `options.ini`.
pub async fn download_and_apply_release(
    app: &AppHandle,
    cfg: &LauncherConfig,
    asset: ReleaseAssetInfo,
) -> Result<BuildInfo> {
    let lang = cfg.ui_language.clone();
    let emit = |stage: &str, percent: f32, dl: u64, total: u64, msg: &str| {
        let _ = app.emit(
            "larp-update-progress",
            UpdateProgressEvent {
                stage: stage.into(),
                percent,
                downloaded_bytes: dl,
                total_bytes: total,
                message: msg.into(),
            },
        );
    };
    let result = download_and_apply_inner(cfg, &asset, &lang, &emit).await;
    if let Err(e) = &result {
        emit("error", 0.0, 0, asset.size_bytes, &format!("{e:#}"));
    }
    result
}

async fn download_and_apply_inner(
    cfg: &LauncherConfig,
    asset: &ReleaseAssetInfo,
    lang: &str,
    emit: &(dyn Fn(&str, f32, u64, u64, &str) + Sync),
) -> Result<BuildInfo> {
    let larp_dir = PathBuf::from(cfg.larp_dir.trim());
    if larp_dir.as_os_str().is_empty() {
        anyhow::bail!(
            "{}",
            tr(
                lang,
                "Configure a pasta Larp antes de instalar atualizações.",
                "Set the Larp folder before installing updates."
            )
        );
    }
    let Some(expected) = asset.sha256.clone() else {
        anyhow::bail!("SHA-256 ausente para {}", asset.name);
    };
    fs::create_dir_all(&larp_dir)?;

    let dl_msg = format!("{} {}...", tr(lang, "Baixando", "Downloading"), asset.name);
    emit("downloading", 0.0, 0, asset.size_bytes, &dl_msg);

    let client = http_client(None)?;
    let resp = client
        .get(&asset.download_url)
        .send()
        .await
        .context("falha ao iniciar download da release")?;
    if !resp.status().is_success() {
        anyhow::bail!("Download falhou com HTTP {}", resp.status());
    }
    // Redirects (GitHub -> objects.githubusercontent.com) are fine; integrity is enforced by SHA-256.

    let total = resp.content_length().unwrap_or(asset.size_bytes);
    // Unique, sanitized temp file name (never derived from untrusted input).
    let tmp_path = std::env::temp_dir().join(format!(
        "larp-dl-{}-{}.zip",
        std::process::id(),
        chrono::Local::now().format("%Y%m%d%H%M%S%3f")
    ));
    let guard = TempFileGuard(tmp_path.clone());
    let mut file = File::create(&tmp_path)?;
    let mut hasher = Sha256::new();
    let mut downloaded = 0u64;
    let mut last_emit_pct = -1.0f32;

    let mut stream = resp.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let bytes = chunk.context("erro durante download")?;
        file.write_all(&bytes)?;
        hasher.update(&bytes);
        downloaded += bytes.len() as u64;
        let pct = if total > 0 {
            (downloaded as f32 / total as f32) * 75.0
        } else {
            30.0
        };
        if (pct - last_emit_pct).abs() >= 1.5 {
            last_emit_pct = pct;
            emit("downloading", pct, downloaded, total, &dl_msg);
        }
    }
    file.flush()?;
    drop(file);

    emit(
        "verifying",
        80.0,
        downloaded,
        total,
        tr(
            lang,
            "Verificando integridade SHA-256...",
            "Verifying SHA-256 integrity...",
        ),
    );
    let actual_sha = format!("{:X}", hasher.finalize());
    if !actual_sha.eq_ignore_ascii_case(expected.trim()) {
        anyhow::bail!(
            "SHA-256 incompatível! Esperado: {expected}, Obtido: {actual_sha}. Arquivo descartado por segurança."
        );
    }

    emit(
        "extracting",
        86.0,
        downloaded,
        total,
        tr(
            lang,
            "Extraindo atualização com segurança...",
            "Extracting update safely...",
        ),
    );
    let zip_for_task = tmp_path.clone();
    let dir_for_task = larp_dir.clone();
    tokio::task::spawn_blocking(move || extract_release_zip_safely(&zip_for_task, &dir_for_task))
        .await
        .context("tarefa de extração interrompida")??;
    drop(guard);

    let build = read_build_info(&larp_dir);
    emit(
        "done",
        100.0,
        downloaded,
        total,
        &format!(
            "{} {} (SHA-256 {}).",
            tr(lang, "Atualizado para", "Updated to"),
            build.version,
            tr(lang, "verificado", "verified")
        ),
    );
    Ok(build)
}

/// Deletes the downloaded temp ZIP on every exit path.
struct TempFileGuard(PathBuf);
impl Drop for TempFileGuard {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

fn is_preserved_user_path(rel_lc: &str) -> bool {
    rel_lc.starts_with("data/")
        || rel_lc.starts_with("cache/")
        || rel_lc.starts_with("logs/")
        || rel_lc.starts_with("mods/")
        || rel_lc.starts_with("mfg/")
        || rel_lc == "game-dir.txt"
        || rel_lc == "controls.ini"
        || rel_lc == "options.ini"
}

const STAGING_DIR: &str = ".larp-update-staging";
const BACKUP_DIR: &str = ".larp-update-backup";

/// Returns the archive entry's path as a safe, `/`-separated relative string,
/// or an error for absolute paths, drive prefixes or `..` components (zip-slip).
fn safe_entry_name<R: std::io::Read>(entry: &zip::read::ZipFile<'_, R>) -> Result<String> {
    let Some(p) = entry.enclosed_name() else {
        anyhow::bail!("ZIP contém caminho inseguro: {}", entry.name());
    };
    let mut parts = Vec::new();
    for c in p.components() {
        match c {
            std::path::Component::Normal(os) => parts.push(os.to_string_lossy().into_owned()),
            std::path::Component::CurDir => {}
            _ => anyhow::bail!("ZIP contém caminho inseguro: {}", entry.name()),
        }
    }
    let mut s = parts.join("/");
    if entry.is_dir() && !s.is_empty() {
        s.push('/');
    }
    Ok(s)
}

fn extract_release_zip_safely(zip_path: &Path, larp_dir: &Path) -> Result<()> {
    let f = File::open(zip_path)?;
    let mut archive = ZipArchive::new(f)?;

    // Validate every entry first; a single unsafe path rejects the whole archive.
    let mut names = Vec::with_capacity(archive.len());
    for i in 0..archive.len() {
        let e = archive.by_index(i)?;
        names.push((safe_entry_name(&e)?, e.is_dir()));
    }

    // 1. Anchor detection: find `<prefix>bin/larp.exe` inside the archive.
    //    This cleanly handles UPDATE zips that have `INSTALL-UPDATE.txt` at the root
    //    alongside `Larp/bin/larp.exe` (only entries under `Larp/` are extracted,
    //    with `Larp/` stripped so `bin/larp.exe` always updates in place!).
    let mut anchor_prefix: Option<String> = None;
    for (name, _) in &names {
        let name_lc = name.to_ascii_lowercase();
        if name_lc == "bin/larp.exe" {
            anchor_prefix = Some(String::new());
            break;
        }
        if name_lc.ends_with("/bin/larp.exe") {
            let prefix_len = name.len() - "bin/larp.exe".len();
            anchor_prefix = Some(name[..prefix_len].to_owned());
            break;
        }
    }

    // 2. Fallback if zip has no `bin/larp.exe`: strip a single shared top-level wrapper folder.
    let fallback_prefix: Option<String> = if anchor_prefix.is_none() {
        let mut first_root: Option<String> = None;
        let mut all_match = true;
        for (name, _) in &names {
            if let Some((head, _)) = name.split_once('/') {
                let candidate = format!("{head}/");
                match &first_root {
                    None => first_root = Some(candidate),
                    Some(cur) if cur != &candidate => {
                        all_match = false;
                        break;
                    }
                    _ => {}
                }
            } else {
                all_match = false;
                break;
            }
        }
        if all_match {
            first_root.filter(|p| {
                let lc = p.to_ascii_lowercase();
                lc != "bin/" && lc != "data/" && lc != "cache/" && lc != "docs/"
            })
        } else {
            None
        }
    } else {
        None
    };

    // 3. Extract everything into a staging folder on the same volume.
    let staging = larp_dir.join(STAGING_DIR);
    let backup = larp_dir.join(BACKUP_DIR);
    let _ = fs::remove_dir_all(&staging);
    let _ = fs::remove_dir_all(&backup);
    fs::create_dir_all(&staging)?;

    let mut files: Vec<String> = Vec::new();
    let staged = (|| -> Result<()> {
        for (i, (raw_name, is_dir)) in names.iter().enumerate() {
            let rel: &str = if let Some(ref prefix) = anchor_prefix {
                if prefix.is_empty() {
                    raw_name
                } else if raw_name.len() >= prefix.len()
                    && raw_name[..prefix.len()].eq_ignore_ascii_case(prefix)
                {
                    &raw_name[prefix.len()..]
                } else {
                    // Skip root-level instructional files outside the `Larp/` root (e.g. `INSTALL-UPDATE.txt`)
                    continue;
                }
            } else if let Some(ref prefix) = fallback_prefix {
                raw_name.strip_prefix(prefix.as_str()).unwrap_or(raw_name)
            } else {
                raw_name
            };
            if rel.is_empty() || *is_dir {
                continue;
            }
            let rel_lc = rel.to_ascii_lowercase();
            if rel_lc.starts_with(&format!("{}/", STAGING_DIR))
                || rel_lc.starts_with(&format!("{}/", BACKUP_DIR))
            {
                continue;
            }
            // Preserve user files if they already exist
            if is_preserved_user_path(&rel_lc) && larp_dir.join(rel).exists() {
                continue;
            }
            let out_path = staging.join(rel);
            if let Some(parent) = out_path.parent() {
                fs::create_dir_all(parent)?;
            }
            let mut entry = archive.by_index(i)?;
            let mut out = File::create(&out_path)?;
            std::io::copy(&mut entry, &mut out)?;
            files.push(rel.to_owned());
        }
        Ok(())
    })();
    if let Err(e) = staged {
        let _ = fs::remove_dir_all(&staging);
        return Err(e.context("falha ao extrair o ZIP (nenhum arquivo da instalação foi alterado)"));
    }

    // 4. Swap staged files into place, keeping a backup of every replaced file for rollback.
    let mut applied: Vec<(String, bool)> = Vec::new(); // (rel, had_previous)
    let swap = (|| -> Result<()> {
        for rel in &files {
            let dest = larp_dir.join(rel);
            let src = staging.join(rel);
            if let Some(parent) = dest.parent() {
                fs::create_dir_all(parent)?;
            }
            let had_previous = dest.exists();
            if had_previous {
                let bak = backup.join(rel);
                if let Some(parent) = bak.parent() {
                    fs::create_dir_all(parent)?;
                }
                fs::rename(&dest, &bak).with_context(|| {
                    format!(
                        "substituindo {} (feche o jogo se estiver aberto)",
                        dest.display()
                    )
                })?;
            }
            applied.push((rel.clone(), had_previous));
            fs::rename(&src, &dest).with_context(|| format!("instalando {}", dest.display()))?;
        }
        Ok(())
    })();

    if let Err(e) = swap {
        for (rel, had_previous) in applied.iter().rev() {
            let dest = larp_dir.join(rel);
            let bak = backup.join(rel);
            if bak.exists() || !had_previous {
                let _ = fs::remove_file(&dest);
            }
            if *had_previous {
                let _ = fs::rename(&bak, &dest);
            }
        }
        let _ = fs::remove_dir_all(&staging);
        let _ = fs::remove_dir_all(&backup);
        return Err(e.context("atualização revertida; a instalação anterior foi restaurada"));
    }

    let _ = fs::remove_dir_all(&staging);
    let _ = fs::remove_dir_all(&backup);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_v120_release_metadata_and_preserves_user_paths() {
        let body = "> **Shader Cache Impact vs `v1.1.12`: FULL.**\n| `larp-v1.2.0-windows-UPDATE.zip` | 16.65 MB | `CF42BEE6D19A7D09AE12636C96C152EC1D8A649B054B2CC01B9E2DCA6BD31516` |";
        assert_eq!(parse_cache_impact(body), "FULL");
        let hashes = parse_sha256_table(body);
        assert_eq!(
            hashes
                .get("larp-v1.2.0-windows-update.zip")
                .map(String::as_str),
            Some("CF42BEE6D19A7D09AE12636C96C152EC1D8A649B054B2CC01B9E2DCA6BD31516")
        );

        assert_eq!(
            classify_asset("larp-v1.2.0-windows-UPDATE.zip"),
            ("update".into(), "nvidia".into())
        );
        assert_eq!(
            classify_asset("larp-v1.1.12-windows-nvidia-FULL.zip"),
            ("full".into(), "nvidia".into())
        );
        assert_eq!(
            classify_asset("larp-v1.2.0-windows-amd-UPDATE.zip"),
            ("update".into(), "amd".into())
        );
        assert_eq!(
            classify_asset("larp-v1.2.0-linux-FULL.zip"),
            ("full".into(), "linux".into())
        );

        assert!(is_preserved_user_path("data/7952987a/saves/slot1"));
        assert!(is_preserved_user_path(
            "cache/pipelines/drawn-pipelines.txt"
        ));
        assert!(is_preserved_user_path("controls.ini"));
        assert!(is_preserved_user_path("game-dir.txt"));
        assert!(!is_preserved_user_path("bin/larp.exe"));
        assert!(!is_preserved_user_path("build.txt"));

        // v1.2.2 prose-style partial pipeline rebuild note
        let v122_body = "### ⚠️ Your first start after updating rebuilds some pipelines (one time)\nYour shader translations are kept, and so are all other pipelines.";
        assert_eq!(parse_cache_impact(v122_body), "PARTIAL");

        // v1.2.3 no-rebuild note when updating from v1.2.2
        let v123_body = "> **NVIDIA on Windows.** Updating from `v1.2.2` keeps your shader cache and pipelines: **no rebuild, no long first start.**";
        assert_eq!(parse_cache_impact(v123_body), "NONE");

        // v1.2.4 / v1.2.4-amd bulleted FULL cache note + GitHub native asset digest
        let v124_body = "## LarpCity `v1.2.4`: 47 community fixes and additions (Windows NVIDIA)\n\n> - **Shader cache impact: FULL.** The first start after updating rebuilds the whole shader cache once.";
        assert_eq!(parse_cache_impact(v124_body), "FULL");
        assert_eq!(
            parse_asset_digest(Some(
                "sha256:5476a555838c7bf5b4c64cec488a2ce587dc8289485619cf8f6cfadcce96bf65"
            ))
            .as_deref(),
            Some("5476A555838C7BF5B4C64CEC488A2CE587DC8289485619CF8F6CFADCCE96BF65")
        );
        assert_eq!(parse_asset_digest(Some("sha256:short")), None);
        assert_eq!(
            classify_asset("larp-v1.2.4-amd-windows-amd-UPDATE.zip"),
            ("update".into(), "amd".into())
        );
        assert_eq!(
            classify_asset("larp-v1.2.4-linux-linux-UPDATE.zip"),
            ("update".into(), "linux".into())
        );

        // v1.3.0 unified release: multi-line ### Shader cache impact + plain-text SHA-256 block
        let v130_body = "\
## LarpCity `v1.3.0`: NVIDIA, AMD and Linux

### Shader cache impact
- **Coming from `v1.3.0-rc.1`, `v1.3.0-amd-rc.1/rc.2` or `v1.3.0-linux-rc.1`: NONE.** No shader is translated again.
- **Coming from `v1.2.x`: FULL, once.** The cache key format changed.

### Checksums (SHA-256)
```
larp-v1.3.0-windows-FULL.zip                 4B8E5AA91FEB90FF199679624EFEF402DC9864D11773533FC7D075D734873BE7
larp-v1.3.0-windows-UPDATE.zip               19497E9DE1002550FE7FAA16444A5367B49A94EA1D125D4DC5BB083CF5828841
larp-v1.3.0-amd-windows-amd-UPDATE.zip       DB7E5873A7BE1DEEA8575E87B510D8714A0351322B7F2AA7475BC19E98AD0D38
```
";
        assert_eq!(parse_cache_impact(v130_body), "FULL");
        let v130_hashes = parse_sha256_table(v130_body);
        assert_eq!(
            v130_hashes
                .get("larp-v1.3.0-windows-update.zip")
                .map(String::as_str),
            Some("19497E9DE1002550FE7FAA16444A5367B49A94EA1D125D4DC5BB083CF5828841")
        );
        assert_eq!(
            v130_hashes
                .get("larp-v1.3.0-amd-windows-amd-update.zip")
                .map(String::as_str),
            Some("DB7E5873A7BE1DEEA8575E87B510D8714A0351322B7F2AA7475BC19E98AD0D38")
        );
        assert_eq!(
            classify_asset("larp-v1.3.0-amd-windows-amd-FULL.zip"),
            ("full".into(), "amd".into())
        );
        assert_eq!(
            classify_asset("larp-v1.3.0-windows-UPDATE.zip"),
            ("update".into(), "nvidia".into())
        );
    }

    #[test]
    fn update_zip_with_root_txt_and_larp_folder_extracts_in_place() {
        use zip::write::SimpleFileOptions;
        use zip::{CompressionMethod, ZipWriter};

        let root = std::env::temp_dir().join(format!("larp-upd-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let larp_dir = root.join("install");
        fs::create_dir_all(larp_dir.join("bin")).unwrap();
        fs::write(larp_dir.join("bin").join("larp.exe"), b"old-exe").unwrap();
        fs::write(larp_dir.join("options.ini"), b"frame_rate = 40\n").unwrap();

        let zip_path = root.join("v1.2.2-UPDATE.zip");
        {
            let file = File::create(&zip_path).unwrap();
            let mut z = ZipWriter::new(file);
            let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
            z.start_file("INSTALL-UPDATE.txt", opts).unwrap();
            z.write_all(b"manual instructions").unwrap();
            z.start_file("Larp/bin/larp.exe", opts).unwrap();
            z.write_all(b"new-exe-v122").unwrap();
            z.start_file("Larp/BUILD.txt", opts).unwrap();
            z.write_all(b"LARP v1.2.2").unwrap();
            z.start_file("Larp/options.ini", opts).unwrap();
            z.write_all(b"frame_rate = 60\n").unwrap();
            z.finish().unwrap();
        }

        extract_release_zip_safely(&zip_path, &larp_dir).unwrap();

        // Must NOT create nested Larp/ or drop INSTALL-UPDATE.txt
        assert!(!larp_dir.join("Larp").exists());
        assert!(!larp_dir.join("INSTALL-UPDATE.txt").exists());
        // Must update bin/larp.exe and BUILD.txt in place
        assert_eq!(
            fs::read(larp_dir.join("bin").join("larp.exe")).unwrap(),
            b"new-exe-v122"
        );
        assert_eq!(
            fs::read(larp_dir.join("BUILD.txt")).unwrap(),
            b"LARP v1.2.2"
        );
        // Must preserve existing user options.ini
        assert_eq!(
            fs::read(larp_dir.join("options.ini")).unwrap(),
            b"frame_rate = 40\n"
        );

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn rejects_zip_slip_and_leaves_install_untouched() {
        use zip::write::SimpleFileOptions;
        use zip::{CompressionMethod, ZipWriter};

        let root = std::env::temp_dir().join(format!("larp-zipslip-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let larp_dir = root.join("install");
        fs::create_dir_all(larp_dir.join("bin")).unwrap();
        fs::write(larp_dir.join("bin").join("larp.exe"), b"old-exe").unwrap();

        for evil in [
            "Larp/../../escaped.txt",
            "C:/Windows/evil.dll",
            "/abs/evil.dll",
        ] {
            let zip_path = root.join("evil.zip");
            {
                let file = File::create(&zip_path).unwrap();
                let mut z = ZipWriter::new(file);
                let opts =
                    SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
                z.start_file("Larp/bin/larp.exe", opts).unwrap();
                z.write_all(b"new-exe").unwrap();
                z.start_file(evil, opts).unwrap();
                z.write_all(b"pwned").unwrap();
                z.finish().unwrap();
            }
            assert!(
                extract_release_zip_safely(&zip_path, &larp_dir).is_err(),
                "{evil} accepted"
            );
            assert_eq!(
                fs::read(larp_dir.join("bin").join("larp.exe")).unwrap(),
                b"old-exe"
            );
            assert!(!root.join("escaped.txt").exists());
            assert!(!larp_dir.join(STAGING_DIR).exists());
        }
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn resolve_asset_requires_official_url_and_sha() {
        let mk = |url: &str, sha: Option<&str>| ReleaseInfo {
            tag_name: "v1.3.0".into(),
            name: String::new(),
            published_at: String::new(),
            prerelease: false,
            body: String::new(),
            html_url: String::new(),
            source: "github".into(),
            shader_cache_impact: "FULL".into(),
            assets: vec![ReleaseAssetInfo {
                name: "larp-v1.3.0-windows-UPDATE.zip".into(),
                download_url: url.into(),
                size_bytes: 1,
                sha256: sha.map(str::to_owned),
                kind: "update".into(),
                channel: "nvidia".into(),
            }],
        };
        let ok = "https://github.com/larpcity/larp/releases/download/v1.3.0/larp-v1.3.0-windows-UPDATE.zip";
        let sha = Some("19497E9DE1002550FE7FAA16444A5367B49A94EA1D125D4DC5BB083CF5828841");
        assert!(resolve_asset(&[mk(ok, sha)], "v1.3.0", "larp-v1.3.0-windows-UPDATE.zip").is_ok());
        assert!(
            resolve_asset(&[mk(ok, None)], "v1.3.0", "larp-v1.3.0-windows-UPDATE.zip").is_err()
        );
        assert!(resolve_asset(
            &[mk(
                "https://github.com/someone/larp/releases/download/x.zip",
                sha
            )],
            "v1.3.0",
            "larp-v1.3.0-windows-UPDATE.zip"
        )
        .is_err());
        assert!(resolve_asset(&[mk(ok, sha)], "v9.9.9", "larp-v1.3.0-windows-UPDATE.zip").is_err());
    }
}
