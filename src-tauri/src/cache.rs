use anyhow::{Context, Result};
use chrono::{DateTime, Local};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use walkdir::WalkDir;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

use crate::config::resolve_cache_dir;
use crate::hardware::{check_defender_exclusion, CREATE_NO_WINDOW};
use crate::models::{CacheOverview, DriverBlobFolder, LauncherConfig};
use crate::util::{ps_encode, ps_quote};

fn folder_size_and_count(dir: &Path) -> (u64, usize) {
    if !dir.is_dir() {
        return (0, 0);
    }
    let mut size = 0u64;
    let mut count = 0usize;
    for ent in WalkDir::new(dir).into_iter().flatten() {
        if ent.file_type().is_file() {
            count += 1;
            if let Ok(m) = ent.metadata() {
                size = size.saturating_add(m.len());
            }
        }
    }
    (size, count)
}

pub fn resolve_pipelines_dir(cfg: &LauncherConfig) -> PathBuf {
    if !cfg.pipeline_cache_dir.trim().is_empty() {
        return PathBuf::from(cfg.pipeline_cache_dir.trim());
    }
    resolve_cache_dir(cfg).join("pipelines")
}

pub fn get_cache_overview(cfg: &LauncherConfig) -> CacheOverview {
    let cache_dir = resolve_cache_dir(cfg);
    let pipelines_dir = resolve_pipelines_dir(cfg);

    let (shaders_size, _) = folder_size_and_count(&cache_dir.join("shaders"));
    let (pipelines_size, _) = folder_size_and_count(&pipelines_dir);
    let (images_size, _) = folder_size_and_count(&cache_dir.join("images"));
    let (dstorage_size, _) = folder_size_and_count(&cache_dir.join("dstorage"));

    let total_size_bytes = shaders_size + pipelines_size + images_size + dstorage_size;

    // Inspect drawn-pipelines.txt
    let drawn_path = pipelines_dir.join("drawn-pipelines.txt");
    let (has_drawn_pipelines, drawn_pipelines_count) =
        if let Ok(txt) = fs::read_to_string(&drawn_path) {
            let count = txt.lines().filter(|l| !l.trim().is_empty()).count();
            (true, count)
        } else {
            (false, 0)
        };

    // Inspect driver blob folders (`blobs-windows-v1-*` and legacy `blobs`) & warm-manifest-v1.bin
    let mut blob_folders = Vec::new();
    let mut warm_manifest_count = 0usize;
    let mut warm_manifest_bytes = 0u64;
    let root_manifest = pipelines_dir.join("warm-manifest-v1.bin");
    if let Ok(m) = fs::metadata(&root_manifest) {
        if m.is_file() {
            warm_manifest_count += 1;
            warm_manifest_bytes = warm_manifest_bytes.saturating_add(m.len());
        }
    }
    if let Ok(rd) = fs::read_dir(&pipelines_dir) {
        for ent in rd.flatten() {
            let p = ent.path();
            if !p.is_dir() {
                continue;
            }
            let Some(name) = p.file_name().and_then(|n| n.to_str()).map(str::to_owned) else {
                continue;
            };
            if name == "blobs" || name.starts_with("blobs-") {
                if let Ok(m) = fs::metadata(p.join("warm-manifest-v1.bin")) {
                    if m.is_file() {
                        warm_manifest_count += 1;
                        warm_manifest_bytes = warm_manifest_bytes.saturating_add(m.len());
                    }
                }
                let (size_bytes, file_count) = folder_size_and_count(&p);
                let modified_at = fs::metadata(&p)
                    .and_then(|m| m.modified())
                    .map(|t| {
                        let dt: DateTime<Local> = t.into();
                        dt.format("%Y-%m-%d %H:%M").to_string()
                    })
                    .unwrap_or_default();
                blob_folders.push(DriverBlobFolder {
                    is_legacy: name == "blobs",
                    name,
                    path: p.display().to_string(),
                    size_bytes,
                    file_count,
                    modified_at,
                });
            }
        }
    }
    blob_folders.sort_by(|a, b| b.modified_at.cmp(&a.modified_at));

    let defender_excluded = check_defender_exclusion(&pipelines_dir);

    CacheOverview {
        cache_dir: cache_dir.display().to_string(),
        pipelines_dir: pipelines_dir.display().to_string(),
        total_size_bytes,
        shaders_size_bytes: shaders_size,
        pipelines_size_bytes: pipelines_size,
        images_size_bytes: images_size,
        dstorage_size_bytes: dstorage_size,
        has_drawn_pipelines,
        drawn_pipelines_count,
        warm_manifest_count,
        warm_manifest_bytes,
        blob_folders,
        defender_excluded,
    }
}

/// Removes only `warm-manifest-v1.bin` files (v1.2.4) without deleting compiled blobs or shaders.
pub fn clear_warm_manifest(cfg: &LauncherConfig) -> Result<usize> {
    let pipelines_dir = resolve_pipelines_dir(cfg);
    let mut removed = 0usize;
    let root_manifest = pipelines_dir.join("warm-manifest-v1.bin");
    if root_manifest.is_file() {
        fs::remove_file(&root_manifest)?;
        removed += 1;
    }
    if let Ok(rd) = fs::read_dir(&pipelines_dir) {
        for ent in rd.flatten() {
            let p = ent.path();
            if !p.is_dir() {
                continue;
            }
            let manifest = p.join("warm-manifest-v1.bin");
            if manifest.is_file() {
                fs::remove_file(&manifest)?;
                removed += 1;
            }
        }
    }
    Ok(removed)
}

/// Safely removes one driver blob folder inside `pipelines_dir` (never touches saves).
pub fn delete_blob_folder(cfg: &LauncherConfig, folder_name: &str) -> Result<()> {
    if folder_name.contains("..") || folder_name.contains('\\') || folder_name.contains('/') {
        anyhow::bail!("Nome de pasta inválido.");
    }
    if !(folder_name == "blobs" || folder_name.starts_with("blobs-")) {
        anyhow::bail!("Apenas pastas blobs* podem ser removidas aqui.");
    }
    let target = resolve_pipelines_dir(cfg).join(folder_name);
    if target.is_dir() {
        fs::remove_dir_all(&target).with_context(|| format!("removendo {}", target.display()))?;
    }
    Ok(())
}

/// True for files/folders larp.exe itself writes into the pipeline cache folder.
fn is_known_pipeline_entry(name: &str) -> bool {
    let lc = name.to_ascii_lowercase();
    lc == "blobs"
        || lc.starts_with("blobs-")
        || lc.starts_with("warm-manifest")
        || lc == "drawn-pipelines.txt"
        || lc.ends_with(".bin")
        || lc.ends_with(".tmp")
}

/// Clears shader/pipeline caches cleanly (never touches `data\` saves/settings).
///
/// The default `cache\pipelines` folder belongs to larp and is removed whole. A custom
/// `pipelineCacheDir` may be any folder the user picked, so there only the entries larp
/// writes are removed — never unrelated files.
pub fn clear_cache(cfg: &LauncherConfig, include_shaders: bool) -> Result<()> {
    let pipelines_dir = resolve_pipelines_dir(cfg);
    let is_custom = !cfg.pipeline_cache_dir.trim().is_empty();
    if pipelines_dir.is_dir() {
        if is_custom {
            for ent in fs::read_dir(&pipelines_dir)?.flatten() {
                let name = ent.file_name().to_string_lossy().into_owned();
                if !is_known_pipeline_entry(&name) {
                    continue;
                }
                let p = ent.path();
                if p.is_dir() {
                    fs::remove_dir_all(&p).with_context(|| format!("removendo {}", p.display()))?;
                } else {
                    fs::remove_file(&p).with_context(|| format!("removendo {}", p.display()))?;
                }
            }
        } else {
            fs::remove_dir_all(&pipelines_dir)?;
        }
    }
    if include_shaders {
        let shaders_dir = resolve_cache_dir(cfg).join("shaders");
        if shaders_dir.is_dir() {
            fs::remove_dir_all(&shaders_dir)?;
        }
    }
    Ok(())
}

/// Adds or removes Windows Defender ExclusionPath on `cache\pipelines` with UAC elevation.
pub fn toggle_defender_exclusion(cfg: &LauncherConfig, add: bool) -> Result<()> {
    let pipelines_dir = resolve_pipelines_dir(cfg);
    fs::create_dir_all(&pipelines_dir)?;
    let cmdlet = if add {
        "Add-MpPreference"
    } else {
        "Remove-MpPreference"
    };
    // Inner script runs elevated; both layers use -EncodedCommand so `$`, quotes or
    // backticks in the path are never expanded by PowerShell.
    let inner = format!(
        "{cmdlet} -ExclusionPath {}",
        ps_quote(&pipelines_dir.display().to_string())
    );
    let outer = format!(
        "$p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand','{}') -Verb RunAs -PassThru -Wait; exit $p.ExitCode",
        ps_encode(&inner)
    );
    let mut cmd = Command::new("powershell.exe");
    cmd.args([
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        &ps_encode(&outer),
    ]);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    let status = cmd
        .status()
        .context("solicitando elevação UAC para Windows Defender")?;
    if !status.success() {
        anyhow::bail!("Exclusão do Windows Defender cancelada ou falhou.");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn custom_pipeline_dir_clear_keeps_foreign_files() {
        let root = std::env::temp_dir().join(format!("larp-cache-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let custom = root.join("MyGames");
        fs::create_dir_all(custom.join("blobs-windows-v1-abc")).unwrap();
        fs::create_dir_all(custom.join("Other Game")).unwrap();
        fs::write(custom.join("drawn-pipelines.txt"), b"x").unwrap();
        fs::write(custom.join("warm-manifest-v1.bin"), b"x").unwrap();
        fs::write(custom.join("notes.docx"), b"keep").unwrap();

        let cfg = LauncherConfig {
            pipeline_cache_dir: custom.display().to_string(),
            larp_dir: root.join("Larp").display().to_string(),
            ..LauncherConfig::default()
        };
        clear_cache(&cfg, false).unwrap();
        assert!(!custom.join("blobs-windows-v1-abc").exists());
        assert!(!custom.join("drawn-pipelines.txt").exists());
        assert!(!custom.join("warm-manifest-v1.bin").exists());
        assert!(custom.join("Other Game").is_dir());
        assert!(custom.join("notes.docx").is_file());
        let _ = fs::remove_dir_all(&root);
    }
}
