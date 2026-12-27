mod library;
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
        .setup(|app| {
            library::setup(app.handle()).map_err(std::io::Error::other)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            #[cfg(windows)]
            updates::update_melo,
            library::restore_sources,
            library::import_audio,
            library::forget_audio,
            library::load_preferences,
            library::save_preferences
        ])
        .run(tauri::generate_context!())
        .expect("Melo");
}
