use lofty::{prelude::*, probe::Probe};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeSet, HashMap},
    fs,
    hash::{DefaultHasher, Hash, Hasher},
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager, ipc::Channel};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_store::StoreExt;
use walkdir::WalkDir;

const AUDIO: &[&str] = &[
    "mp3", "flac", "wav", "wave", "ogg", "oga", "opus", "m4a", "aac", "mp4", "aif", "aiff", "webm",
    "weba",
];
const IMAGES: &[&str] = &["jpg", "jpeg", "png", "webp", "avif", "gif", "bmp"];
const STORE: &str = "library.json";
type Result<T> = std::result::Result<T, String>;
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[derive(Default, Serialize, Deserialize)]
struct Grants {
    folders: BTreeSet<PathBuf>,
    files: BTreeSet<PathBuf>,
}
fn grants(app: &AppHandle) -> Result<Grants> {
    let store = app.store(STORE).map_err(err)?;
    match store.get("sources") {
        Some(v) => serde_json::from_value(v).map_err(err),
        None => Ok(Grants::default()),
    }
}
fn persist(app: &AppHandle, g: &Grants) -> Result<()> {
    let store = app.store(STORE).map_err(err)?;
    store.set("sources", serde_json::to_value(g).map_err(err)?);
    store.save().map_err(err)
}
fn extension(p: &Path) -> String {
    p.extension()
        .unwrap_or_default()
        .to_string_lossy()
        .to_ascii_lowercase()
}
fn exact(p: &Path) -> bool {
    dunce::canonicalize(p).is_ok_and(|actual| actual == p)
}
fn artwork_dir(app: &AppHandle) -> Result<PathBuf> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(err)?
        .join("artwork");
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

// Paths originate exclusively from native picks and their remembered, canonical roots.
#[tauri::command]
pub async fn restore_sources(app: AppHandle) -> Result<Vec<PathBuf>> {
    tauri::async_runtime::spawn_blocking(move || {
        let grants = grants(&app)?;
        let scope = app.asset_protocol_scope();
        for path in &grants.files {
            if AUDIO.contains(&extension(path).as_str()) && exact(path) {
                scope.allow_file(path).map_err(err)?;
            }
        }
        Ok(grants.folders.into_iter().collect())
    })
    .await
    .map_err(err)?
}

#[tauri::command]
pub fn forget_audio(app: AppHandle, path: PathBuf) -> Result<()> {
    let mut g = grants(&app)?;
    if g.files.remove(&path) {
        persist(&app, &g)?
    }
    Ok(())
}

#[derive(Serialize, Debug)]
struct DiskFile {
    path: PathBuf,
    name: String,
    size: u64,
    #[serde(rename = "type")]
    mime: String,
}
#[derive(Serialize, Debug, Default)]
#[serde(rename_all = "camelCase")]
struct ReplayGain {
    track_gain: Option<f64>,
    track_peak: Option<f64>,
    album_gain: Option<f64>,
    album_peak: Option<f64>,
}

impl ReplayGain {
    fn read(tag: &lofty::tag::Tag) -> Self {
        let number = |key| {
            let text = tag.get_string(&key)?.trim().to_ascii_lowercase();
            text.trim_end_matches("db")
                .trim()
                .parse::<f64>()
                .ok()
                .filter(|v| v.is_finite())
        };
        Self {
            track_gain: number(ItemKey::ReplayGainTrackGain),
            track_peak: number(ItemKey::ReplayGainTrackPeak),
            album_gain: number(ItemKey::ReplayGainAlbumGain),
            album_peak: number(ItemKey::ReplayGainAlbumPeak),
        }
    }
}

#[derive(Serialize, Debug, Default)]
#[serde(rename_all = "camelCase")]
struct Quality {
    codec: Option<&'static str>,
    bitrate: Option<u32>,
    sample_rate: Option<u32>,
    bits: Option<u8>,
    channels: Option<u8>,
}

#[derive(Serialize, Debug)]
pub struct Track {
    file: DiskFile,
    title: String,
    artist: String,
    album: String,
    duration: f64,
    #[serde(rename = "replayGain")]
    replay_gain: ReplayGain,
    quality: Quality,
    cover: Option<DiskFile>,
    lrc: Option<String>,
}
fn audio_metadata(path: &Path) -> Option<(lofty::file::TaggedFile, Option<&'static str>)> {
    use lofty::{
        iff::wav::{WavFile, WavFormat},
        mp4::{Mp4Codec, Mp4File},
    };
    let input = || fs::File::open(path).map(std::io::BufReader::new).ok();
    match extension(path).as_str() {
        "wav" | "wave" => {
            let wav = WavFile::read_from(&mut input()?, Default::default()).ok()?;
            let codec = match wav.properties().format() {
                WavFormat::PCM => Some("PCM"),
                WavFormat::IEEE_FLOAT => Some("PCM Float"),
                _ => None,
            };
            Some((wav.into(), codec))
        }
        "m4a" | "mp4" => {
            let mp4 = Mp4File::read_from(&mut input()?, Default::default()).ok()?;
            let codec = match mp4.properties().codec() {
                Mp4Codec::ALAC => Some("ALAC"),
                Mp4Codec::AAC => Some("AAC"),
                Mp4Codec::MP3 => Some("MP3"),
                Mp4Codec::FLAC => Some("FLAC"),
                _ => None,
            };
            Some((mp4.into(), codec))
        }
        _ => Some((Probe::open(path).ok()?.read().ok()?, None)),
    }
}
fn disk_file(path: &Path, size: u64, mime: &str) -> DiskFile {
    DiskFile {
        path: path.into(),
        name: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        size,
        mime: mime.into(),
    }
}

fn cache_picture(dir: &Path, data: &[u8], mime: &str) -> Option<DiskFile> {
    let ext = match mime {
        "image/jpeg" | "image/jpg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp",
        "image/bmp" => "bmp",
        "image/gif" => "gif",
        "image/avif" => "avif",
        _ => return None,
    };
    if data.is_empty() || data.len() > 32 * 1024 * 1024 {
        return None;
    }
    let mut hash = DefaultHasher::new();
    data.hash(&mut hash);
    let path = dir.join(format!("{:016x}.{ext}", hash.finish()));
    if !path.exists() {
        fs::write(&path, data).ok()?
    }
    Some(disk_file(&path, data.len() as u64, mime))
}

#[derive(Default)]
struct Index {
    audio: BTreeSet<PathBuf>,
    nearby: HashMap<PathBuf, PathBuf>,
    images: HashMap<String, Option<PathBuf>>,
    skipped: usize,
}
impl Index {
    fn add(&mut self, p: PathBuf) {
        let ext = extension(&p);
        if AUDIO.contains(&ext.as_str()) {
            self.audio.insert(p);
        } else if ext == "lrc" || IMAGES.contains(&ext.as_str()) {
            if ext != "lrc" {
                let name = p
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_lowercase();
                self.images
                    .entry(name)
                    .and_modify(|v| *v = None)
                    .or_insert(Some(p.clone()));
            }
            self.nearby.insert(p.with_extension(ext), p);
        }
    }
    fn folder(&mut self, root: &Path) {
        if !exact(root) {
            self.skipped += 1;
            return;
        }
        for entry in WalkDir::new(root)
            .follow_links(false)
            .follow_root_links(false)
        {
            match entry {
                Ok(e) if e.file_type().is_file() => {
                    let ext = extension(e.path());
                    if (AUDIO.contains(&ext.as_str())
                        || IMAGES.contains(&ext.as_str())
                        || ext == "lrc")
                        && let Ok(p) = dunce::canonicalize(e.path())
                        && p.starts_with(root)
                    {
                        self.add(p);
                    }
                }
                Err(_) => self.skipped += 1,
                _ => (),
            }
        }
    }
    fn artwork(&self, path: &Path, dir: &Path) -> Option<DiskFile> {
        let mut source = None;
        for base in [
            path.to_owned(),
            path.with_file_name("cover"),
            path.with_file_name("folder"),
        ] {
            source = IMAGES
                .iter()
                .find_map(|ext| self.nearby.get(&base.with_extension(ext)));
            if source.is_some() {
                break;
            }
        }
        let name = path.file_stem()?.to_string_lossy().to_lowercase();
        let p = source.or_else(|| self.images.get(&name)?.as_ref())?;
        if !exact(p) || fs::metadata(p).ok()?.len() > 32 * 1024 * 1024 {
            return None;
        }
        let ext = extension(p);
        let mime = if ext == "jpg" {
            "image/jpeg".into()
        } else {
            format!("image/{ext}")
        };
        cache_picture(dir, &fs::read(p).ok()?, &mime)
    }
    fn metadata(&self, path: &Path, dir: &Path) -> Option<Track> {
        let size = fs::metadata(path).ok()?.len();
        if size == 0 || !exact(path) {
            return None;
        }
        let stem = path.file_stem()?.to_string_lossy();
        let (artist, title) = stem.split_once(" - ").unwrap_or(("", stem.as_ref()));
        let mime = match extension(path).as_str() {
            "mp3" => "audio/mpeg",
            "ogg" | "oga" | "opus" => "audio/ogg",
            "wav" | "wave" => "audio/wav",
            "flac" => "audio/flac",
            "aac" => "audio/aac",
            "aif" | "aiff" => "audio/aiff",
            "webm" | "weba" => "audio/webm",
            _ => "audio/mp4",
        };
        let lrc = self.nearby.get(&path.with_extension("lrc")).and_then(|p| {
            if exact(p) && fs::metadata(p).ok()?.len() <= 4_000_000 {
                fs::read_to_string(p).ok()
            } else {
                None
            }
        });
        let mut track = Track {
            file: disk_file(path, size, mime),
            title: title.to_owned(),
            artist: artist.to_owned(),
            album: String::new(),
            duration: 0.,
            replay_gain: ReplayGain::default(),
            quality: Quality::default(),
            cover: self.artwork(path, dir),
            lrc,
        };
        if let Some((parsed, codec)) = audio_metadata(path) {
            let properties = parsed.properties();
            track.duration = properties.duration().as_secs_f64();
            track.quality = Quality {
                codec,
                bitrate: properties.audio_bitrate().or(properties.overall_bitrate()),
                sample_rate: properties.sample_rate(),
                bits: properties.bit_depth(),
                channels: properties.channels(),
            };
            if let Some(tag) = parsed.primary_tag().or_else(|| parsed.first_tag()) {
                track.replay_gain = ReplayGain::read(tag);
                if let Some(t) = tag.title() {
                    track.title = t.into_owned()
                }
                if let Some(t) = tag.artist() {
                    track.artist = t.into_owned()
                }
                if let Some(t) = tag.album() {
                    track.album = t.into_owned()
                }
                if track.cover.is_none()
                    && let Some(pic) = tag.pictures().first()
                    && let Some(mime) = pic.mime_type()
                {
                    track.cover = cache_picture(dir, pic.data(), mime.as_str());
                }
            }
        }
        Some(track)
    }
}

#[derive(Serialize)]
pub struct Batch {
    tracks: Vec<Track>,
    done: usize,
    total: usize,
}
#[derive(Serialize)]
pub struct Summary {
    total: usize,
    folders: BTreeSet<PathBuf>,
    skipped: usize,
}
#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Files,
    Folder,
    Refresh,
}

#[tauri::command]
pub async fn import_audio(
    app: AppHandle,
    source: Source,
    batches: Channel<Batch>,
    language: Option<String>,
) -> Result<Summary> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut g = grants(&app)?;
        let mut index = Index::default();
        match source {
            Source::Files => {
                let mut filter = AUDIO.to_vec();
                filter.extend_from_slice(IMAGES);
                filter.push("lrc");
                let picked = app
                    .dialog()
                    .file()
                    .add_filter(
                        match language.as_deref() {
                            Some("en") => "Music, artwork and LRC",
                            Some("uz") => "Musiqa, muqovalar va LRC",
                            Some("kk") => "Музыка, мұқабалар және LRC",
                            _ => "Музыка, обложки и LRC",
                        },
                        &filter,
                    )
                    .blocking_pick_files();
                for file in picked.unwrap_or_default() {
                    let path = dunce::canonicalize(file.into_path().map_err(err)?).map_err(err)?;
                    if path.is_file() {
                        index.add(path)
                    }
                }
            }
            Source::Folder => {
                if let Some(folder) = app.dialog().file().blocking_pick_folder() {
                    let root =
                        dunce::canonicalize(folder.into_path().map_err(err)?).map_err(err)?;
                    index.folder(&root);
                    g.folders.insert(root);
                }
            }
            Source::Refresh => {
                for root in &g.folders {
                    index.folder(root)
                }
            }
        }
        let dir = artwork_dir(&app)?;
        let paths: Vec<_> = index.audio.iter().collect();
        let total = paths.len();
        let scope = app.asset_protocol_scope();
        let pool = rayon::ThreadPoolBuilder::new()
            .num_threads(4)
            .build()
            .map_err(err)?;
        let mut skipped = index.skipped;
        for (i, chunk) in paths.chunks(32).enumerate() {
            let tracks: Vec<_> = pool.install(|| {
                chunk
                    .par_iter()
                    .filter_map(|p| index.metadata(p, &dir))
                    .collect()
            });
            skipped += chunk.len() - tracks.len();
            for t in &tracks {
                scope.allow_file(&t.file.path).map_err(err)?;
                g.files.insert(t.file.path.clone());
            }
            batches
                .send(Batch {
                    tracks,
                    done: i * 32 + chunk.len(),
                    total,
                })
                .map_err(err)?;
        }
        persist(&app, &g)?;
        Ok(Summary {
            total,
            folders: g.folders,
            skipped,
        })
    })
    .await
    .map_err(err)?
}

pub fn setup(app: &AppHandle) -> Result<()> {
    app.asset_protocol_scope()
        .allow_directory(artwork_dir(app)?, false)
        .map_err(err)
}

#[derive(Serialize, Deserialize)]
pub struct Preferences {
    volume: f32,
    repeat: u8,
    random: bool,
    current: String,
    favorites: Vec<String>,
    offsets: HashMap<String, i32>,
}

#[tauri::command]
pub fn load_preferences(app: AppHandle) -> Result<Option<Preferences>> {
    let store = app.store("preferences.json").map_err(err)?;
    store
        .get("player")
        .map(serde_json::from_value)
        .transpose()
        .map_err(err)
}

#[tauri::command]
pub fn save_preferences(app: AppHandle, settings: Preferences, flush: Option<bool>) -> Result<()> {
    if !(0.0..=1.0).contains(&settings.volume) || settings.repeat > 2 {
        return Err("Invalid playback preferences".into());
    }
    let store = app.store("preferences.json").map_err(err)?;
    store.set("player", serde_json::to_value(settings).map_err(err)?);
    if flush == Some(true) {
        store.save().map_err(err)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn replay_gain_tags() {
        let mut tag = lofty::tag::Tag::new(lofty::tag::TagType::VorbisComments);
        tag.insert_text(ItemKey::ReplayGainTrackGain, " -6.8 dB ".into());
        tag.insert_text(ItemKey::ReplayGainAlbumGain, "+2.0 DB".into());
        tag.insert_text(ItemKey::ReplayGainTrackPeak, "0.975".into());
        tag.insert_text(ItemKey::ReplayGainAlbumPeak, "NaN".into());
        let fields = serde_json::to_value(ReplayGain::read(&tag)).unwrap();
        assert_eq!(fields["trackGain"], -6.8);
        assert_eq!(fields["trackPeak"], 0.975);
        assert_eq!(fields["albumGain"], 2.0);
        assert!(fields["albumPeak"].is_null());
    }

    #[test]
    fn recursive_audio_sidecars_and_metadata() {
        let root = std::env::temp_dir().join(format!("melo-test-{}", std::process::id()));
        let sub = root.join("Альбом");
        fs::create_dir_all(&sub).unwrap();
        let root = dunce::canonicalize(&root).unwrap();
        let audio = sub.join("Artist - Track.WAV");
        let mut data = b"RIFF".to_vec();
        data.extend(16036u32.to_le_bytes());
        data.extend(b"WAVEfmt ");
        data.extend(16u32.to_le_bytes());
        data.extend([1, 0, 1, 0]);
        data.extend(8000u32.to_le_bytes());
        data.extend(16000u32.to_le_bytes());
        data.extend([2, 0, 16, 0]);
        data.extend(b"data");
        data.extend(16000u32.to_le_bytes());
        data.resize(16044, 0);
        fs::write(&audio, data).unwrap();
        fs::write(audio.with_extension("lrc"), "[00:00]Test").unwrap();
        fs::write(sub.join("ignored.txt"), "").unwrap();
        fs::write(sub.join("cover.png"), include_bytes!("../icons/32x32.png")).unwrap();
        let mut index = Index::default();
        index.folder(&root);
        assert_eq!(index.audio.len(), 1);
        let t = index.metadata(index.audio.first().unwrap(), &root).unwrap();
        assert_eq!(t.title, "Track");
        assert_eq!(t.artist, "Artist");
        assert_eq!(t.duration, 1.0);
        assert_eq!(t.quality.codec, Some("PCM"));
        assert_eq!(t.quality.bits, Some(16));
        assert_eq!(t.quality.sample_rate, Some(8000));
        assert_eq!(t.quality.channels, Some(1));
        assert_eq!(t.lrc.as_deref(), Some("[00:00]Test"));
        let cover = t.cover.unwrap();
        assert_eq!(cover.mime, "image/png");
        fs::remove_file(cover.path).unwrap();
        for name in [
            "Artist - Track.WAV",
            "Artist - Track.lrc",
            "ignored.txt",
            "cover.png",
        ] {
            fs::remove_file(sub.join(name)).unwrap()
        }
        fs::remove_dir(sub).unwrap();
        fs::remove_dir(root).unwrap();
    }
}
