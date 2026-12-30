use std::sync::{
    Mutex,
    mpsc::{SyncSender, sync_channel},
};
use tauri::{Emitter, Manager};
use windows::{
    Win32::{
        Devices::FunctionDiscovery::PKEY_Device_FriendlyName,
        Foundation::PROPERTYKEY,
        Media::Audio::*,
        System::Com::{
            StructuredStorage::{PropVariantClear, PropVariantToStringAlloc},
            *,
        },
    },
    core::{PCWSTR, PWSTR, Result, implement},
};

#[derive(Clone, PartialEq, serde::Serialize)]
pub struct Output {
    id: String,
    name: String,
}

#[derive(Default)]
pub struct Current(Mutex<Option<Output>>);

#[tauri::command]
pub fn audio_output(state: tauri::State<'_, Current>) -> Option<Output> {
    state.0.lock().unwrap().clone()
}

// The Core Audio callback must never block or touch the UI.
#[implement(IMMNotificationClient)]
struct Changes(SyncSender<()>);
impl IMMNotificationClient_Impl for Changes_Impl {
    fn OnDefaultDeviceChanged(&self, flow: EDataFlow, role: ERole, _: &PCWSTR) -> Result<()> {
        if flow == eRender && role == eMultimedia {
            let _ = self.0.try_send(());
        }
        Ok(())
    }
    fn OnDeviceStateChanged(&self, _: &PCWSTR, _: DEVICE_STATE) -> Result<()> {
        Ok(())
    }
    fn OnDeviceAdded(&self, _: &PCWSTR) -> Result<()> {
        Ok(())
    }
    fn OnDeviceRemoved(&self, _: &PCWSTR) -> Result<()> {
        Ok(())
    }
    fn OnPropertyValueChanged(&self, _: &PCWSTR, _: &PROPERTYKEY) -> Result<()> {
        Ok(())
    }
}

// Both GetId and PropVariantToStringAlloc return caller-owned COM strings.
unsafe fn take_text(ptr: PWSTR) -> String {
    unsafe {
        let text = ptr.to_string().unwrap_or_default();
        CoTaskMemFree(Some(ptr.0.cast()));
        text
    }
}

fn current(devices: &IMMDeviceEnumerator) -> Result<Output> {
    unsafe {
        let device = devices.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
        let id = take_text(device.GetId()?);
        let props = device.OpenPropertyStore(STGM_READ)?;
        let mut value = props.GetValue(&PKEY_Device_FriendlyName)?;
        let name = PropVariantToStringAlloc(&value).map(|p| take_text(p));
        PropVariantClear(&mut value)?;
        Ok(Output { id, name: name? })
    }
}

fn watch(app: &tauri::AppHandle) -> Result<()> {
    let devices: IMMDeviceEnumerator =
        unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)? };
    let (tx, rx) = sync_channel(1);
    let callback: IMMNotificationClient = Changes(tx).into();
    unsafe {
        devices.RegisterEndpointNotificationCallback(&callback)?;
    }
    loop {
        let output = current(&devices).ok();
        let state = app.state::<Current>();
        let mut saved = state.0.lock().unwrap();
        if *saved != output {
            *saved = output.clone();
            drop(saved);
            let _ = app.emit("audio-output", output);
        }
        if rx.recv().is_err() {
            break;
        }
    }
    unsafe { devices.UnregisterEndpointNotificationCallback(&callback) }
}

pub fn setup(app: &tauri::AppHandle) {
    app.manage(Current::default());
    let handle = app.clone();
    std::thread::spawn(move || unsafe {
        if CoInitializeEx(None, COINIT_MULTITHREADED).is_ok() {
            let _ = watch(&handle);
            CoUninitialize();
        }
    });
}
