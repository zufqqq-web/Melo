use std::sync::{
    OnceLock,
    atomic::{AtomicBool, AtomicU32, Ordering},
};
use tauri::{AppHandle, Emitter, Manager, menu::MenuBuilder, tray::TrayIconBuilder};
use windows::{
    Foundation::TypedEventHandler,
    Media::*,
    Win32::{
        Foundation::*,
        System::{Com::*, WinRT::ISystemMediaTransportControlsInterop},
        UI::{Input::KeyboardAndMouse::*, Shell::*, WindowsAndMessaging::*},
    },
    core::*,
};

static APP: OnceLock<AppHandle> = OnceLock::new();
static CREATED: AtomicU32 = AtomicU32::new(0);
pub static HIDE: AtomicBool = AtomicBool::new(false);
static KEYS: AtomicBool = AtomicBool::new(false);
static SESSION: OnceLock<SystemMediaTransportControls> = OnceLock::new();
const ACTIONS: [&str; 3] = ["previous", "toggle", "next"];
fn action(name: &str) {
    if let Some(app) = APP.get() {
        let _ = app.emit_to("main", "transport", name);
    }
}
fn media(hwnd: HWND) -> Result<SystemMediaTransportControls> {
    let interop = factory::<SystemMediaTransportControls, ISystemMediaTransportControlsInterop>()?;
    let session: SystemMediaTransportControls = unsafe { interop.GetForWindow(hwnd)? };
    session.SetIsPlayEnabled(true)?;
    session.SetIsPauseEnabled(true)?;
    session.SetIsNextEnabled(true)?;
    session.SetIsPreviousEnabled(true)?;
    session.ButtonPressed(&TypedEventHandler::<
        SystemMediaTransportControls,
        SystemMediaTransportControlsButtonPressedEventArgs,
    >::new(|_, args| {
        if let Some(a) = args.as_ref() {
            use SystemMediaTransportControlsButton as B;
            match a.Button()? {
                B::Play => action("play"),
                B::Pause => action("pause"),
                B::Next => action("next"),
                B::Previous => action("previous"),
                _ => {}
            }
        }
        Ok(())
    }))?;
    Ok(session)
}
#[tauri::command]
pub fn now_playing(
    title: String,
    artist: String,
    playing: bool,
) -> std::result::Result<(), String> {
    let Some(s) = SESSION.get() else {
        return Err("SMTC".into());
    };
    (|| -> Result<()> {
        s.SetIsEnabled(!title.is_empty())?;
        let panel = s.DisplayUpdater()?;
        panel.ClearAll()?;
        if !title.is_empty() {
            panel.SetType(MediaPlaybackType::Music)?;
            let info = panel.MusicProperties()?;
            info.SetTitle(&HSTRING::from(title))?;
            info.SetArtist(&HSTRING::from(artist))?;
        }
        panel.Update()?;
        s.SetPlaybackStatus(if playing {
            MediaPlaybackStatus::Playing
        } else {
            MediaPlaybackStatus::Paused
        })
    })()
    .map_err(|e| e.to_string())
}

fn toolbar(hwnd: HWND) -> Result<()> {
    unsafe {
        let bar: ITaskbarList3 = CoCreateInstance(&TaskbarList, None, CLSCTX_INPROC_SERVER)?;
        bar.HrInit()?;
        let mut buttons = Vec::new();
        for i in 0..3 {
            let mut mask = [255u8; 32];
            let mut pixels = [0u8; 1024];
            for y in 2i32..14 {
                for x in 1i32..15 {
                    let u = if i == 0 { 15 - x } else { x };
                    let triangle = u >= 3 && u + (2 * y - 15).abs() <= 13;
                    let on = if i == 1 {
                        (2..=4).contains(&x)
                            || (7..=13).contains(&x) && x + (2 * y - 15).abs() / 2 <= 13
                    } else {
                        triangle || u >= 13
                    };
                    if on {
                        let p = (y * 16 + x) as usize;
                        mask[p / 8] &= !(128 >> (p % 8));
                        pixels[p * 4..p * 4 + 4].fill(255);
                    }
                }
            }
            let mut tip = [0; 260];
            for (slot, c) in tip
                .iter_mut()
                .zip(["Назад", "Пуск / пауза", "Далее"][i].encode_utf16())
            {
                *slot = c;
            }
            buttons.push(THUMBBUTTON {
                dwMask: THB_ICON | THB_TOOLTIP,
                iId: 500 + i as u32,
                szTip: tip,
                hIcon: CreateIcon(None, 16, 16, 1, 32, mask.as_ptr(), pixels.as_ptr())?,
                ..Default::default()
            });
        }
        let result = bar.ThumbBarAddButtons(hwnd, &buttons);
        for b in buttons {
            let _ = DestroyIcon(b.hIcon);
        }
        result
    }
}
unsafe extern "system" fn handle(
    h: HWND,
    msg: u32,
    w: WPARAM,
    l: LPARAM,
    _: usize,
    _: usize,
) -> LRESULT {
    if msg != 0 && msg == CREATED.load(Ordering::Relaxed) {
        let _ = toolbar(h);
    }
    if msg == WM_HOTKEY || (msg == WM_COMMAND && (w.0 >> 16) == THBN_CLICKED as usize) {
        if let Some(name) = ACTIONS.get((w.0 & 65535).wrapping_sub(500)) {
            action(name);
            return LRESULT(0);
        }
    }
    unsafe { DefSubclassProc(h, msg, w, l) }
}
#[tauri::command]
pub fn windows_options(
    window: tauri::Window,
    tray: bool,
    keys: bool,
) -> std::result::Result<(), String> {
    let h = HWND(window.hwnd().map_err(|e| e.to_string())?.0);
    if let Some(icon) = window.app_handle().tray_by_id("melo") {
        icon.set_visible(tray).map_err(|e| e.to_string())?;
        HIDE.store(tray, Ordering::Relaxed);
    } else if tray {
        return Err("tray".into());
    }
    if keys != KEYS.load(Ordering::Relaxed) {
        for (i, key) in [VK_LEFT, VK_SPACE, VK_RIGHT].iter().enumerate() {
            let id = 500 + i as i32;
            unsafe {
                if keys {
                    if let Err(e) = RegisterHotKey(
                        Some(h),
                        id,
                        MOD_CONTROL | MOD_ALT | MOD_NOREPEAT,
                        key.0 as u32,
                    ) {
                        for j in 500..id {
                            let _ = UnregisterHotKey(Some(h), j);
                        }
                        return Err(e.to_string());
                    }
                } else {
                    let _ = UnregisterHotKey(Some(h), id);
                }
            }
        }
        KEYS.store(keys, Ordering::Relaxed);
    }
    Ok(())
}
#[tauri::command]
pub fn startup(enabled: Option<bool>) -> std::result::Result<bool, String> {
    use std::os::windows::process::CommandExt;
    let system = std::env::var_os("SystemRoot").ok_or("SystemRoot")?;
    let mut cmd = std::process::Command::new(
        std::path::PathBuf::from(system)
            .join("System32")
            .join("reg.exe"),
    );
    cmd.creation_flags(0x08000000).args([
        match enabled {
            None => "query",
            Some(true) => "add",
            Some(false) => "delete",
        },
        r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
        "/v",
        "Melo",
    ]);
    if enabled == Some(true) {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        cmd.args([
            "/t",
            "REG_SZ",
            "/d",
            &format!("\"{}\"", dunce::simplified(&exe).display()),
        ]);
    }
    if enabled.is_some() {
        cmd.arg("/f");
    }
    let ok = cmd.output().map_err(|e| e.to_string())?.status.success();
    if !ok && enabled.is_some() {
        return Err("startup".into());
    }
    Ok(enabled.unwrap_or(ok))
}
pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    let _ = APP.set(app.clone());
    let Some(w) = app.get_webview_window("main") else {
        return Ok(());
    };
    let h = HWND(w.hwnd()?.0);
    unsafe {
        CREATED.store(
            RegisterWindowMessageW(w!("TaskbarButtonCreated")),
            Ordering::Relaxed,
        );
        let _ = SetWindowSubclass(h, Some(handle), 22, 0);
    }
    let _ = toolbar(h);
    if let Ok(session) = media(h) {
        let _ = SESSION.set(session);
    }
    let menu = MenuBuilder::new(app)
        .text("open", "Melo")
        .separator()
        .text("previous", "Назад")
        .text("toggle", "Пуск / пауза")
        .text("next", "Далее")
        .separator()
        .text("quit", "Выход")
        .build()?;
    if let Some(icon) = app.default_window_icon() {
        let tray = TrayIconBuilder::with_id("melo")
            .icon(icon.clone())
            .tooltip("Melo")
            .menu(&menu)
            .on_menu_event(|app, event| match event.id().as_ref() {
                "open" => {
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.show();
                        let _ = w.unminimize();
                        let _ = w.set_focus();
                    }
                }
                "quit" => {
                    HIDE.store(false, Ordering::Relaxed);
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.close();
                    }
                }
                name => action(name),
            })
            .build(app)?;
        tray.set_visible(false)?;
    }
    Ok(())
}
