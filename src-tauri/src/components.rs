use crate::download::command;
use reqwest::Client;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::{self, Read, Write},
    path::{Path, PathBuf},
    time::Duration,
};
use tauri::ipc::Channel;

type Result<T> = std::result::Result<T, &'static str>;
const YT: &str = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe";
const FF: &str = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";
const LIMIT: u64 = 256 * 1024 * 1024;
const TOOLS: [&str; 3] = ["yt-dlp", "ffmpeg", "ffprobe"];

// Keep the selected binaries stable for the entire download and installation.
pub static LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

fn root() -> Result<PathBuf> {
    std::env::var_os("LOCALAPPDATA")
        .map(|p| PathBuf::from(p).join("Melo/tools"))
        .ok_or("storage")
}

fn active(base: &Path) -> PathBuf {
    let current = base.join("current");
    if !current.exists() && base.join("previous").is_dir() {
        return base.join("previous");
    }
    current
}

pub fn installed() -> Option<PathBuf> {
    let dir = active(&root().ok()?);
    dir.is_dir().then_some(dir)
}

#[derive(Serialize)]
pub struct Status {
    versions: [Option<String>; 3],
    managed: bool,
    changed: bool,
}

fn inspect(dir: Option<&Path>) -> Status {
    let versions = TOOLS.map(|name| {
        let exe = match dir {
            Some(folder) => folder.join(format!("{name}.exe")),
            None => std::env::split_paths(&std::env::var_os("PATH")?)
                .filter(|p| p.is_absolute())
                .map(|p| p.join(format!("{name}.exe")))
                .find(|p| p.is_file())?,
        };
        let mut cmd = command(&exe);
        if name == "yt-dlp" {
            cmd.args(["--ignore-config", "--no-plugin-dirs", "--version"]);
        } else {
            cmd.arg("-version");
        }
        let out = cmd.stdout(std::process::Stdio::piped()).output().ok()?;
        if !out.status.success() {
            return None;
        }
        let text = String::from_utf8_lossy(&out.stdout);
        let version = text
            .split_whitespace()
            .nth(if name == "yt-dlp" { 0 } else { 2 })?;
        Some(version.chars().take(64).collect())
    });
    Status {
        versions,
        managed: dir.is_some(),
        changed: false,
    }
}

struct Asset {
    url: &'static str,
    hash: String,
}

fn digest(text: &str, yt: bool) -> Result<String> {
    let hex = if yt {
        text.lines().find_map(|line| {
            let mut fields = line.split_whitespace();
            let hash = fields.next()?;
            (fields.next()? == "yt-dlp.exe").then_some(hash)
        })
    } else {
        Some(text.trim())
    };
    hex.filter(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit()))
        .map(str::to_ascii_lowercase)
        .ok_or("integrity")
}

async fn latest(client: &Client, url: &'static str) -> Result<Asset> {
    let sums = if url == YT {
        "https://github.com/yt-dlp/yt-dlp/releases/latest/download/SHA2-256SUMS".to_string()
    } else {
        format!("{FF}.sha256")
    };
    let mut response = client
        .get(sums)
        .timeout(Duration::from_secs(30))
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|_| "network")?;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "network")? {
        if bytes.len() + chunk.len() > 65536 {
            return Err("integrity");
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(Asset {
        url,
        hash: digest(
            std::str::from_utf8(&bytes).map_err(|_| "integrity")?,
            url == YT,
        )?,
    })
}

async fn receive(
    client: &Client,
    asset: &Asset,
    dest: &Path,
    progress: &impl Fn(String),
    label: &str,
) -> Result<()> {
    let expected = asset.hash.as_str();
    let mut response = client
        .get(asset.url)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|_| "network")?;
    let mut file = File::create_new(dest).map_err(|_| "storage")?;
    let mut hash = Sha256::new();
    let mut total = 0;
    let mut last = None;
    while let Some(chunk) = response.chunk().await.map_err(|_| "network")? {
        total += chunk.len() as u64;
        if total > LIMIT {
            return Err("integrity");
        }
        file.write_all(&chunk).map_err(|_| "storage")?;
        hash.update(&chunk);
        let mb = total / 1048576;
        if last != Some(mb) {
            progress(format!("{label} · {mb} MiB"));
            last = Some(mb);
        }
    }
    if hash
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>()
        != expected
    {
        return Err("integrity");
    }
    Ok(())
}

fn unpack(file: &Path, dest: &Path) -> Result<()> {
    let mut archive =
        zip::ZipArchive::new(File::open(file).map_err(|_| "storage")?).map_err(|_| "integrity")?;
    for name in ["ffmpeg.exe", "ffprobe.exe"] {
        let suffix = format!("/bin/{name}");
        let idx = archive
            .file_names()
            .position(|n| n.is_ok_and(|s| s.ends_with(&suffix)))
            .ok_or("integrity")?;
        let entry = archive.by_index(idx).map_err(|_| "integrity")?;
        let size = entry.size();
        if !(1..=LIMIT).contains(&size) {
            return Err("integrity");
        }
        let mut out = File::create_new(dest.join(name)).map_err(|_| "storage")?;
        if io::copy(&mut entry.take(size + 1), &mut out).map_err(|e| {
            eprintln!("unpack {name}: {e}");
            "storage"
        })? != size
        {
            return Err("integrity");
        }
    }
    Ok(())
}

fn move_tools(from: &Path, to: &Path) -> io::Result<()> {
    // Windows may still hold a newly scanned executable open briefly.
    for _ in 0..20 {
        match fs::rename(from, to) {
            Err(e) if matches!(e.raw_os_error(), Some(5 | 32)) => {
                std::thread::sleep(Duration::from_millis(150))
            }
            other => return other,
        }
    }
    fs::rename(from, to)
}

fn activate(base: &Path, stage: &Path) -> Result<()> {
    let current = base.join("current");
    let previous = base.join("previous");
    if current.exists() {
        if previous.exists() {
            fs::remove_dir_all(&previous).map_err(|_| "storage")?;
        }
        move_tools(&current, &previous).map_err(|_| "storage")?;
    }
    if let Err(e) = move_tools(stage, &current) {
        eprintln!("activate: {e}");
        let _ = move_tools(&previous, &current);
        return Err("storage");
    }
    let _ = fs::remove_dir_all(previous);
    Ok(())
}

async fn install(base: &Path, force: bool, progress: impl Fn(String)) -> Result<Status> {
    #[allow(deprecated)] // Match the Tauri updater TLS provider.
    let _ = rustls::crypto::ring::default_provider().install_default();
    let client = Client::builder()
        .https_only(true)
        .user_agent("Melo-components")
        .read_timeout(Duration::from_secs(35))
        .timeout(Duration::from_secs(600))
        .build()
        .map_err(|_| "network")?;
    let yt = latest(&client, YT).await?;
    let ff = latest(&client, FF).await?;
    let marker = format!("{}\n{}", yt.hash, ff.hash);
    let current = active(base);
    if !force
        && fs::read_to_string(current.join("release.txt"))
            .ok()
            .as_ref()
            == Some(&marker)
    {
        let status = inspect(Some(&current));
        if status.versions.iter().all(Option::is_some) {
            return Ok(status);
        }
    }
    fs::create_dir_all(base).map_err(|_| "storage")?;
    let temp = tempfile::tempdir_in(base).map_err(|_| "storage")?;
    let stage = temp.path().join("tools");
    fs::create_dir(&stage).map_err(|_| "storage")?;
    receive(&client, &yt, &stage.join("yt-dlp.exe"), &progress, "yt-dlp").await?;
    let archive = temp.path().join("ffmpeg.zip");
    receive(&client, &ff, &archive, &progress, "FFmpeg").await?;
    progress("verify".into());
    unpack(&archive, &stage)?;
    progress("inspect".into());
    let mut status = inspect(Some(&stage));
    if status.versions.iter().any(Option::is_none) {
        return Err("integrity");
    }
    fs::write(stage.join("release.txt"), marker).map_err(|_| "storage")?;
    activate(base, &stage)?;
    status.changed = true;
    Ok(status)
}

#[tauri::command]
pub async fn component_status(window: tauri::Window) -> Result<Status> {
    if window.label() != "main" {
        return Err("access");
    }
    let _guard = LOCK.lock().await;
    tauri::async_runtime::spawn_blocking(|| inspect(installed().as_deref()))
        .await
        .map_err(|_| "storage")
}

#[tauri::command]
pub async fn install_components(
    window: tauri::Window,
    force: bool,
    progress: Channel<String>,
) -> Result<Status> {
    if window.label() != "main" {
        return Err("access");
    }
    let _guard = LOCK.try_lock().map_err(|_| "busy")?;
    install(&root()?, force, |s| {
        let _ = progress.send(s);
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn digest_matches_exact_filename() {
        let hash = "a".repeat(64);
        assert!(digest(&format!("{hash}  yt-dlp.exe.old"), true).is_err());
        assert_eq!(digest(&format!("{hash}  yt-dlp.exe"), true).unwrap(), hash);
        assert!(digest("invalid", false).is_err());
    }
    #[test]
    fn failed_activation_restores_previous() {
        let dir = tempfile::tempdir().unwrap();
        let base = dir.path();
        fs::create_dir(base.join("current")).unwrap();
        fs::write(base.join("current/old"), "ok").unwrap();
        assert!(activate(base, &base.join("absent")).is_err());
        assert!(active(base).join("old").is_file());
    }
    #[test]
    #[ignore = "downloads public Windows tools into an isolated temporary directory"]
    fn live_install() {
        let dir = tempfile::tempdir().unwrap();
        tauri::async_runtime::block_on(async {
            let result = install(dir.path(), false, |s| println!("{s}"))
                .await
                .unwrap();
            println!("{:?}", result.versions);
            assert!(result.changed);
            assert!(!install(dir.path(), false, |_| {}).await.unwrap().changed);
        });
    }
}
