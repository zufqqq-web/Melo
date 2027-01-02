import { useCover } from "../hooks/useCover";
import { Waveform } from "./Waveform";
import { Quality } from "./PlaybackTools";
import React from "react";
import { tr } from "../i18n.js";
import { Icon, clock } from "./PlayerParts";
import {
  ChevronDown,
  Heart,
  Expand,
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat1,
  Repeat,
  Volume2,
  VolumeX,
} from "lucide-react";
export function Transport({
  waveform,
  audio,
  tools,
  openTools,
  mode,
  small,
  focus,
  collapse,
  cover,
  track,
  patch,
  notify,
  mini,
  toggleMini,
  duration,
  time,
  seek,
  random,
  mix,
  step,
  repeat,
  loop,
  volume,
  level,
  playing,
  playButton,
  toggle,
}) {
  const motion = useCover(track.motionCover);
  const control = (
    <Icon
      icon={playing ? Pause : Play}
      fill
      label={playing ? tr("Пауза") : tr("Воспроизвести")}
      size={32}
      cls="play"
      ref={playButton}
      onClick={toggle}
    />
  );
  return (
    <section className="player" inert={mode === 2}>
      <button
        key={String(small)}
        className="art"
        disabled={focus}
        onClick={() => collapse(!small)}
        aria-label={small ? tr("Открыть плеер") : tr("Свернуть плеер")}
      >
        <img
          key={cover}
          crossOrigin="anonymous"
          src={cover}
          onError={(e) => {
            if (e.currentTarget.getAttribute("src") !== "/sunset.png")
              e.currentTarget.src = "/sunset.png";
          }}
          alt={tr("Обложка трека")}
        />
        {motion && playing && (
          <video
            key={motion}
            muted
            autoPlay
            loop
            playsInline
            src={motion}
            poster={cover}
          />
        )}
        <ChevronDown />
      </button>
      <div className="meta flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate" title={track.title}>
            {track.title}
          </h1>
          <p className="truncate">
            {!mini && <Quality track={track} compact />}
            {track.artist || tr("Неизвестный исполнитель")}
            {!track.file && tr(" · Демо без звука")}
          </p>
        </div>
        <Icon
          icon={Heart}
          label={tr("Избранное")}
          fill={track.favorite}
          size={25}
          cls={track.favorite ? "accent" : ""}
          onClick={() =>
            track.file
              ? patch(track, { favorite: !track.favorite })
              : notify(tr("Добавьте музыку, чтобы сохранить её в избранном"))
          }
        />
      </div>
      {mini && (
        <Icon icon={Expand} label={tr("Вернуть окно")} onClick={toggleMini} />
      )}
      <div className="timeline">
        <div className="wave-host">
          {waveform && !mini && track.file && (
            <Waveform {...{ track, audio, time, duration }} />
          )}
          <input
            type="range"
            aria-label={tr("Позиция")}
            min="0"
            max={duration || 1}
            step=".01"
            value={time}
            style={{ "--p": (time / (duration || 1)) * 100 + "%" }}
            onChange={(e) => seek(+e.target.value)}
          />
        </div>
        <div className="flex justify-between tabular-nums">
          <span>{clock(time)}</span>
          {!mini && (
            <button className="quality-link" onClick={openTools}>
              {tools.range ? (tools.range.b ? "A ↔ B" : "A") : ""}{" "}
              {tools.remaining > 0
                ? "◷ " + clock(Math.ceil(tools.remaining / 1000))
                : ""}{" "}
              {track.quality?.sampleRate
                ? track.quality.sampleRate / 1000 + " kHz"
                : track.file?.name?.split(".").at(-1)?.toUpperCase()}{" "}
              {track.file && "· "}
              {tr("Звук")}
            </button>
          )}
          <span>{clock(duration)}</span>
        </div>
      </div>
      <div className="controls flex justify-between items-center">
        <Icon
          icon={Shuffle}
          label={tr("Перемешать")}
          cls={random ? "accent" : "dim"}
          onClick={mix}
        />
        <Icon
          icon={SkipBack}
          label={tr("Назад")}
          fill
          size={28}
          onClick={() => step(-1)}
        />
        {control}
        <Icon
          icon={SkipForward}
          label={tr("Вперёд")}
          fill
          size={28}
          onClick={() => step(1)}
        />
        <Icon
          icon={repeat === 2 ? Repeat1 : Repeat}
          label={
            [tr("Повтор выключен"), tr("Повтор очереди"), tr("Повтор трека")][
              repeat
            ]
          }
          cls={repeat ? "accent" : "dim"}
          onClick={() => loop((repeat + 1) % 3)}
        />
      </div>
      <div className="volume flex items-center justify-center gap-2">
        <Icon
          icon={volume ? Volume2 : VolumeX}
          label={tr("Звук")}
          size={19}
          onClick={() => level(volume ? 0 : 0.72)}
        />
        <input
          type="range"
          aria-label={tr("Громкость")}
          min="0"
          max="1"
          step=".01"
          value={volume}
          style={{ "--p": volume * 100 + "%" }}
          onChange={(e) => level(+e.target.value)}
        />
      </div>
    </section>
  );
}
