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
use crate::models::{BuildInfo, LauncherConfig, ReleaseAssetInfo, ReleaseInfo, UpdateProgressEvent};

const GITHUB_RELEASES_URL: &str = "https://api.github.com/repos/larpcity/larp/releases?per_page=15";
const GITHUB_LEGACY_RELEASES_URL: &str = "https://api.github.com/repos/gamingwithhomie/larp/releases?per_page=15";
const CODEBERG_RELEASES_URL: &str = "https://codeberg.org/api/v1/repos/gamingwithhomie/larp/releases?limit=15";
const CODEBERG_ORG_RELEASES_URL: &str = "https://codeberg.org/api/v1/repos/larpcity/larp/releases?limit=15";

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
    if let Ok(re) = Regex::new(r"(?i)shader\s*(?:/\s*pipeline)?\s*cache\s*impact[^:\r\n]*:\s*\*?\*?(NONE|PARTIAL|FULL)") {
        if let Some(cap) = re.captures(body) {
            return cap[1].to_ascii_uppercase();
        }
    }
    // v1.3.0+ multi-line heading section:
    // ### Shader cache impact
    // - **Coming from `v1.3.0-rc.1`...: NONE.**
    // - **Coming from `v1.2.x`: FULL, once.**
    if let Ok(sec_re) = Regex::new(r"(?im)^#{1,4}\s*shader\s*(?:/\s*pipeline)?\s*cache\s*impact[^\r\n]*$") {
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

/// Fetches releases from GitHub with automatic Codeberg mirror fallback.
pub async fn fetch_releases() -> Result<Vec<ReleaseInfo>> {
    let client = reqwest::Client::builder()
        .user_agent("LARP-Launcher/1.0")
        .timeout(std::time::Duration::from_secs(20))
        .build()?;

    for url in [GITHUB_RELEASES_URL, GITHUB_LEGACY_RELEASES_URL] {
        if let Ok(resp) = client.get(url).send().await {
            if resp.status().is_success() {
                if let Ok(raw) = resp.json::<Vec<ApiRelease>>().await {
                    return Ok(convert_releases(raw, "github"));
                }
            }
        }
    }

    for url in [CODEBERG_RELEASES_URL, CODEBERG_ORG_RELEASES_URL] {
        if let Ok(resp) = client.get(url).send().await {
            if resp.status().is_success() {
                if let Ok(raw) = resp.json::<Vec<ApiRelease>>().await {
                    return Ok(convert_releases(raw, "codeberg"));
                }
            }
        }
    }
    anyhow::bail!("falha ao consultar GitHub e mirror Codeberg")
}

/// Downloads an UPDATE or FULL release ZIP, verifies SHA-256 (when published),
/// and safely extracts over `larp_dir` WITHOUT ever touching `data\`, `cache\`,
/// `logs\`, `mods\`, `mfg\`, `game-dir.txt`, `controls.ini`, or `options.ini`.
pub async fn download_and_apply_release(
    app: &AppHandle,
    cfg: &LauncherConfig,
    asset: ReleaseAssetInfo,
) -> Result<BuildInfo> {
    let larp_dir = PathBuf::from(cfg.larp_dir.trim());
    if larp_dir.as_os_str().is_empty() {
        anyhow::bail!("Configure a pasta Larp antes de instalar atualizações.");
    }
    fs::create_dir_all(&larp_dir)?;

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

    emit("downloading", 0.0, 0, asset.size_bytes, &format!("Baixando {}...", asset.name));

    let client = reqwest::Client::builder()
        .user_agent("LARP-Launcher/1.0")
        .build()?;
    let resp = client
        .get(&asset.download_url)
        .send()
        .await
        .context("falha ao iniciar download da release")?;
    if !resp.status().is_success() {
        anyhow::bail!("Download falhou com HTTP {}", resp.status());
    }

    let total = resp.content_length().unwrap_or(asset.size_bytes);
    let tmp_path = std::env::temp_dir().join(format!("larp-dl-{}", asset.name));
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
            emit("downloading", pct, downloaded, total, &format!("Baixando {}...", asset.name));
        }
    }
    file.flush()?;
    drop(file);

    // SHA-256 verification
    emit("verifying", 80.0, downloaded, total, "Verificando integridade SHA-256...");
    let actual_sha = format!("{:X}", hasher.finalize());
    if let Some(expected) = &asset.sha256 {
        if !actual_sha.eq_ignore_ascii_case(expected.trim()) {
            let _ = fs::remove_file(&tmp_path);
            anyhow::bail!(
                "SHA-256 incompatível! Esperado: {expected}, Obtido: {actual_sha}. Arquivo descartado por segurança."
            );
        }
    }

    // Safe ZIP extraction preserving user files
    emit("extracting", 86.0, downloaded, total, "Extraindo atualização com segurança...");
    extract_release_zip_safely(&tmp_path, &larp_dir)?;
    let _ = fs::remove_file(&tmp_path);

    let build = read_build_info(&larp_dir);
    let sha_note = if asset.sha256.is_some() {
        "SHA-256 verificado"
    } else {
        "sem SHA-256 publicado na release"
    };
    emit(
        "done",
        100.0,
        downloaded,
        total,
        &format!("Atualizado para {} ({sha_note}).", build.version),
    );
    Ok(build)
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

fn extract_release_zip_safely(zip_path: &Path, larp_dir: &Path) -> Result<()> {
    let f = File::open(zip_path)?;
    let mut archive = ZipArchive::new(f)?;

    // 1. Anchor detection: find `<prefix>bin/larp.exe` inside the archive.
    //    This cleanly handles UPDATE zips that have `INSTALL-UPDATE.txt` at the root
    //    alongside `Larp/bin/larp.exe` (only entries under `Larp/` are extracted,
    //    with `Larp/` stripped so `bin/larp.exe` always updates in place!).
    let mut anchor_prefix: Option<String> = None;
    for i in 0..archive.len() {
        let e = archive.by_index(i)?;
        let name = e.name().replace('\\', "/");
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
        for i in 0..archive.len() {
            let e = archive.by_index(i)?;
            let name = e.name().replace('\\', "/");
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

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i)?;
        let raw_name = entry.name().replace('\\', "/");
        if raw_name.contains("..") || raw_name.starts_with('/') {
            continue;
        }

        let rel: &str = if let Some(ref prefix) = anchor_prefix {
            if prefix.is_empty() {
                &raw_name
            } else if raw_name.len() >= prefix.len()
                && raw_name[..prefix.len()].eq_ignore_ascii_case(prefix)
            {
                &raw_name[prefix.len()..]
            } else {
                // Skip root-level instructional files outside the `Larp/` root (e.g. `INSTALL-UPDATE.txt`)
                continue;
            }
        } else if let Some(ref prefix) = fallback_prefix {
            raw_name.strip_prefix(prefix.as_str()).unwrap_or(&raw_name)
        } else {
            &raw_name
        };

        if rel.is_empty() {
            continue;
        }

        let rel_lc = rel.to_ascii_lowercase();
        let dest = larp_dir.join(rel);

        // Preserve user files if they already exist
        if is_preserved_user_path(&rel_lc) && dest.exists() {
            continue;
        }

        if entry.is_dir() {
            fs::create_dir_all(&dest)?;
        } else {
            if let Some(parent) = dest.parent() {
                fs::create_dir_all(parent)?;
            }
            let mut out = File::create(&dest)
                .with_context(|| format!("extraindo {} (feche o jogo se estiver aberto)", dest.display()))?;
            std::io::copy(&mut entry, &mut out)?;
        }
    }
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
            hashes.get("larp-v1.2.0-windows-update.zip").map(String::as_str),
            Some("CF42BEE6D19A7D09AE12636C96C152EC1D8A649B054B2CC01B9E2DCA6BD31516")
        );

        assert_eq!(classify_asset("larp-v1.2.0-windows-UPDATE.zip"), ("update".into(), "nvidia".into()));
        assert_eq!(classify_asset("larp-v1.1.12-windows-nvidia-FULL.zip"), ("full".into(), "nvidia".into()));
        assert_eq!(classify_asset("larp-v1.2.0-windows-amd-UPDATE.zip"), ("update".into(), "amd".into()));
        assert_eq!(classify_asset("larp-v1.2.0-linux-FULL.zip"), ("full".into(), "linux".into()));

        assert!(is_preserved_user_path("data/7952987a/saves/slot1"));
        assert!(is_preserved_user_path("cache/pipelines/drawn-pipelines.txt"));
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
            v130_hashes.get("larp-v1.3.0-windows-update.zip").map(String::as_str),
            Some("19497E9DE1002550FE7FAA16444A5367B49A94EA1D125D4DC5BB083CF5828841")
        );
        assert_eq!(
            v130_hashes.get("larp-v1.3.0-amd-windows-amd-update.zip").map(String::as_str),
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
        assert_eq!(fs::read(larp_dir.join("bin").join("larp.exe")).unwrap(), b"new-exe-v122");
        assert_eq!(fs::read(larp_dir.join("BUILD.txt")).unwrap(), b"LARP v1.2.2");
        // Must preserve existing user options.ini
        assert_eq!(fs::read(larp_dir.join("options.ini")).unwrap(), b"frame_rate = 40\n");

        let _ = fs::remove_dir_all(&root);
    }
}

