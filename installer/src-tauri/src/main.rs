#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::{self, File};
use std::io::{Read, Write};
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{Emitter, Manager};

#[derive(Clone, serde::Serialize)]
struct ProgressPayload {
    pct: f64,
    label: String,
}

#[tauri::command]
fn win_minimize(app: tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.minimize();
    }
}

#[tauri::command]
fn win_close(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn get_default_install_dir() -> String {
    let base = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| "C:\\Delveria".to_string());
    PathBuf::from(base)
        .join("Delveria")
        .to_string_lossy()
        .to_string()
}

#[tauri::command]
fn pick_install_dir(current: String) -> Option<String> {
    let script = format!(
        "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.SelectedPath = '{}'; if ($f.ShowDialog() -eq 'OK') {{ $f.SelectedPath }}",
        current.replace('\'', "''")
    );
    let out = Command::new("powershell")
        .args(["-NoProfile", "-Command", &script])
        .output()
        .ok()?;
    let picked = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if picked.is_empty() { None } else { Some(picked) }
}

fn download_from_local_server(app: &tauri::AppHandle, dest: &Path) -> Result<(), String> {
    let mut stream = TcpStream::connect("127.0.0.1:4174").map_err(|e| e.to_string())?;
    stream
        .write_all(b"GET /Delveria.exe HTTP/1.1\r\nHost: 127.0.0.1:4174\r\nConnection: close\r\n\r\n")
        .map_err(|e| e.to_string())?;

    let mut buf = Vec::new();
    let mut header_done = false;
    let mut content_len: usize = 21_900_000;
    let mut out_file: Option<File> = None;
    let mut written: usize = 0;
    let mut chunk = [0u8; 65536];

    loop {
        let n = stream.read(&mut chunk).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        if !header_done {
            buf.extend_from_slice(&chunk[..n]);
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                let header_str = String::from_utf8_lossy(&buf[..pos]);
                if !header_str.starts_with("HTTP/1.1 200") && !header_str.starts_with("HTTP/1.0 200") {
                    return Err("Serwer nie zwrócił pliku Delveria.exe".to_string());
                }
                for line in header_str.lines() {
                    if let Some(val) = line.strip_prefix("Content-Length:").or_else(|| line.strip_prefix("content-length:")) {
                        if let Ok(len) = val.trim().parse::<usize>() {
                            content_len = len.max(1);
                        }
                    }
                }
                let mut f = File::create(dest).map_err(|e| e.to_string())?;
                let body_start = pos + 4;
                f.write_all(&buf[body_start..]).map_err(|e| e.to_string())?;
                written += buf.len() - body_start;
                out_file = Some(f);
                header_done = true;
                buf.clear();
            }
        } else if let Some(ref mut f) = out_file {
            f.write_all(&chunk[..n]).map_err(|e| e.to_string())?;
            written += n;
        }

        if header_done {
            let pct = ((written as f64 / content_len as f64) * 85.0).min(85.0);
            let mb = written as f64 / (1024.0 * 1024.0);
            let _ = app.emit(
                "install-progress",
                ProgressPayload {
                    pct,
                    label: format!("Pobieranie Delveria.exe ({:.1} MB)...", mb),
                },
            );
        }
    }

    if !header_done {
        return Err("Brak odpowiedzi z serwera".to_string());
    }
    Ok(())
}

#[tauri::command]
fn run_install(app: tauri::AppHandle, target_dir: String, create_shortcut: bool) -> Result<String, String> {
    let dir = PathBuf::from(&target_dir);
    fs::create_dir_all(&dir).map_err(|e| format!("Nie można utworzyć folderu: {}", e))?;
    let dest_exe = dir.join("Delveria.exe");

    let _ = app.emit(
        "install-progress",
        ProgressPayload {
            pct: 5.0,
            label: "Pobieranie plików gry...".to_string(),
        },
    );

    if download_from_local_server(&app, &dest_exe).is_err() {
        // Fallback: skopiuj lokalny Delveria.exe jeśli istnieje obok instalatora lub w repozytorium
        let mut candidates = vec![PathBuf::from("c:\\Users\\PC\\Desktop\\Eclipse\\Eclipse-gra\\Delveria.exe")];
        if let Ok(cur) = std::env::current_exe() {
            if let Some(p) = cur.parent() {
                candidates.insert(0, p.join("Delveria.exe"));
            }
        }
        let src = candidates
            .into_iter()
            .find(|p| p.exists())
            .ok_or_else(|| "Uruchom stronę przez Otworz_strone_Delverii.bat, aby pobrać pliki gry.".to_string())?;
        fs::copy(&src, &dest_exe).map_err(|e| format!("Błąd kopiowania: {}", e))?;
        let _ = app.emit(
            "install-progress",
            ProgressPayload {
                pct: 85.0,
                label: "Kopiowanie Delveria.exe...".to_string(),
            },
        );
    }

    if create_shortcut {
        let _ = app.emit(
            "install-progress",
            ProgressPayload {
                pct: 94.0,
                label: "Tworzenie skrótu na pulpicie...".to_string(),
            },
        );
        let exe_str = dest_exe.to_string_lossy().replace('\'', "''");
        let dir_str = dir.to_string_lossy().replace('\'', "''");
        let ps = format!(
            "$ws = New-Object -ComObject WScript.Shell; $desk = [Environment]::GetFolderPath('Desktop'); $s = $ws.CreateShortcut(\"$desk\\Delveria.lnk\"); $s.TargetPath = '{}'; $s.WorkingDirectory = '{}'; $s.Save()",
            exe_str, dir_str
        );
        let _ = Command::new("powershell")
            .args(["-NoProfile", "-Command", &ps])
            .output();
    }

    let _ = app.emit(
        "install-progress",
        ProgressPayload {
            pct: 100.0,
            label: "Instalacja zakończona!".to_string(),
        },
    );

    Ok(dest_exe.to_string_lossy().to_string())
}

#[tauri::command]
fn launch_game(exe_path: String) -> Result<(), String> {
    Command::new(&exe_path)
        .spawn()
        .map_err(|e| format!("Nie udało się uruchomić gry: {}", e))?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            win_minimize,
            win_close,
            get_default_install_dir,
            pick_install_dir,
            run_install,
            launch_game
        ])
        .run(tauri::generate_context!())
        .expect("error while running delveria installer");
}
