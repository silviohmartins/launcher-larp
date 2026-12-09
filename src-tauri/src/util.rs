//! Small shared helpers: poison-tolerant locking, path containment checks,
//! PowerShell `-EncodedCommand` encoding and atomic file writes.

use anyhow::{Context, Result};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::{Mutex, MutexGuard};

/// Locks a mutex, recovering the inner value if another thread panicked while holding it.
/// A panic in a log reader thread must never take the whole launcher down with it.
pub fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Normalizes a path lexically (no filesystem access): resolves `.` and `..`
/// and keeps the prefix/root. Used when the target may not exist yet.
pub fn normalize_lexically(p: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for comp in p.components() {
        match comp {
            Component::ParentDir => {
                out.pop();
            }
            Component::CurDir => {}
            other => out.push(other.as_os_str()),
        }
    }
    out
}

fn canonical_or_lexical(p: &Path) -> PathBuf {
    fs::canonicalize(p).unwrap_or_else(|_| normalize_lexically(p))
}

/// True when `child` is `root` itself or lies inside it (case-insensitive on Windows).
pub fn is_within(child: &Path, root: &Path) -> bool {
    if root.as_os_str().is_empty() {
        return false;
    }
    let c = canonical_or_lexical(child);
    let r = canonical_or_lexical(root);
    #[cfg(windows)]
    {
        let cs = c.to_string_lossy().to_ascii_lowercase();
        let rs = r.to_string_lossy().to_ascii_lowercase();
        let rs = rs.trim_end_matches(['\\', '/']);
        cs == rs || cs.starts_with(&format!("{rs}\\")) || cs.starts_with(&format!("{rs}/"))
    }
    #[cfg(not(windows))]
    {
        c.starts_with(&r)
    }
}

/// Encodes a PowerShell script for `-EncodedCommand` (Base64 of UTF-16LE), so paths
/// containing `$`, quotes or backticks are never re-interpreted by an outer shell.
pub fn ps_encode(script: &str) -> String {
    let bytes: Vec<u8> = script.encode_utf16().flat_map(u16::to_le_bytes).collect();
    base64_encode(&bytes)
}

fn base64_encode(input: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b = [
            chunk[0],
            *chunk.get(1).unwrap_or(&0),
            *chunk.get(2).unwrap_or(&0),
        ];
        let n = (u32::from(b[0]) << 16) | (u32::from(b[1]) << 8) | u32::from(b[2]);
        out.push(T[(n >> 18) as usize & 63] as char);
        out.push(T[(n >> 12) as usize & 63] as char);
        out.push(if chunk.len() > 1 {
            T[(n >> 6) as usize & 63] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            T[n as usize & 63] as char
        } else {
            '='
        });
    }
    out
}

/// Quotes a string as a PowerShell single-quoted literal.
pub fn ps_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

/// Writes a file atomically: write to `<path>.tmp`, flush, then rename over the target.
pub fn write_atomic(path: &Path, contents: &[u8]) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let mut tmp = path.as_os_str().to_owned();
    tmp.push(".tmp");
    let tmp = PathBuf::from(tmp);
    {
        use std::io::Write;
        let mut f = fs::File::create(&tmp).with_context(|| format!("criando {}", tmp.display()))?;
        f.write_all(contents)?;
        f.sync_all()?;
    }
    fs::rename(&tmp, path).with_context(|| format!("gravando {}", path.display()))?;
    Ok(())
}

/// Picks the pt-BR or English variant of a backend message based on the UI language.
pub fn tr<'a>(lang: &str, pt: &'a str, en: &'a str) -> &'a str {
    if lang.eq_ignore_ascii_case("en") {
        en
    } else {
        pt
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_powershell_base64_utf16le() {
        // "a" -> 61 00 -> "YQA="
        assert_eq!(ps_encode("a"), "YQA=");
        assert_eq!(base64_encode(b"Man"), "TWFu");
        assert_eq!(base64_encode(b"Ma"), "TWE=");
    }

    #[test]
    fn containment_check_rejects_escape() {
        let root = std::env::temp_dir().join("larp-within-root");
        assert!(is_within(&root.join("mods").join("a.dll"), &root));
        assert!(!is_within(&root.join("..").join("evil.dll"), &root));
        assert!(!is_within(Path::new("C:\\Windows\\System32\\x.dll"), &root));
        assert!(!is_within(&root, Path::new("")));
    }

    #[test]
    fn quotes_powershell_literals() {
        assert_eq!(ps_quote("C:\\it's $here"), "'C:\\it''s $here'");
    }
}
