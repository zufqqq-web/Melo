//! Local desktop IPC only. No account credentials or audio files cross this boundary.
use serde::Deserialize;
use serde_json::{Value, json};
use std::{
    io::{self, ErrorKind},
    time::Duration,
};
use tokio::{
    io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt},
    net::windows::named_pipe::{ClientOptions, NamedPipeClient},
    sync::Mutex,
    time::timeout,
};

#[derive(Default)]
pub struct Discord(Mutex<Option<(String, NamedPipeClient)>>);

#[derive(Deserialize)]
pub struct Presence {
    client: String,
    title: String,
    artist: String,
    start: Option<i64>,
    end: Option<i64>,
    image: Option<String>,
}

fn activity(p: &Presence) -> Value {
    let mut value = json!({"type":2,"details":p.title.chars().take(128).collect::<String>(),"state":p.artist.chars().take(128).collect::<String>()});
    if let (Some(start), Some(end)) = (p.start, p.end) {
        if end > start {
            value["timestamps"] = json!({"start":start,"end":end});
        }
    }
    if let Some(url) = p
        .image
        .as_ref()
        .filter(|s| s.starts_with("https://") && s.len() <= 256)
    {
        value["assets"] = json!({"large_image":url});
    }
    value
}

async fn frame(pipe: &mut (impl AsyncWrite + Unpin), op: u32, data: &[u8]) -> io::Result<()> {
    let mut buf = Vec::with_capacity(8 + data.len());
    buf.extend(op.to_le_bytes());
    buf.extend((data.len() as u32).to_le_bytes());
    buf.extend(data);
    pipe.write_all(&buf).await
}

async fn exchange(
    pipe: &mut (impl AsyncRead + AsyncWrite + Unpin),
    op: u32,
    data: Value,
) -> io::Result<()> {
    frame(pipe, op, data.to_string().as_bytes()).await?;
    loop {
        let kind = pipe.read_u32_le().await?;
        let size = pipe.read_u32_le().await?;
        if size > 65536 {
            return Err(ErrorKind::InvalidData.into());
        }
        let mut bytes = vec![0; size as usize];
        pipe.read_exact(&mut bytes).await?;
        if kind == 3 {
            frame(pipe, 4, &bytes).await?;
            continue;
        }
        if kind != 1 {
            return Err(ErrorKind::ConnectionAborted.into());
        }
        let response: Value = serde_json::from_slice(&bytes)?;
        if response["evt"] == "ERROR" {
            return Err(ErrorKind::InvalidData.into());
        }
        if (op == 0 && response["evt"] == "READY")
            || (op == 1 && response["nonce"] == data["nonce"])
        {
            return Ok(());
        }
    }
}

fn command(value: Value) -> Value {
    static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
    json!({"cmd":"SET_ACTIVITY","nonce":NEXT.fetch_add(1,std::sync::atomic::Ordering::Relaxed).to_string(),
        "args":{"pid":std::process::id(),"activity":value}})
}

fn pipe_path(n: usize) -> String {
    #[cfg(test)]
    return format!(r"\\.\pipe\melo-test-{}-{n}", std::process::id());
    #[cfg(not(test))]
    format!(r"\\?\pipe\discord-ipc-{n}")
}
async fn update(state: &Discord, request: Option<Presence>) -> bool {
    let mut slot = state.0.lock().await;
    let mut old = slot.take();
    if old.as_ref().map(|v| &v.0) != request.as_ref().map(|v| &v.client) {
        if let Some((_, mut pipe)) = old.take() {
            let _ = timeout(
                Duration::from_millis(400),
                exchange(&mut pipe, 1, command(Value::Null)),
            )
            .await;
        }
    }
    let Some(p) = request else { return true };
    if p.client.parse::<u64>().is_err() || !(17..=20).contains(&p.client.len()) {
        return false;
    }
    let result = timeout(Duration::from_secs(3), async {
        let mut pipe = if let Some((_, pipe)) = old {
            pipe
        } else {
            let mut pipe = (0..10)
                .find_map(|n| ClientOptions::new().open(pipe_path(n)).ok())
                .ok_or(ErrorKind::NotConnected)?;
            exchange(&mut pipe, 0, json!({"v":1,"client_id":p.client})).await?;
            pipe
        };
        exchange(&mut pipe, 1, command(activity(&p))).await?;
        Ok::<_, io::Error>(pipe)
    })
    .await;
    if let Ok(Ok(pipe)) = result {
        *slot = Some((p.client, pipe));
        true
    } else {
        false
    }
}

#[tauri::command]
pub async fn discord_presence(
    state: tauri::State<'_, Discord>,
    request: Option<Presence>,
) -> Result<bool, String> {
    Ok(update(&state, request).await)
}

pub fn shutdown(state: &Discord) {
    tauri::async_runtime::block_on(async {
        let _ = timeout(Duration::from_millis(550), update(state, None)).await;
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn windows_pipe_handshake_seek_and_clear() {
        use tokio::net::windows::named_pipe::ServerOptions;
        let state = Discord::default();
        let mut request = Presence {
            client: "1587766228909559860".into(),
            title: "Test".into(),
            artist: "Melo".into(),
            image: None,
            start: Some(100),
            end: Some(200),
        };
        assert!(
            !update(
                &state,
                Some(Presence {
                    client: request.client.clone(),
                    title: "Silent".into(),
                    artist: "Melo".into(),
                    start: None,
                    end: None,
                    image: None
                })
            )
            .await
        );
        let mut pipe = ServerOptions::new()
            .first_pipe_instance(true)
            .create(pipe_path(0))
            .unwrap();
        let server = tokio::spawn(async move {
            pipe.connect().await.unwrap();
            for n in 0..4 {
                assert_eq!(
                    pipe.read_u32_le().await.unwrap(),
                    if n == 0 { 0 } else { 1 }
                );
                let mut bytes = vec![0; pipe.read_u32_le().await.unwrap() as usize];
                pipe.read_exact(&mut bytes).await.unwrap();
                let payload: Value = serde_json::from_slice(&bytes).unwrap();
                let response = if n == 0 {
                    assert_eq!(payload, json!({"client_id":"1587766228909559860","v":1}));
                    json!({"evt":"READY"})
                } else {
                    let a = &payload["args"]["activity"];
                    if n == 3 {
                        assert!(a.is_null())
                    } else {
                        assert_eq!(a["type"], 2);
                        assert_eq!(a["timestamps"]["start"], if n == 1 { 100 } else { 80 });
                    }
                    json!({"nonce":payload["nonce"]})
                };
                frame(&mut pipe, 1, response.to_string().as_bytes())
                    .await
                    .unwrap();
            }
        });
        assert!(
            update(
                &state,
                Some(Presence {
                    client: request.client.clone(),
                    title: "Test".into(),
                    artist: "Melo".into(),
                    start: Some(100),
                    end: Some(200),
                    image: None
                })
            )
            .await
        );
        request.start = Some(80);
        assert!(update(&state, Some(request)).await);
        assert!(update(&state, None).await);
        server.await.unwrap();
    }

    #[tokio::test]
    async fn ipc_frames_ping_and_clear() {
        let (mut client, mut server) = tokio::io::duplex(4096);
        let clear = command(Value::Null);
        let nonce = clear["nonce"].clone();
        let mock = tokio::spawn(async move {
            assert_eq!(server.read_u32_le().await.unwrap(), 1);
            let mut data = vec![0; server.read_u32_le().await.unwrap() as usize];
            server.read_exact(&mut data).await.unwrap();
            let message: Value = serde_json::from_slice(&data).unwrap();
            assert_eq!(message["cmd"], "SET_ACTIVITY");
            assert!(message["args"]["activity"].is_null());
            frame(&mut server, 3, b"ok").await.unwrap();
            assert_eq!(server.read_u32_le().await.unwrap(), 4);
            assert_eq!(server.read_u32_le().await.unwrap(), 2);
            let mut pong = [0; 2];
            server.read_exact(&mut pong).await.unwrap();
            assert_eq!(&pong, b"ok");
            frame(
                &mut server,
                1,
                json!({"nonce":nonce}).to_string().as_bytes(),
            )
            .await
            .unwrap();
        });
        exchange(&mut client, 1, clear).await.unwrap();
        mock.await.unwrap();
    }
    #[test]
    fn local_art_is_never_sent() {
        let mut p = Presence {
            client: String::new(),
            title: "Title".into(),
            artist: "Artist".into(),
            image: Some("file:///art".into()),
            start: Some(20),
            end: Some(80),
        };
        assert_eq!(
            activity(&p),
            json!({"type":2,"details":"Title","state":"Artist","timestamps":{"start":20,"end":80}})
        );
        p.start = None;
        p.image = Some("https://example.org/art.png".into());
        assert!(activity(&p)["timestamps"].is_null());
        assert_eq!(
            activity(&p)["assets"]["large_image"],
            "https://example.org/art.png"
        );
    }
}
