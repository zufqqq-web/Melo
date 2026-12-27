use serde::Deserialize;
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{fs::File, io::Read, time::Duration};
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::{Update, UpdaterExt};

const INVALID: &str = "Повреждённый или несовместимый пакет Melo";
const MAX_SIZE: u64 = 256 * 1024 * 1024;

#[derive(Deserialize)]
struct Header {
    version: String,
    pubkey: String,
    signature: String,
}

fn parse_package(bytes: &[u8]) -> Result<(Header, &[u8]), &'static str> {
    let data = bytes.strip_prefix(b"MELO-WINDOWS-X64-1\n").ok_or(INVALID)?;
    let end = data
        .iter()
        .take(8192)
        .position(|&b| b == b'\n')
        .ok_or(INVALID)?;
    let header: Header = serde_json::from_slice(&data[..end]).map_err(|_| INVALID)?;
    let exe = &data[end + 1..];
    if header.pubkey.trim().is_empty() || header.signature.is_empty() || !exe.starts_with(b"MZ") {
        return Err(INVALID);
    }
    Ok((header, exe))
}

fn confirm(app: &AppHandle, update: &Update, source: &str, lang: &str) -> bool {
    let (title, warning) = match lang {
        "en" => (
            "Melo update",
            "Save your changes. The player will close for installation. Continue?",
        ),
        "uz" => (
            "Melo yangilanishi",
            "O‘zgarishlarni saqlang. O‘rnatish uchun pleyer yopiladi. Davom etasizmi?",
        ),
        "kk" => (
            "Melo жаңартуы",
            "Өзгерістерді сақтаңыз. Орнату үшін ойнатқыш жабылады. Жалғастырасыз ба?",
        ),
        _ => (
            "Обновление Melo",
            "Сохраните изменения. Плеер закроется для установки. Продолжить?",
        ),
    };
    app.dialog()
        .message(format!(
            "{source}\n\nMelo {} → {}\n{warning}",
            update.current_version, update.version
        ))
        .title(title)
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::YesNo)
        .blocking_show()
}

fn install_file(app: &AppHandle, trusted: &str, lang: &str) -> Result<(), &'static str> {
    let Some(path) = app
        .dialog()
        .file()
        .add_filter("Melo", &["melo-update"])
        .blocking_pick_file()
    else {
        return Ok(());
    };
    let mut bytes = Vec::new();
    File::open(path.into_path().map_err(|_| INVALID)?)
        .and_then(|f| f.take(MAX_SIZE + 1).read_to_end(&mut bytes))
        .map_err(|_| "Не удалось прочитать файл")?;
    if bytes.len() as u64 > MAX_SIZE {
        return Err("Размер пакета превышает 256 МБ");
    }
    let (header, exe) = parse_package(&bytes)?;
    let update = verify_package(app, &header, exe)?;
    let source = localized_publisher(&header, trusted, lang);
    if confirm(app, &update, &source, lang) {
        update
            .install(exe)
            .map_err(|_| "Не удалось запустить установщик")?;
    }
    Ok(())
}

// Only called after verification of the installer and signed version.
#[cfg(test)]
fn publisher_message(header: &Header, trusted: &str) -> String {
    localized_publisher(header, trusted, "ru")
}
fn localized_publisher(header: &Header, trusted: &str, lang: &str) -> String {
    let key = header.pubkey.trim();
    if !trusted.trim().is_empty() && key == trusted.trim() {
        match lang {
            "en" => "Official Melo update. Publisher signature verified.",
            "uz" => "Rasmiy Melo yangilanishi. Nashriyotchi imzosi tekshirildi.",
            "kk" => "Ресми Melo жаңартуы. Жариялаушының қолтаңбасы тексерілді.",
            _ => "Официальное обновление Melo. Подпись издателя проверена.",
        }
        .to_owned()
    } else {
        let fingerprint: String = Sha256::digest(key.as_bytes())
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect();
        let caution = match lang {
            "en" => {
                "Third-party build. Melo has not verified the publisher.\nThe installer can run arbitrary code. Only install after independently confirming the key’s SHA-256 fingerprint with the trusted author."
            }
            "uz" => {
                "Uchinchi tomon versiyasi. Melo nashriyotchini tekshirmagan.\nO‘rnatuvchi istalgan kodni ishga tushirishi mumkin. Kalitning SHA-256 izini ishonchli muallif bilan mustaqil kanal orqali tekshirgandan keyingina o‘rnating."
            }
            "kk" => {
                "Үшінші тарап нұсқасы. Melo жариялаушыны тексермеген.\nОрнатушы кез келген кодты іске қоса алады. Кілттің SHA-256 таңбасын сенімді автормен тәуелсіз арна арқылы салыстырған соң ғана орнатыңыз."
            }
            _ => {
                "Сторонняя сборка. Издатель не проверен Melo.\nУстановщик может выполнять произвольный код. Устанавливайте только после сверки SHA-256 ключа с доверенным автором по независимому каналу."
            }
        };
        format!("{caution}\n\n{fingerprint}")
    }
}

#[tauri::command]
pub async fn update_melo(
    app: AppHandle,
    file: bool,
    automatic: bool,
    language: Option<String>,
) -> Result<Option<String>, &'static str> {
    let lang = language.as_deref().unwrap_or("ru");
    let config = &app.config().plugins.0["updater"];
    let key = config["pubkey"].as_str().unwrap_or_default().trim();
    if file {
        install_file(&app, key, lang)?;
        return Ok(None);
    }
    if key.is_empty() || config["endpoints"].as_array().is_none_or(Vec::is_empty) {
        return Ok(None);
    }
    let error = "Не удалось проверить обновления Melo";
    let updater = app
        .updater_builder()
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|_| error)?;
    let Some(mut update) = updater.check().await.map_err(|_| error)? else {
        return Ok(Some(if automatic {
            String::new()
        } else {
            "Установлена последняя версия Melo".into()
        }));
    };
    if automatic {
        return Ok(Some(format!("version:{}", update.version)));
    }
    let prompt = match lang {
        "en" => "Download and install the Melo update?",
        "uz" => "Melo yangilanishi yuklab olinsin va o‘rnatilsinmi?",
        "kk" => "Melo жаңартуы жүктеліп, орнатылсын ба?",
        _ => "Скачать и установить обновление Melo?",
    };
    if confirm(&app, &update, prompt, lang) {
        update.timeout = Some(Duration::from_secs(300));
        update
            .download_and_install(|_, _| {}, || {})
            .await
            .map_err(|_| "Ошибка загрузки, проверки подписи или установки")?;
    }
    Ok(None)
}

fn verify_package<R: tauri::Runtime>(
    app: &AppHandle<R>,
    header: &Header,
    exe: &[u8],
) -> Result<Update, &'static str> {
    let key = header.pubkey.trim();
    // restore_update needs a URL but never fetches it. Only use the selected bytes.
    let local = "https://offline.invalid/melo.exe";
    let update = app
        .updater_builder()
        .endpoints(vec![local.parse().unwrap()])
        .map_err(|_| INVALID)?
        .pubkey(key)
        .build()
        .map_err(|_| INVALID)?
        .restore_update(json!({
            "version": header.version, "signature": header.signature, "url": local
        }))
        .map_err(|_| INVALID)?
        .ok_or("Нужна более новая версия Melo")?;
    update
        .verify(exe)
        .map_err(|_| "Неверная подпись или версия пакета")?;
    Ok(update)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::test::{mock_builder, mock_context, noop_assets};

    #[test]
    fn reject_invalid_packages() {
        for data in [
            b"MZ".as_slice(),
            b"MELO-WINDOWS-X64-1\n{}",
            b"MELO-WINDOWS-X64-1\n{}\nMZ",
        ] {
            assert!(parse_package(data).is_err());
        }
    }

    #[test]
    #[ignore = "requires MELO_UPDATE_FILE and MELO_PREVIOUS_VERSION"]
    fn verify_release_package() {
        let bytes = std::fs::read(std::env::var("MELO_UPDATE_FILE").unwrap()).unwrap();
        assert!(bytes.len() as u64 <= MAX_SIZE);
        let (header, exe) = parse_package(&bytes).unwrap();
        assert_eq!(header.version, env!("CARGO_PKG_VERSION"));
        let mut context = mock_context(noop_assets());
        context.package_info_mut().version = std::env::var("MELO_PREVIOUS_VERSION")
            .unwrap()
            .parse()
            .unwrap();
        context.config_mut().plugins.0.insert(
            "updater".into(),
            json!({"pubkey":"", "requireSignedVersion":true}),
        );
        let app = mock_builder()
            .plugin(tauri_plugin_updater::Builder::new().build())
            .build(context)
            .unwrap();
        let update = verify_package(app.handle(), &header, exe).unwrap();
        if std::env::var_os("MELO_EXPECT_OFFICIAL").is_some() {
            let config: serde_json::Value =
                serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
            let trusted = config["plugins"]["updater"]["pubkey"].as_str().unwrap();
            assert_eq!(config["plugins"]["updater"]["requireSignedVersion"], true);
            assert!(publisher_message(&header, trusted).starts_with("Официальное"));
            assert!(publisher_message(&header, "").starts_with("Сторонняя"));
            println!("Official with configured key, third-party on unconfigured clients");
            if let Some(path) = std::env::var_os("MELO_UPDATE_MANIFEST") {
                let manifest = serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
                let endpoint = config["plugins"]["updater"]["endpoints"][0]
                    .as_str()
                    .unwrap();
                let remote = app
                    .updater_builder()
                    .endpoints(vec![endpoint.parse().unwrap()])
                    .unwrap()
                    .pubkey(trusted)
                    .build()
                    .unwrap()
                    .restore_update(manifest)
                    .unwrap()
                    .unwrap();
                assert_eq!(remote.version, header.version);
                let base = endpoint
                    .strip_suffix("/latest/download/latest.json")
                    .unwrap();
                let version = &header.version;
                assert_eq!(
                    remote.download_url.as_str(),
                    format!("{base}/download/v{version}/Melo_{version}_x64-setup.exe")
                );
                remote.verify(exe).unwrap();
                println!("Verified GitHub manifest and installer with embedded public key");
            }
        }
        println!("Verified {} -> {}", update.current_version, update.version);
    }

    #[test]
    fn verify_offline_signature_and_version() {
        let mut context = mock_context(noop_assets());
        context
            .config_mut()
            .plugins
            .0
            .insert("updater".into(), json!({"pubkey":""}));
        let app = mock_builder()
            .plugin(tauri_plugin_updater::Builder::new().build())
            .build(context)
            .unwrap();
        // The fixture is a Tauri CLI signature of the inert string MZ-test-only.
        let mut metadata: serde_json::Value =
            serde_json::from_str(include_str!("update-test.json")).unwrap();
        let data = format!("MELO-WINDOWS-X64-1\n{metadata}\nMZ-test-only");
        let (mut header, exe) = parse_package(data.as_bytes()).unwrap();
        let update = verify_package(app.handle(), &header, exe).unwrap();
        assert_eq!(update.version, "9.0.0");
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let trusted = config["plugins"]["updater"]["pubkey"].as_str().unwrap();
        assert!(publisher_message(&header, trusted).starts_with("Сторонняя"));
        assert!(publisher_message(&header, "").starts_with("Сторонняя"));
        assert!(publisher_message(&header, &header.pubkey).starts_with("Официальное"));
        let forged = Header {
            pubkey: trusted.to_owned(),
            ..serde_json::from_value(metadata.clone()).unwrap()
        };
        assert!(verify_package(app.handle(), &forged, exe).is_err());
        assert!(verify_package(app.handle(), &header, b"MZ-tampered").is_err());
        header.version = "10.0.0".into();
        assert!(verify_package(app.handle(), &header, exe).is_err());
        header.version = "0.0.0".into();
        assert_eq!(
            verify_package(app.handle(), &header, exe).err(),
            Some("Нужна более новая версия Melo")
        );
        metadata["pubkey"] = json!("wrong");
        let header = serde_json::from_value(metadata).unwrap();
        assert!(verify_package(app.handle(), &header, exe).is_err());
    }
}
