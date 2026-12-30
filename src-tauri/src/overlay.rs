use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
pub async fn desktop_lyrics(window: tauri::Window, visible: bool) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Main window required".to_string());
    }
    if let Some(overlay) = window.get_webview_window("desktop-lyrics") {
        if !visible {
            overlay.destroy().map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    if visible {
        WebviewWindowBuilder::new(
            window.app_handle(),
            "desktop-lyrics",
            WebviewUrl::App("overlay.html".into()),
        )
        .title("Melo · Lyrics")
        .inner_size(800., 136.)
        .min_inner_size(340., 88.)
        .transparent(true)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .center()
        .build()
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}
