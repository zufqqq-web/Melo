use tauri::Manager;
#[cfg(windows)]
mod discord;
#[cfg(windows)]
mod integration;
#[cfg(windows)]
mod components;
mod download;
mod library;
#[cfg(windows)]
mod output;
mod overlay;
#[cfg(windows)]
mod updates;
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(windows)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    builder
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .on_window_event(|window, event| {
            #[cfg(windows)]
            if window.label() == "main"
                && matches!(event, tauri::WindowEvent::CloseRequested { .. })
            {
                if integration::HIDE.load(std::sync::atomic::Ordering::Relaxed)
                    && window.hide().is_ok()
                {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                    }
                    return;
                }
                if let Some(overlay) = window.get_webview_window("desktop-lyrics") {
                    let _ = overlay.destroy();
                }
                discord::shutdown(&window.state::<discord::Discord>());
            }
        })
        .setup(|app| {
            #[cfg(windows)]
            {
                app.manage(discord::Discord::default());
                output::setup(app.handle());
                let _ = integration::setup(app.handle());
            }
            library::setup(app.handle()).map_err(std::io::Error::other)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            #[cfg(windows)]
            updates::update_melo,
            #[cfg(windows)]
            output::audio_output,
            #[cfg(windows)]
            integration::windows_options,
            #[cfg(windows)]
            integration::now_playing,
            #[cfg(windows)]
            integration::startup,
            #[cfg(windows)]
            discord::discord_presence,
            overlay::desktop_lyrics,
            #[cfg(windows)]
            components::component_status,
            #[cfg(windows)]
            components::install_components,
            download::download_track,
            library::restore_sources,
            library::import_audio,
            library::forget_audio,
            library::load_preferences,
            library::save_preferences
        ])
        .run(tauri::generate_context!())
        .expect("Melo");
}
