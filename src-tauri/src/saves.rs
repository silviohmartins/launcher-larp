use anyhow::{Context, Result};
use chrono::{DateTime, Local};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::config::{resolve_data_dir, resolve_title_data_dir, resolve_title_id};
use crate::models::{LauncherConfig, MigrationSource, SaveBackupItem, SavesOverview};

fn dir_stats(dir: &Path) -> (usize, u64, Option<std::time::SystemTime>) {
    let mut files = 0usize;
    let mut bytes = 0u64;
    let mut latest: Option<std::time::SystemTime> = None;
    if !dir.is_dir() {
        return (0, 0, None);
    }
    for ent in WalkDir::new(dir).into_iter().flatten() {
        if ent.file_type().is_file() {
            files += 1;
            if let Ok(m) = ent.metadata() {
                bytes = bytes.saturating_add(m.len());
                if let Ok(mod_t) = m.modified() {
                    latest = Some(match latest {
                        Some(cur) if cur >= mod_t => cur,
                        _ => mod_t,
                    });
                }
            }
        }
    }
    (files, bytes, latest)
}

fn format_systime(t: std::time::SystemTime) -> String {
    let dt: DateTime<Local> = t.into();
    dt.format("%Y-%m-%d %H:%M").to_string()
}

pub fn backups_dir(cfg: &LauncherConfig) -> PathBuf {
    resolve_data_dir(cfg).join("launcher-backups")
}

pub fn get_saves_overview(cfg: &LauncherConfig) -> SavesOverview {
    let title_id = resolve_title_id(cfg);
    let title_dir = resolve_title_data_dir(cfg);
    let saves_dir = title_dir.join("saves");
    let storage_dir = title_dir.join("storage");

    let (sf, sb, st) = dir_stats(&saves_dir);
    let (tf, tb, tt) = dir_stats(&storage_dir);
    let latest = match (st, tt) {
        (Some(a), Some(b)) => Some(a.max(b)),
        (a, b) => a.or(b),
    };

    // Existing backups
    let mut backups = Vec::new();
    let bdir = backups_dir(cfg);
    if let Ok(rd) = fs::read_dir(&bdir) {
        for ent in rd.flatten() {
            let p = ent.path();
            if p.is_file() && p.extension().is_some_and(|e| e.eq_ignore_ascii_case("zip")) {
                let name = p
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or_default()
                    .to_owned();
                let meta = fs::metadata(&p).ok();
                let size_bytes = meta.as_ref().map_or(0, |m| m.len());
                let created_at = meta
                    .and_then(|m| m.modified().ok())
                    .map(format_systime)
                    .unwrap_or_default();
                backups.push(SaveBackupItem {
                    file_name: name,
                    path: p.display().to_string(),
                    created_at,
                    size_bytes,
                });
            }
        }
    }
    backups.sort_by(|a, b| b.file_name.cmp(&a.file_name));

    // Auto-detect Darner / VIctory / FoxHound sources in %LOCALAPPDATA%
    let mut migration_sources = Vec::new();
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        for (id, label, sub) in [
            (
                "darner",
                "Darner",
                local.join("darner").join("data").join(&title_id),
            ),
            (
                "victory",
                "VIctory / FoxHound",
                local.join("victory").join("data").join(&title_id),
            ),
            (
                "larp_local",
                "LARP (%LOCALAPPDATA%)",
                local.join("larp").join("data").join(&title_id),
            ),
        ] {
            if sub == title_dir || !sub.is_dir() {
                continue;
            }
            let hs = sub.join("saves").is_dir();
            let hst = sub.join("storage").is_dir();
            if hs || hst {
                let (_, s1, _) = dir_stats(&sub.join("saves"));
                let (_, s2, _) = dir_stats(&sub.join("storage"));
                migration_sources.push(MigrationSource {
                    id: id.into(),
                    name: label.into(),
                    path: sub.display().to_string(),
                    has_saves: hs,
                    has_storage: hst,
                    size_bytes: s1 + s2,
                });
            }
        }
    }

    SavesOverview {
        title_id,
        data_dir: title_dir.display().to_string(),
        has_saves: saves_dir.is_dir() && sf > 0,
        has_storage: storage_dir.is_dir() && tf > 0,
        saves_file_count: sf,
        storage_file_count: tf,
        total_size_bytes: sb + tb,
        last_modified: latest.map(format_systime),
        backups,
        migration_sources,
    }
}

pub fn create_save_backup(cfg: &LauncherConfig, label: Option<&str>) -> Result<SaveBackupItem> {
    let title_dir = resolve_title_data_dir(cfg);
    let saves_dir = title_dir.join("saves");
    let storage_dir = title_dir.join("storage");
    if !saves_dir.is_dir() && !storage_dir.is_dir() {
        anyhow::bail!("Nenhum save encontrado em {}", title_dir.display());
    }

    let bdir = backups_dir(cfg);
    fs::create_dir_all(&bdir)?;
    let ts = Local::now().format("%Y%m%d-%H%M%S");
    let clean_label: String = label
        .unwrap_or("")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(32)
        .collect();
    let file_name = if clean_label.is_empty() {
        format!("larp-save-{ts}.zip")
    } else {
        format!("larp-save-{ts}-{clean_label}.zip")
    };
    let dest = bdir.join(&file_name);

    let written = write_backup_zip(&title_dir, &dest);
    if let Err(e) = written {
        // Never leave a truncated ZIP that looks like a valid backup.
        let _ = fs::remove_file(&dest);
        return Err(e.context(format!("backup de saves falhou ({})", dest.display())));
    }

    let size_bytes = fs::metadata(&dest).map_or(0, |m| m.len());
    Ok(SaveBackupItem {
        file_name,
        path: dest.display().to_string(),
        created_at: Local::now().format("%Y-%m-%d %H:%M").to_string(),
        size_bytes,
    })
}

fn write_backup_zip(title_dir: &Path, dest: &Path) -> Result<()> {
    let file = File::create(dest).with_context(|| format!("criando {}", dest.display()))?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    for sub in ["saves", "storage"] {
        let root = title_dir.join(sub);
        if !root.is_dir() {
            continue;
        }
        for ent in WalkDir::new(&root) {
            // An unreadable file must fail the backup, not be skipped silently.
            let ent = ent?;
            let p = ent.path();
            let rel = p.strip_prefix(title_dir)?;
            let rel_str = rel.to_string_lossy().replace('\\', "/");
            if ent.file_type().is_file() {
                zip.start_file(&rel_str, options)?;
                let mut f = File::open(p)?;
                let mut buf = Vec::new();
                f.read_to_end(&mut buf)?;
                zip.write_all(&buf)?;
            }
        }
    }
    zip.finish()?;
    Ok(())
}

pub fn restore_save_backup(cfg: &LauncherConfig, zip_path: &str) -> Result<()> {
    let src = Path::new(zip_path);
    if !src.is_file() {
        anyhow::bail!("Backup não encontrado: {zip_path}");
    }

    // Validate zip contains saves/ and storage/ (or at least one valid folder without path traversal)
    let f = File::open(src)?;
    let mut archive = ZipArchive::new(f)?;
    let mut has_saves = false;
    let mut has_storage = false;
    for i in 0..archive.len() {
        let entry = archive.by_index(i)?;
        let name = entry.name().replace('\\', "/");
        if name.contains("..") || name.starts_with('/') {
            anyhow::bail!("Arquivo ZIP contém caminho inseguro: {name}");
        }
        if name.starts_with("saves/") {
            has_saves = true;
        }
        if name.starts_with("storage/") {
            has_storage = true;
        }
    }
    if !has_saves || !has_storage {
        anyhow::bail!("Backup incompleto: o ZIP precisa conter ambas as pastas saves/ e storage/ para não corromper o perfil.");
    }

    // Mandatory safety backup of current saves before overwriting: abort if it fails.
    let title_dir = resolve_title_data_dir(cfg);
    if has_existing_saves(&title_dir) {
        create_save_backup(cfg, Some("pre-restore"))
            .context("backup de segurança falhou; restauração cancelada sem alterar seus saves")?;
    }

    // Extract into a staging folder first; the live profile is only swapped once it is complete.
    let staging = title_dir.join(".restore-staging");
    let _ = fs::remove_dir_all(&staging);
    fs::create_dir_all(&staging)?;
    let extracted = (|| -> Result<()> {
        for i in 0..archive.len() {
            let mut entry = archive.by_index(i)?;
            let Some(rel) = entry.enclosed_name() else {
                continue;
            };
            let name = rel.to_string_lossy().replace('\\', "/");
            if !(name.starts_with("saves/") || name.starts_with("storage/")) {
                continue;
            }
            let out_path = staging.join(&rel);
            if entry.is_dir() {
                fs::create_dir_all(&out_path)?;
            } else {
                if let Some(parent) = out_path.parent() {
                    fs::create_dir_all(parent)?;
                }
                let mut out = File::create(&out_path)?;
                std::io::copy(&mut entry, &mut out)?;
            }
        }
        Ok(())
    })();
    if let Err(e) = extracted {
        let _ = fs::remove_dir_all(&staging);
        return Err(e.context("falha ao extrair o backup; seus saves atuais não foram alterados"));
    }
    swap_profile_dirs(&staging, &title_dir)
}

fn has_existing_saves(title_dir: &Path) -> bool {
    title_dir.join("saves").is_dir() || title_dir.join("storage").is_dir()
}

/// Replaces `saves\` and `storage\` in `title_dir` with the ones in `staging`, keeping the
/// old folders until both new ones are in place, and restoring them on failure.
fn swap_profile_dirs(staging: &Path, title_dir: &Path) -> Result<()> {
    let old = title_dir.join(".swap-old");
    let _ = fs::remove_dir_all(&old);
    fs::create_dir_all(&old)?;
    let mut moved_old: Vec<&str> = Vec::new();
    let mut placed_new: Vec<&str> = Vec::new();
    let result = (|| -> Result<()> {
        for sub in ["saves", "storage"] {
            let cur = title_dir.join(sub);
            if cur.exists() {
                fs::rename(&cur, old.join(sub))
                    .with_context(|| format!("movendo {} (feche o jogo)", cur.display()))?;
                moved_old.push(sub);
            }
        }
        for sub in ["saves", "storage"] {
            let src = staging.join(sub);
            if src.exists() {
                fs::rename(&src, title_dir.join(sub))?;
                placed_new.push(sub);
            }
        }
        Ok(())
    })();
    if let Err(e) = result {
        for sub in &placed_new {
            let _ = fs::remove_dir_all(title_dir.join(sub));
        }
        for sub in &moved_old {
            let _ = fs::rename(old.join(sub), title_dir.join(sub));
        }
        let _ = fs::remove_dir_all(staging);
        return Err(e.context("troca de perfil revertida; seus saves anteriores foram mantidos"));
    }
    let _ = fs::remove_dir_all(&old);
    let _ = fs::remove_dir_all(staging);
    Ok(())
}

/// Safely migrates BOTH `saves\` and `storage\` (and NEVER `settings.ini` or `temp\`)
/// from Darner / VIctory / FoxHound or a user-chosen folder.
pub fn migrate_saves_from(cfg: &LauncherConfig, source_folder: &str) -> Result<()> {
    let mut src = PathBuf::from(source_folder.trim());
    // Be helpful if user pointed at parent `data\` instead of `data\7952987A\`
    let title_id = resolve_title_id(cfg);
    if !src.join("saves").is_dir() && src.join(&title_id).join("saves").is_dir() {
        src = src.join(&title_id);
    }

    let src_saves = src.join("saves");
    let src_storage = src.join("storage");
    if !src_saves.is_dir() || !src_storage.is_dir() {
        anyhow::bail!(
            "Pasta de origem inválida: é obrigatório conter AMBAS as subpastas saves\\ e storage\\ em {} (evita perfil zerado).",
            src.display()
        );
    }

    let dest = resolve_title_data_dir(cfg);
    if dest == src {
        anyhow::bail!("A pasta de origem é igual à pasta de saves atual.");
    }

    // Mandatory backup before migrating: abort if it fails.
    if has_existing_saves(&dest) {
        create_save_backup(cfg, Some("pre-migration"))
            .context("backup de segurança falhou; migração cancelada sem alterar seus saves")?;
    }

    let staging = dest.join(".migrate-staging");
    let _ = fs::remove_dir_all(&staging);
    let copied = (|| -> Result<()> {
        for sub in ["saves", "storage"] {
            copy_dir_recursive(&src.join(sub), &staging.join(sub))?;
        }
        Ok(())
    })();
    if let Err(e) = copied {
        let _ = fs::remove_dir_all(&staging);
        return Err(
            e.context("falha ao copiar os saves de origem; seus saves atuais não foram alterados")
        );
    }
    swap_profile_dirs(&staging, &dest)
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<()> {
    fs::create_dir_all(dst)?;
    for ent in WalkDir::new(src) {
        let ent = ent?;
        let rel = ent.path().strip_prefix(src)?;
        let out = dst.join(rel);
        if ent.file_type().is_dir() {
            fs::create_dir_all(&out)?;
        } else if ent.file_type().is_file() {
            if let Some(parent) = out.parent() {
                fs::create_dir_all(parent)?;
            }
            fs::copy(ent.path(), &out)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cfg_for(root: &Path) -> LauncherConfig {
        LauncherConfig {
            larp_dir: root.display().to_string(),
            ..LauncherConfig::default()
        }
    }

    #[test]
    fn restore_rejects_incomplete_backup_without_touching_saves() {
        let root = std::env::temp_dir().join(format!("larp-restore-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let cfg = cfg_for(&root);
        let title = resolve_title_data_dir(&cfg);
        fs::create_dir_all(title.join("saves")).unwrap();
        fs::create_dir_all(title.join("storage")).unwrap();
        fs::write(title.join("saves").join("slot1"), b"mine").unwrap();

        // A ZIP that only has saves/ is refused before anything is deleted.
        let bad = root.join("bad.zip");
        {
            let mut z = ZipWriter::new(File::create(&bad).unwrap());
            z.start_file("saves/slot1", SimpleFileOptions::default())
                .unwrap();
            z.write_all(b"other").unwrap();
            z.finish().unwrap();
        }
        assert!(restore_save_backup(&cfg, &bad.display().to_string()).is_err());
        assert_eq!(
            fs::read(title.join("saves").join("slot1")).unwrap(),
            b"mine"
        );

        // A complete backup restores, and a pre-restore safety backup is created.
        let good = root.join("good.zip");
        {
            let mut z = ZipWriter::new(File::create(&good).unwrap());
            z.start_file("saves/slot1", SimpleFileOptions::default())
                .unwrap();
            z.write_all(b"restored").unwrap();
            z.start_file("storage/x", SimpleFileOptions::default())
                .unwrap();
            z.write_all(b"s").unwrap();
            z.finish().unwrap();
        }
        restore_save_backup(&cfg, &good.display().to_string()).unwrap();
        assert_eq!(
            fs::read(title.join("saves").join("slot1")).unwrap(),
            b"restored"
        );
        let backups: Vec<_> = fs::read_dir(backups_dir(&cfg)).unwrap().flatten().collect();
        assert!(backups
            .iter()
            .any(|e| e.file_name().to_string_lossy().contains("pre-restore")));
        assert!(!title.join(".restore-staging").exists());
        assert!(!title.join(".swap-old").exists());
        let _ = fs::remove_dir_all(&root);
    }
}
