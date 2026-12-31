#[cfg(windows)]
#[path = "../src/discord.rs"]
mod discord;
#[cfg(windows)]
#[path = "../src/integration.rs"]
mod integration;
// Opt-in WebView2 integration test. Uses a separate app identifier and silent WAV.
#[path = "../src/library.rs"]
mod library;
#[cfg(windows)]
#[path = "../src/output.rs"]
mod output;
#[path = "../src/overlay.rs"]
mod overlay;
use tauri::{Manager, webview::PageLoadEvent};
use tauri_plugin_store::StoreExt;

#[tauri::command]
fn finish(app: tauri::AppHandle, result: serde_json::Value) {
    println!("MELO_SMOKE {result}");
    #[cfg(windows)]
    discord::shutdown(&app.state::<discord::Discord>());
    app.exit(if result["ok"] == true { 0 } else { 1 });
}

#[tauri::command]
fn phase(name: String) {
    println!("PHASE {name}");
}

fn main() {
    let mut context = tauri::generate_context!();
    context.config_mut().identifier = "app.melo.smoketest.exp22".into();
    context.config_mut().app.windows[0].visible = std::env::var_os("MELO_SNOW_TEST").is_some();
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            #[cfg(windows)]
            output::audio_output,
#[cfg(windows)] integration::windows_options,
#[cfg(windows)] integration::now_playing,
#[cfg(windows)] integration::startup,
            #[cfg(windows)]
            discord::discord_presence,
            overlay::desktop_lyrics,
            library::restore_sources,
            library::import_audio,
            library::forget_audio,
            library::load_preferences,
            library::save_preferences,
            phase,
            finish
        ])
        .setup(|app| {
            #[cfg(windows)]
            {
                app.manage(discord::Discord::default());
                output::setup(app.handle());
 let _=integration::setup(app.handle());
            }
            library::setup(app.handle()).map_err(std::io::Error::other)?;
            let root = app.path().app_local_data_dir()?.join("fixture");
            std::fs::create_dir_all(&root)?;
            let root = dunce::canonicalize(root)?;
            let mut wav = b"RIFF".to_vec();
            wav.extend(320036u32.to_le_bytes());
            wav.extend(b"WAVEfmt ");
            wav.extend(16u32.to_le_bytes());
            wav.extend([1, 0, 1, 0]);
            wav.extend(8000u32.to_le_bytes());
            wav.extend(16000u32.to_le_bytes());
            wav.extend([2, 0, 16, 0]);
            wav.extend(b"data");
            wav.extend(320000u32.to_le_bytes());
            wav.resize(320044, 0);
            std::fs::write(root.join("Melo - Проверка.wav"), &wav)?;
            std::fs::write(root.join("Melo - Якорь.wav"), wav)?;
            std::fs::write(
                root.join("Melo - Проверка.lrc"),
                "[00:00]First\n[00:01]Second",
            )?;
            std::fs::write(root.join("cover.png"), include_bytes!("../icons/32x32.png"))?;
            let store = app.store("library.json")?;
            if store.get("sources").is_none() {
                store.set("sources", serde_json::json!({"folders":[root],"files":[]}));
                store.save()?;
            }
            std::thread::spawn(|| {
                std::thread::sleep(std::time::Duration::from_secs(75));
                std::process::exit(2)
            });
            Ok(())
        })
        .on_page_load(|webview, payload| {
            if payload.event() == PageLoadEvent::Finished {
                if webview.label() == "desktop-lyrics" {
                    webview.eval(r#"const listener = new BroadcastChannel('melo.smoke.overlay'); const check = setInterval(() => {const value=document.querySelector('#line')?.textContent;if(value){listener.postMessage(value);clearInterval(check)}},50);"#).unwrap();
                    return;
                }
                if std::env::var_os("MELO_SMOKE_OFFLINE").is_some() {
                    webview.eval("window.meloSmokeOffline = true").unwrap();
                }
                let script = if std::env::var_os("MELO_SNOW_TEST").is_some() {
                    include_str!("snow-test.js")
                } else {
                    include_str!("webview-smoke.js")
                };
                webview.eval(script).unwrap();
            }
        })
        .run(context)
        .unwrap()
}
