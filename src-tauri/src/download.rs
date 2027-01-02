use std::{
    fs,
    process::{Command, Stdio},
    time::{Duration, Instant},
};
use tauri::ipc::Response;

const MAX_BYTES: u64 = 64 * 1024 * 1024;

fn valid_url(input: &str) -> bool {
    tauri::Url::parse(input).is_ok_and(|url| {
        url.scheme() == "https"
            && url.host_str().is_some()
            && url.username().is_empty()
            && url.password().is_none()
    })
}

pub(crate) fn command(name: impl AsRef<std::ffi::OsStr>) -> Command {
    let mut cmd = Command::new(name);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    cmd
}

fn fetch(url: String) -> Result<Vec<u8>, &'static str> {
    if !valid_url(&url) {
        return Err("url");
    }
    #[cfg(windows)]
    let folder = crate::components::installed();
    #[cfg(not(windows))]
    let folder: Option<std::path::PathBuf> = None;
    let program = |name: &str| {
        folder
            .as_ref()
            .map(|p| p.join(format!("{name}.exe")))
            .unwrap_or_else(|| name.into())
    };
    for tool in ["ffmpeg", "ffprobe"] {
        if !command(program(tool))
            .arg("-version")
            .status()
            .is_ok_and(|s| s.success())
        {
            return Err("ffmpeg");
        }
    }
    let dir = tempfile::tempdir().map_err(|_| "storage")?;
    let mut cmd = command(program("yt-dlp"));
    if let Some(path) = &folder {
        cmd.arg("--ffmpeg-location").arg(path);
    }
    let mut child = cmd
        .current_dir(dir.path())
        .args([
            "--ignore-config",
            "--no-plugin-dirs",
            "--no-playlist",
            "--playlist-items",
            "1",
            "--max-filesize",
            "64M",
            "--socket-timeout",
            "15",
            "--retries",
            "2",
            "--match-filter",
            "!is_live",
            "--extract-audio",
            "--audio-format",
            "mp3",
            "--embed-metadata",
            "--output",
            "track.%(ext)s",
            "--",
            &url,
        ])
        .spawn()
        .map_err(|_| "yt-dlp")?;
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(status)) if status.success() => break,
            Ok(Some(_)) => return Err("download"),
            Ok(None) if start.elapsed() < Duration::from_secs(300) => {
                std::thread::sleep(Duration::from_millis(200))
            }
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("download");
            }
        }
    }
    let path = dir.path().join("track.mp3");
    let size = fs::metadata(&path).map_err(|_| "download")?.len();
    if !(1..=MAX_BYTES).contains(&size) {
        return Err("download");
    }
    fs::read(path).map_err(|_| "storage")
}

#[tauri::command]
pub async fn download_track(window: tauri::Window, url: String) -> Result<Response, &'static str> {
    if window.label() != "main" {
        return Err("url");
    }
    #[cfg(windows)]
    let _guard = crate::components::LOCK.lock().await;
    tauri::async_runtime::spawn_blocking(move || fetch(url))
        .await
        .map_err(|_| "download")?
        .map(Response::new)
}

#[test]
fn accepts_only_https_without_credentials() {
    assert!(valid_url("https://example.org/my-track?id=1&x=2"));
    for url in [
        "file:///etc/hosts",
        "--exec",
        "http://example.org",
        "https://u:p@example.org",
    ] {
        assert!(!valid_url(url));
    }
}
