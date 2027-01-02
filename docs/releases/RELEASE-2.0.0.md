# Melo 2.0.0 — Gapless & ReplayGain / Воспроизведение без пауз и ReplayGain

## English

### 🎧 Gapless playback

- Open **Settings → Playback** and turn on **Gapless playback** for live albums, DJ sets and tracks that flow into each other.
- Melo decodes the next track in advance and schedules its first sample immediately after the current track. The transition follows the queue, even with shuffle on.
- Gapless and crossfade are mutually exclusive. Start playback again to use the new mode. Large files, unsupported decoders or late buffering may still leave a gap. Silence encoded in the recording is preserved.

### 🔊 Volume normalization

- Choose **ReplayGain by track** for mixed playlists or **ReplayGain by album** to preserve the relative level of songs within an album. Album mode falls back to track tags.
- **ReplayGain or RMS** can measure the average signal level locally when track gain is missing. Large files that cannot be analyzed keep their original level. No audio files are rewritten.
- Refresh existing folders to read the new tags. Normalization and gapless are off by default.

### 📄 Documents

Read the [Terms of Use](https://melo.marshub.uz/terms/?lang=en), [Privacy Policy](https://melo.marshub.uz/privacy/?lang=en) and [player license](https://melo.marshub.uz/license/?lang=en) in **Settings → Documents**, even offline. The Melo player is now licensed under GNU GPL v3.0 only.

---

## Русский

### 🎧 Воспроизведение без пауз

- Включите **Настройки → Воспроизведение → Без пауз (Gapless)** для концертных альбомов, диджейских сетов и записей с непрерывным переходом между треками.
- Melo заранее декодирует следующий трек и ставит его первый сэмпл сразу после последнего сэмпла текущего. Порядок берётся из очереди, в том числе при перемешивании.
- Gapless и плавный переход работают по отдельности. Для смены режима запустите воспроизведение заново. На больших файлах, при недоступном декодере или поздней загрузке возможна пауза. Тишина в самой записи сохраняется.

### 🔊 Нормализация громкости

- Выберите **ReplayGain по треку** для смешанных плейлистов или **ReplayGain по альбому**, чтобы сохранить разницу в громкости между композициями одного альбома. Если тегов альбома нет, Melo использует теги трека.
- В режиме **ReplayGain или RMS** плеер может локально измерить средний уровень сигнала, если у трека нет тега усиления. Большие файлы, которые не удалось проанализировать, сохраняют исходную громкость. Сами аудиофайлы не изменяются.
- Обновите папки, чтобы прочитать теги уже добавленных треков. По умолчанию нормализация и Gapless выключены.

### 📄 Документы

В разделе **Настройки → Документы** теперь можно читать [условия использования](https://melo.marshub.uz/terms/?lang=ru), [политику конфиденциальности](https://melo.marshub.uz/privacy/?lang=ru) и [лицензию плеера](https://melo.marshub.uz/license/?lang=ru) даже без интернета. Плеер Melo теперь распространяется по GNU GPL только версии 3.
