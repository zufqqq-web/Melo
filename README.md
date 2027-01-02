<h1 align="center"><img src="public/melo.svg" width="32" alt=""> Melo</h1>

<p align="center">
  <a href="https://github.com/zufqqq-web/Melo/releases/latest"><img src="https://img.shields.io/badge/Download-Windows%20x64-FFB190?style=for-the-badge&amp;logo=github&amp;logoColor=FFB190&amp;labelColor=211B19" alt="Download Melo for Windows x64"></a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&amp;logo=react&amp;logoColor=61DAFB&amp;labelColor=211B19" alt="React 19">
  <img src="https://img.shields.io/badge/Tauri-2-FFC131?style=for-the-badge&amp;logo=tauri&amp;logoColor=FFC131&amp;labelColor=211B19" alt="Tauri 2">
  <img src="https://img.shields.io/badge/Vite-8-BBA6FF?style=for-the-badge&amp;logo=vite&amp;logoColor=BBA6FF&amp;labelColor=211B19" alt="Vite 8">
</p>

<p align="center">
  <a href="screenshot/b7a818f49ca6db030cea89953cb61ed929899622467cb91054ec65b4d0705f74.png"><img src="screenshot/b7a818f49ca6db030cea89953cb61ed929899622467cb91054ec65b4d0705f74.png" width="100%" alt="Melo player with synchronized lyrics and cover artwork"></a>
</p>

**Your music. Your lyrics. Your look.**

Melo is a local music player for Windows (x64) with synchronized lyrics, a built-in LRC editor and personalized track themes. Enjoy your own music library offline and follow lyrics in time with the song.

[Download Melo for Windows](https://github.com/zufqqq-web/Melo/releases/latest) · [Русская версия](README.ru.md) · [Report an issue](https://github.com/zufqqq-web/Melo/issues)

Interface languages: English · Русский · O‘zbekcha · Қазақша

## Features

- **Synchronized lyrics** — load local LRC files or search [LRCLIB](https://lrclib.net/). Line-level and word-level highlighting is supported when the corresponding timing information is available.
- **Lyrics customization** — adjust line size, alignment and timing offset. Pronunciation hints in Latin script are available for Japanese, Korean and Chinese songs.
- **Track Studio** — manage cover art, metadata and lyric timestamps without modifying the original audio files.
- **Personalized appearance** — light and dark modes, color palettes derived from cover art and individual track themes.
- **Playback** — crossfade, queue management, a seven-band equalizer with presets and an always-on-top Windows mini-player.
- **Local library** — browse artists and albums, arrange playlists, revisit listening history and view listening statistics.
- **Collection transfer** — export your music, covers, lyrics and edits to a Melo ZIP archive for import on another computer. The archive does not include all profile settings, history, statistics or playlist organization.

Local playback and local lyrics work offline. Downloads, LRCLIB searches and update checks require internet access.

## What's new in [Melo 2.5.0](https://github.com/zufqqq-web/Melo/releases/tag/v2.5.0)

**Cover art now uses your saved palette settings.** Give Sky a gradient and choose a lyrics font in **Settings → Appearance**. Switch to **Cover art** and play a track with a blue cover. Melo brings back the same gradient, text color, font and size.

- Melo picks Sunset, Mint, Sky, Iris or Peony from the cover. The active palette appears below the color choices. Changes you make here also apply when you select that palette manually.
- Grayscale covers and tracks without artwork use the separate Cover art settings. Light and dark modes keep their own settings for Material and Liquid Glass.

**Import a track from a link on Windows.** Select **Download from URL** and paste an HTTPS link to a track you have permission to download. Edit the title, artist, artwork or lyrics in Studio, then select **Save** to add the MP3 to your library. Cancel to discard the draft.

On first use, choose **Install automatically** to set up yt-dlp, FFmpeg and ffprobe. Melo checks the files before using them. Open **Settings → Components** to view versions, update or reinstall the tools.

## Customizing Melo

**Auto · follow system** switches between light and dark themes with Windows. Each of the six palettes has its own settings in both modes for Material and Liquid Glass, giving you **24 independent combinations**.

1. Choose a style, dark mode and the Mint palette. Set a gradient in **Settings → Appearance → Theme Studio**.
2. Switch to light mode and choose a photo. Select **Auto · follow system**. Melo restores the matching background, fonts, snow and spectrum as Windows changes modes.
3. In **Settings → Lyrics and background**, toggle **Lyrics glow** for the player and desktop overlay. Word timing works either way.

### Theme Studio

1. In **Settings → Appearance**, select a palette and open **Theme Studio**. Try an image for Mint, a gradient for Iris and a soft solid for Sunset. Each palette remembers its own background.
2. Set the accent and lyric fill colors, fonts, corner radius and blur. Liquid Glass also exposes refraction and highlight controls. A saved track theme can override the global palette while that track plays.
3. Use **↓ .melo-theme** to export the selected palette, including its compressed background image. **↑ .melo-theme** replaces the selected palette. Export it first if you want to keep both versions.

Open the pencil next to a track to choose an image, GIF or muted looping MP4/WebM cover up to 32 MB. Video playback depends on WebView2 codec support.

### Lyrics and library

- In the track editor, open **Lyrics → Translation and quote**. Paste one translation per line, preserving blank lines, or use LRC timestamps matching the original. Prefix duet lines with `A:` and `B:` after the timestamp. Select a line to save a PNG card.
- Under **Desktop Lyrics**, choose a font, color, background opacity and second line. You can display your translation or the next line.
- **Library → Tracks → Duplicates and tags** groups possible matches by title, artist and rounded duration. Only filled fields are applied to selected tracks. Changes stay in Melo. Cover matching uses local tracks with the same artist and album.
- Pin albums and playlists, type a folder name inside a playlist, or filter by folder. M3U8 imports match library paths first, then unique filenames. Missing, ambiguous, remote and repeated entries are skipped. Exported lists can contain local paths.
- **Library → Statistics** shows a listening calendar based on recorded days. Wrapped lets you export highlights as PNG. Discord Rich Presence is optional.

### Windows controls

| Shortcut | Action |
| --- | --- |
| F11 | Toggle fullscreen in the main window |
| Esc | Exit fullscreen or close the current dialog |
| Ctrl + Alt + Space | Play or pause |
| Ctrl + Alt + ← / → | Previous or next track |

Enable global shortcuts in **Settings → Windows** to use the Ctrl + Alt combinations outside Melo. Close to tray and launch at sign-in are separate switches. Use the tray menu to reopen or quit Melo. Media keys and taskbar preview buttons use the current queue.

### Playback and backup

- Choose crossfade or Gapless in **Settings → Playback**. Gapless schedules decoded tracks on a shared audio clock. Large files and late decoding can cause pauses. Refresh folders to read ReplayGain tags or enable local RMS analysis.
- Melo keeps up to three local library snapshots. Keep a separate backup of your music.
- Create an audio device profile under **Settings → Equalizer**. Set a correction for the current song or search for another track. Resetting a correction leaves the device delay and global track offset intact.
- In **Settings → Lyrics and background**, switch between word highlighting and left-to-right fill. Timed words take priority over line timestamps. Untimed lyrics remain static. Windows can show synced lyrics in a movable overlay.
- Open **Audio and timer** from the player menu. Set A, seek at least 250 ms ahead, then set B. Changing tracks resets the loop. The sleep timer fades audio during the final 15 seconds.
- Settings include a dynamic background, a waveform seek bar and three parametric EQ bands per device profile. Speed control preserves pitch from 0.5× to 2×. Gapless requires 1×.
- Refresh existing folders for format details. The Hi-Res badge denotes recognized lossless source files at 24 bits and 88.2 kHz or above. It does not certify device output.

Choose Classic or Pixel under **Settings → Appearance → Falling snow**. Pixel snow dims behind lyrics, ignores the pointer and stays still when reduced motion is enabled.

See the [release history](https://github.com/zufqqq-web/Melo/releases) for full notes.

## Install or update

1. Open the [latest release](https://github.com/zufqqq-web/Melo/releases/latest).
2. Under **Assets**, download the Windows x64 `-setup.exe` file for a first installation or to update from version 1.0.0.
3. To update an existing Melo installation (1.1.0 or later), download the newer `.melo-update` package and open it through Settings → Update from file.
4. Melo 1.2.0 and later also checks GitHub Releases on startup. You can check manually in Settings → Check for updates. Installing an update requires confirmation.

In versions earlier than 1.3.0, update actions are in the More menu. Version 1.3.0 offers both paths.

## Add your music and lyrics

[Download setup and limits](DESKTOP.md#yt-dlp) · One track per link, up to 64 MiB.

1. Save matching audio and lyric files together, for example `Song.mp3` and `Song.lrc`.
2. Use the folder import option and select your music directory. Melo also searches its subfolders for matching files.
3. Play a track, open the cover in the bottom player and select Lyrics.
4. If the lyrics are ahead of or behind the audio, adjust the lyrics timing offset.

## Development

Melo uses React, Vite and Tauri 2. For a Windows build, the project documentation lists Node.js 22.12+ or 24 LTS, npm, Rust stable 1.94+ with MSVC, Visual Studio Build Tools (C++), the Windows SDK and WebView2.

From the repository root:

```sh
npm ci
npm run tauri:dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the browser version |
| `npm run tauri:build` | Build the Windows application and installer |
| `npm run build` → `npm run test:ui` | Test the interface and a 10,000-entry library in Microsoft Edge |
| `npm test` | Run JavaScript tests |
| `cargo test --manifest-path src-tauri/Cargo.toml --lib` | Run Rust library tests |

The installer is generated under `src-tauri/target/release/bundle/nsis/`. Node.js and Rust are not required to use the installed application.

The web version and native Windows app use separate library storage. Use collection export and import to transfer supported data between them.

## Documentation

- [Desktop setup, library storage and updates](DESKTOP.md)
- [Preparing and publishing signed updates](OTA.md)

## License

The original source code of the Melo player is licensed under the [GNU General Public License, version 3 only](LICENSE) (`GPL-3.0-only`). You may use, modify and redistribute it under that license. The player comes without warranty to the extent permitted by law.

This grant covers the player, excluding the separate promotional website and its web demo (`site/`). Third-party components, fonts and artwork retain their own terms. The license grants no rights to music, lyrics or other media opened in Melo.

## Feedback

Melo is actively being developed. If something is not working as expected, [open an issue](https://github.com/zufqqq-web/Melo/issues) with your Melo version, Windows version and steps to reproduce. Avoid including personal file paths or your private music library in public reports.


[Terms of Use](https://melo.marshub.uz/terms/?lang=en) · [Privacy Policy](https://melo.marshub.uz/privacy/?lang=en) · [Player License](https://melo.marshub.uz/license/?lang=en)
