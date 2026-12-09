use regex::Regex;
use std::fs;
use std::path::Path;

use crate::ini::decode_text;
use crate::models::CrashDiagnosis;
use crate::util::tr;

/// Diagnoses a non-zero exit code by inspecting both the Windows exit code
/// and the latest entry in `data\<title_id>\crashes.log` and `logs\play.log`.
pub fn diagnose_exit(
    exit_code: i32,
    title_data_dir: &Path,
    log_path: &Path,
    lang: &str,
) -> Option<CrashDiagnosis> {
    if exit_code == 0 {
        return None;
    }

    let hex_code = format!("0x{:08X}", exit_code as u32);
    let crashes_path = title_data_dir.join("crashes.log");
    let (offset, crash_excerpt) = extract_latest_crash_offset(&crashes_path);
    let play_tail = read_log_tail(log_path, 80);

    // 1. Check `0x80000003` (-2147483645) breakpoint offsets from crashes.log first
    if exit_code == -2147483645 {
        if let Some(ref off) = offset {
            let off_lc = off.to_ascii_lowercase();
            if off_lc == "+0x3e42541" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "error".into(),
                    title_key: "crash.missing_ttdb".into(),
                    cause: tr(lang, "Arquivo data\\ttdb\\graphics\\ttdb_graphics.ttpf ausente ou incompleto (tamanho esperado: 34.411.776 bytes).", "File data\\ttdb\\graphics\\ttdb_graphics.ttpf is missing or incomplete (expected size: 34,411,776 bytes).").into(),
                    fixes: vec![
                        tr(lang, "Verifique se <pasta_do_jogo>\\data\\ttdb\\graphics\\ttdb_graphics.ttpf existe com exatos 34.411.776 bytes.", "Check that <game_folder>\\data\\ttdb\\graphics\\ttdb_graphics.ttpf exists and is exactly 34,411,776 bytes.").into(),
                        tr(lang, "Restaure a subpasta graphics\\ a partir do pacote completo do jogo.", "Restore the graphics\\ subfolder from the complete game package.").into(),
                    ],
                    suggested_action: Some("select_game".into()),
                    crash_excerpt,
                });
            }
            if off_lc == "+0x247af2d" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "error".into(),
                    title_key: "crash.custom_resolution".into(),
                    cause: tr(lang, "Assert do pool de UI por resolução customizada não suportada pela build atual.", "UI pool assert caused by a custom resolution the current build does not support.").into(),
                    fixes: vec![
                        tr(lang, "Defina a resolução como 'default' ou um preset suportado (4K, 1440p, 1080p, 936p, 720p, 3440x1440, 5120x1440).", "Set the resolution to 'default' or a supported preset (4K, 1440p, 1080p, 936p, 720p, 3440x1440, 5120x1440).").into(),
                        tr(lang, "Atualize o larp.exe para a release mais recente.", "Update larp.exe to the latest release.").into(),
                    ],
                    suggested_action: Some("open_settings".into()),
                    crash_excerpt,
                });
            }
            if off_lc == "+0x2219650" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "error".into(),
                    title_key: "crash.series_s_native_dlaa".into(),
                    cause: tr(lang, "Modo Series S não suporta escala nativa 1.0 (DLAA) em 1920x1080 durante o boot.", "Series S mode does not support native 1.0 scale (DLAA) at 1920x1080 during boot.").into(),
                    fixes: vec![
                        tr(lang, "Mude Upscaler Mode para Quality ou Performance em Configurações -> Vídeo.", "Change Upscaler Mode to Quality or Performance in Settings -> Video.").into(),
                        tr(lang, "Ou alterne o perfil de console para Xbox Series X.", "Or switch the console profile to Xbox Series X.").into(),
                    ],
                    suggested_action: Some("open_settings".into()),
                    crash_excerpt,
                });
            }
            if off_lc == "+0x2237178" || off_lc == "+0x2237320" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "error".into(),
                    title_key: "crash.rpf_mount".into(),
                    cause: tr(lang, "Falha ao montar pacotes .rpf (appdata0.rpf ausente, renomeado ou game_scarlett_master.exe fora da pasta correta).", "Failed to mount .rpf packages (appdata0.rpf missing or renamed, or game_scarlett_master.exe outside the correct folder).").into(),
                    fixes: vec![
                        tr(lang, "Garanta que game_scarlett_master.exe esteja na mesma pasta que appdata0.rpf e os demais .rpf.", "Make sure game_scarlett_master.exe is in the same folder as appdata0.rpf and the other .rpf files.").into(),
                        tr(lang, "Re-selecione a pasta do jogo no launcher.", "Re-select the game folder in the launcher.").into(),
                    ],
                    suggested_action: Some("select_game".into()),
                    crash_excerpt,
                });
            }
            if off_lc == "+0x1ce6e13" || off_lc == "+0x29defb1" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "error".into(),
                    title_key: "crash.corrupt_rpf".into(),
                    cause: tr(lang, "Arquivo .rpf truncado ou zerado (comum em story000_restofworld.rpf ou levels.rpf após cópia interrompida).", "Truncated or zeroed .rpf file (common with story000_restofworld.rpf or levels.rpf after an interrupted copy).").into(),
                    fixes: vec![
                        tr(lang, "Verifique a integridade dos arquivos .rpf e copie novamente os arquivos corrompidos.", "Verify the integrity of the .rpf files and copy the corrupted files again.").into(),
                    ],
                    suggested_action: None,
                    crash_excerpt,
                });
            }
            if off_lc == "+0x4dcbc9d" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "error".into(),
                    title_key: "crash.spatial_audio".into(),
                    cause: tr(lang, "Falha ao inicializar áudio espacial (ISpatialAudioClient) no dispositivo de reprodução padrão.", "Failed to initialize spatial audio (ISpatialAudioClient) on the default playback device.").into(),
                    fixes: vec![
                        tr(lang, "Em Configurações do Windows -> Som -> seu dispositivo -> Áudio Espacial, ative 'Windows Sonic' uma vez e depois pode voltar para Desativado.", "In Windows Settings -> Sound -> your device -> Spatial audio, enable 'Windows Sonic' once; you can switch it back to Off afterwards.").into(),
                        tr(lang, "Atualize o larp.exe para a versão mais recente.", "Update larp.exe to the latest version.").into(),
                    ],
                    suggested_action: None,
                    crash_excerpt,
                });
            }
            if off_lc == "+0x2215c35" || off_lc == "+0x23cf683" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "warn".into(),
                    title_key: "crash.watchdog_timeout".into(),
                    cause: tr(lang, "O watchdog de 30 segundos do jogo encerrou o processo durante compilação pesada de shaders ou I/O de disco.", "The game's 30-second watchdog killed the process during heavy shader compilation or disk I/O.").into(),
                    fixes: vec![
                        tr(lang, "Apenas abra novamente: os shaders já compilados em cache\\ são mantidos e o carregamento continuará de onde parou.", "Just launch again: shaders already compiled in cache\\ are kept and loading resumes where it stopped.").into(),
                        tr(lang, "Se persistir, use o modo 'Pré-compilar Shaders' ou desative o watchdog na aba Diagnóstico (Bisect).", "If it persists, use 'Precompile Shaders' mode or disable the watchdog in the Diagnostics tab (Bisect).").into(),
                    ],
                    suggested_action: Some("preload_shaders".into()),
                    crash_excerpt,
                });
            }
            if off_lc == "+0x2279daa" {
                return Some(CrashDiagnosis {
                    exit_code,
                    hex_code,
                    offset,
                    severity: "warn".into(),
                    title_key: "crash.streaming_deadlock".into(),
                    cause: tr(lang, "Verificação de deadlock de streaming do próprio jogo (+0x2279daa — issue conhecido #1523 na v1.2.4).", "The game's own streaming deadlock check (+0x2279daa — known issue #1523 in v1.2.4).").into(),
                    fixes: vec![
                        tr(lang, "Reduza stream_budget (ex.: 2500–3000 MB) ou use o perfil Series S para aliviar pressão de VRAM/streaming.", "Lower stream_budget (e.g. 2500–3000 MB) or use the Series S profile to ease VRAM/streaming pressure.").into(),
                        tr(lang, "Garanta que o jogo e o cache estejam em SSD e com pagefile gerenciado pelo sistema.", "Make sure the game and cache are on an SSD with a system-managed pagefile.").into(),
                    ],
                    suggested_action: Some("open_settings".into()),
                    crash_excerpt,
                });
            }
        }
    }

    // 2. Match known Windows/DXGI exit codes
    match exit_code {
        78 => Some(CrashDiagnosis {
            exit_code,
            hex_code,
            offset,
            severity: "error".into(),
            title_key: "crash.unsupported_gpu".into(),
            cause: tr(lang, "GPU sem suporte a DirectX Raytracing (DXR tier 0.0 — ex.: GTX 10/16, RX 5000/RDNA 1 ou iGPU antiga).", "GPU without DirectX Raytracing support (DXR tier 0.0 — e.g. GTX 10/16, RX 5000/RDNA 1 or an old iGPU).").into(),
            fixes: vec![
                tr(lang, "Em notebooks ou CPUs com vídeo integrado, defina Larp\\bin\\larp.exe como Alto Desempenho (GPU dedicada RTX/Radeon) nas Configurações de Gráficos do Windows.", "On laptops or CPUs with integrated graphics, set Larp\\bin\\larp.exe to High performance (dedicated RTX/Radeon GPU) in Windows Graphics settings.").into(),
                tr(lang, "Placas sem DXR não são suportadas; para apenas testar o boot sem RT, há o switch LARP_ALLOW_NO_RT=1 na aba Diagnóstico (pode travar em cenas 3D).", "Cards without DXR are not supported; to just test booting without RT, there is the LARP_ALLOW_NO_RT=1 switch in the Diagnostics tab (may freeze in 3D scenes).").into(),
            ],
            suggested_action: Some("open_graphics_settings".into()),
            crash_excerpt: crash_excerpt.or(play_tail),
        }),
        -2005270523 => Some(CrashDiagnosis {
            exit_code,
            hex_code,
            offset,
            severity: "error".into(),
            title_key: "crash.device_removed".into(),
            cause: tr(lang, "DXGI_ERROR_DEVICE_REMOVED (GPU reset / shader heap ou VRAM esgotados).", "DXGI_ERROR_DEVICE_REMOVED (GPU reset / shader heap or VRAM exhausted).").into(),
            fixes: vec![
                tr(lang, "NVIDIA: aplique o NVIDIA Shader Heap (1024 MiB para 8–10 GB VRAM ou 2048 MiB para 12 GB+) no botão de correção rápida. Se criou perfil manual no NVIDIA Profile Inspector para larp.exe, remova-o antes (pode sobrescrever com valor menor).", "NVIDIA: apply the NVIDIA Shader Heap (1024 MiB for 8–10 GB VRAM or 2048 MiB for 12 GB+) with the quick-fix button. If you created a manual NVIDIA Profile Inspector profile for larp.exe, remove it first (it may override with a smaller value).").into(),
                tr(lang, "OptiScaler com entrada DLSS: desligue o upscaler no menu F10 antes de carregar um save e ligue novamente após carregar.", "OptiScaler with DLSS input: turn the upscaler off in the F10 menu before loading a save and turn it back on after loading.").into(),
                tr(lang, "GPUs 8–12 GB: use o perfil Series S e defina stream_budget = 2500–3000 MB (ou 2000 MB em 8 GB).", "8–12 GB GPUs: use the Series S profile and set stream_budget = 2500–3000 MB (or 2000 MB on 8 GB).").into(),
                tr(lang, "AMD: use a build Windows AMD (v1.3.0+) na aba Atualizações e limpe o cache se atualizou o driver.", "AMD: use the Windows AMD build (v1.3.0+) from the Updates tab and clear the cache if you updated the driver.").into(),
                tr(lang, "Para investigar a causa exata, ative LARP_D3D12_DRED=1 na aba Diagnóstico e gere o zip-logs.", "To investigate the exact cause, enable LARP_D3D12_DRED=1 in the Diagnostics tab and generate zip-logs.").into(),
            ],
            suggested_action: Some("fix_nv_profile".into()),
            crash_excerpt: crash_excerpt.or(play_tail),
        }),
        -2005270522 => Some(CrashDiagnosis {
            exit_code,
            hex_code,
            offset,
            severity: "error".into(),
            title_key: "crash.device_hung".into(),
            cause: tr(lang, "DXGI_ERROR_DEVICE_HUNG (driver de vídeo travou em um comando da GPU).", "DXGI_ERROR_DEVICE_HUNG (the graphics driver hung on a GPU command).").into(),
            fixes: vec![
                tr(lang, "Ative LARP_D3D12_DRED=1 na aba Diagnóstico para capturar o comando exato no play.log.", "Enable LARP_D3D12_DRED=1 in the Diagnostics tab to capture the exact command in play.log.").into(),
                tr(lang, "Em AMD, confirme que está usando o canal AMD com LARP_NO_LIVE_QUADS e LARP_HEAP_FIRST_LANE ativos.", "On AMD, confirm you are using the AMD channel with LARP_NO_LIVE_QUADS and LARP_HEAP_FIRST_LANE enabled.").into(),
                tr(lang, "Gere um pacote de logs via 'Gerar ZIP de Logs' para reportar o erro.", "Generate a log package via 'Generate Logs ZIP' to report the error.").into(),
            ],
            suggested_action: Some("enable_dred".into()),
            crash_excerpt: crash_excerpt.or(play_tail),
        }),
        -1073741819 => Some(CrashDiagnosis {
            exit_code,
            hex_code,
            offset,
            severity: "error".into(),
            title_key: "crash.access_violation".into(),
            cause: tr(lang, "Access Violation (0xC0000005) — comum em falhas do compilador de shaders (ex.: amdxc64.dll) ou cache incompatível.", "Access Violation (0xC0000005) — common with shader compiler failures (e.g. amdxc64.dll) or an incompatible cache.").into(),
            fixes: vec![
                tr(lang, "Em GPUs AMD, use a build mais recente do canal AMD e limpe o cache de pipelines.", "On AMD GPUs, use the latest AMD channel build and clear the pipeline cache.").into(),
                tr(lang, "Verifique se algum mod em mods\\ ou proxy winmm.dll está causando conflito (teste com LARP_NO_MODS=1).", "Check whether a mod in mods\\ or a winmm.dll proxy is causing a conflict (test with LARP_NO_MODS=1).").into(),
            ],
            suggested_action: Some("open_cache".into()),
            crash_excerpt: crash_excerpt.or(play_tail),
        }),
        -1073740791 => Some(CrashDiagnosis {
            exit_code,
            hex_code,
            offset,
            severity: "error".into(),
            title_key: "crash.water_target".into(),
            cause: tr(lang, "Aborto intencional (WaterTarget: sem cópia no host / VRAM ou Pagefile insuficientes / iGPU selecionada).", "Intentional abort (WaterTarget: no host copy / insufficient VRAM or pagefile / iGPU selected).").into(),
            fixes: vec![
                tr(lang, "Notebooks / CPUs com vídeo integrado: em Configurações do Windows -> Tela -> Gráficos, adicione Larp\\bin\\larp.exe como Alto Desempenho.", "Laptops / CPUs with integrated graphics: in Windows Settings -> Display -> Graphics, add Larp\\bin\\larp.exe as High performance.").into(),
                tr(lang, "GPUs de 6–8 GB: use Series S e stream_budget = 2000 MB.", "6–8 GB GPUs: use Series S and stream_budget = 2000 MB.").into(),
                tr(lang, "Verifique se o Arquivo de Paginação (Pagefile) do Windows está ativo em SSD (gerenciado pelo sistema ou >= 2x RAM).", "Check that the Windows paging file (pagefile) is enabled on an SSD (system-managed or >= 2x RAM).").into(),
            ],
            suggested_action: Some("apply_vram_preset".into()),
            crash_excerpt: crash_excerpt.or(play_tail),
        }),
        _ => {
            // Check log text for replacement shader missing or unsupported GPU mesh shaders
            let missing_shaders = play_tail
                .as_deref()
                .is_some_and(|t| t.contains("no replacement shaders"));
            let no_mesh_shaders = play_tail
                .as_deref()
                .is_some_and(|t| t.contains("host GPU has no mesh shaders"));
            let (title_key, cause, fixes) = if missing_shaders {
                (
                    "crash.no_replacement_shaders".into(),
                    tr(lang, "Pasta bin\\shader-replace não encontrada ao lado de larp.exe.", "Folder bin\\shader-replace not found next to larp.exe.").into(),
                    vec![
                        tr(lang, "Use o pacote FULL.zip da release (não 'Source code zip') para ter bin\\shader-replace\\, dlss\\ e fsr\\.", "Use the release's FULL.zip package (not 'Source code zip') to get bin\\shader-replace\\, dlss\\ and fsr\\.").into(),
                    ],
                )
            } else if no_mesh_shaders {
                (
                    "crash.no_mesh_shaders".into(),
                    tr(lang, "GPU sem suporte a Mesh Shaders / Shader Model 6.6 (DirectX 12 Ultimate).", "GPU without Mesh Shaders / Shader Model 6.6 support (DirectX 12 Ultimate).").into(),
                    vec![
                        tr(lang, "Placas sem DXR / Mesh Shaders (como GTX 10/16) não conseguem criar pipelines de mesh shader; isso é uma limitação de hardware, não arquivos corrompidos.", "Cards without DXR / Mesh Shaders (such as GTX 10/16) cannot create mesh shader pipelines; this is a hardware limitation, not corrupted files.").into(),
                        tr(lang, "Em notebooks ou PCs com vídeo integrado, confirme que larp.exe está usando sua GPU dedicada RTX/Radeon em Alto Desempenho.", "On laptops or PCs with integrated graphics, confirm larp.exe is using your dedicated RTX/Radeon GPU in High performance mode.").into(),
                    ],
                )
            } else {
                (
                    "crash.unknown".into(),
                    tr(
                        lang,
                        "O processo encerrou com código {exit_code} ({hex_code}).",
                        "The process exited with code {exit_code} ({hex_code}).",
                    )
                    .replace("{exit_code}", &exit_code.to_string())
                    .replace("{hex_code}", &hex_code),
                    vec![
                        tr(lang, "Verifique as últimas linhas do play.log na aba Diagnóstico.", "Check the last lines of play.log in the Diagnostics tab.").into(),
                        tr(lang, "Use 'Gerar ZIP de Logs' (inclui play.log, BUILD.txt e notas de cache\\pipelines\\; revise antes de compartilhar).", "Use 'Generate Logs ZIP' (includes play.log, BUILD.txt and cache\\pipelines\\ notes; review before sharing).").into(),
                    ],
                )
            };
            Some(CrashDiagnosis {
                exit_code,
                hex_code,
                offset,
                severity: "error".into(),
                title_key,
                cause,
                fixes,
                suggested_action: Some("zip_logs".into()),
                crash_excerpt: crash_excerpt.or(play_tail),
            })
        }
    }
}

fn extract_latest_crash_offset(crashes_path: &Path) -> (Option<String>, Option<String>) {
    let Ok(bytes) = fs::read(crashes_path) else {
        return (None, None);
    };
    let text = decode_text(&bytes);
    let lines: Vec<&str> = text.lines().collect();
    if lines.is_empty() {
        return (None, None);
    }
    let start = lines.len().saturating_sub(40);
    let tail = lines[start..].join("\n");
    let re = Regex::new(r"dll(\+0x[0-9a-fA-F]+)").ok();
    let offset = re.and_then(|r| {
        r.captures_iter(&tail)
            .last()
            .and_then(|c| c.get(1).map(|m| m.as_str().to_owned()))
    });
    (offset, Some(tail))
}

fn read_log_tail(log_path: &Path, max_lines: usize) -> Option<String> {
    let bytes = fs::read(log_path).ok()?;
    let text = decode_text(&bytes);
    let lines: Vec<&str> = text.lines().collect();
    if lines.is_empty() {
        return None;
    }
    let start = lines.len().saturating_sub(max_lines);
    Some(lines[start..].join("\n"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn diagnoses_known_exit_codes_and_offsets() {
        let dir = std::env::temp_dir().join(format!("larp-crash-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let crashes = dir.join("crashes.log");
        let play_log = dir.join("play.log");
        fs::write(
            &crashes,
            "larp: unhandled exception 0x80000003 at larp-image-b99f876b74d4a77f.dll+0x3e42541\n",
        )
        .unwrap();

        let diag = diagnose_exit(-2147483645, &dir, &play_log, "pt-BR").unwrap();
        assert_eq!(diag.title_key, "crash.missing_ttdb");
        assert_eq!(diag.offset.as_deref(), Some("+0x3e42541"));

        let dev_rem = diagnose_exit(-2005270523, &dir, &play_log, "pt-BR").unwrap();
        assert_eq!(dev_rem.title_key, "crash.device_removed");
        assert_eq!(dev_rem.hex_code, "0x887A0005");

        let no_dxr = diagnose_exit(78, &dir, &play_log, "pt-BR").unwrap();
        assert_eq!(no_dxr.title_key, "crash.unsupported_gpu");
        assert_eq!(no_dxr.hex_code, "0x0000004E");

        fs::write(
            &crashes,
            "larp: unhandled exception 0x80000003 at larp-image-b99f876b74d4a77f.dll+0x2279daa\n",
        )
        .unwrap();
        let deadlock = diagnose_exit(-2147483645, &dir, &play_log, "pt-BR").unwrap();
        assert_eq!(deadlock.title_key, "crash.streaming_deadlock");

        assert!(diagnose_exit(0, &dir, &play_log, "pt-BR").is_none());
        let _ = fs::remove_dir_all(&dir);
    }
}
