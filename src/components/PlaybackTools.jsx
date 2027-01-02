import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  ChevronRight,
  AudioLines,
  X,
  Timer,
  Repeat,
  SlidersHorizontal,
} from "lucide-react";
import { Icon, clock } from "./PlayerParts";
import { tr } from "../i18n";
import {
  markRange,
  rateFor,
  qualityInfo,
  safePeq,
  defaultPeq,
  sleepLevel,
} from "../experience";

export function usePlaybackTools(track, audio, playing, seek, play) {
  const [until, sleep] = useState(0),
    [remaining, set] = useState(0);
  const [markers, mark] = useState(null);
  const range = markers?.id === track.id ? markers.range : null;
  useEffect(() => mark(null), [track.id]);
  useEffect(() => {
    if (!until) {
      set(0);
      return;
    }
    let timer;
    function check() {
      const left = until - Date.now();
      if (left <= 0) {
        audio.current?.pause();
        play(false);
        sleep(0);
        set(0);
        return;
      }
      set(left);
      timer = setTimeout(check, Math.min(left, left > 15000 ? 1000 : 100));
    }
    check();
    return () => clearTimeout(timer);
  }, [until, audio, play]);
  useEffect(() => {
    if (!range?.b || !playing) return;
    const check = () => {
      if (audio.current.currentTime >= range.b) seek(range.a);
    };
    check();
    const timer = setInterval(check, 25);
    return () => clearInterval(timer);
  }, [range, audio, playing, seek]);
  return {
    range,
    mark: () =>
      mark({
        id: track.id,
        range: markRange(range, audio.current.currentTime),
      }),
    clear: () => mark(null),
    sleep: (mins) => sleep(mins ? Date.now() + mins * 60000 : 0),
    remaining,
    attenuation: until && remaining ? sleepLevel(remaining) : 1,
  };
}
export function Quality({ track, compact = false }) {
  if (!track.file) return null;
  const { detail, badge } = qualityInfo(track);
  if (compact && !badge) return null;
  return (
    <span className="quality" title={detail}>
      {badge && <b>{badge}</b>}
      {!compact && detail}
    </span>
  );
}

export function Parametric({ design, setDesign, profiles }) {
  const profile = profiles.profile;
  const values = safePeq(profile ? profile.peq : design.peq);
  const [selected, choose] = useState(0);
  const current = values[selected];
  function save(peq) {
    if (profile) profiles.update({ ...profile, peq });
    else setDesign({ ...design, peq });
  }
  function change(key, value) {
    save(values.map((b, i) => (i === selected ? { ...b, [key]: value } : b)));
  }
  return (
    <details className="peq">
      <summary>{tr("Параметрический EQ")}</summary>
      <div className="peq-bands">
        {values.map((band, i) => (
          <button
            className="pill"
            key={i}
            aria-pressed={i === selected}
            onClick={() => choose(i)}
          >
            {band.hz} Hz
          </button>
        ))}
      </div>
      {[
        ["hz", tr("Частота"), 20, 20000, 1, "Hz"],
        ["db", tr("Усиление"), -12, 12, 0.5, "dB"],
        ["q", tr("Добротность"), 0.1, 16, 0.1, "Q"],
      ].map(([key, label, min, max, step, unit]) => {
        const log = key === "hz";
        return (
          <label key={key}>
            {label}
            <output>
              {current[key]} {unit}
            </output>
            <input
              type="range"
              aria-label={label}
              aria-valuetext={current[key] + " " + unit}
              style={{
                "--p":
                  100 *
                    (log
                      ? Math.log(current.hz / 20) / Math.log(1000)
                      : (current[key] - min) / (max - min)) +
                  "%",
              }}
              min={log ? 0 : min}
              max={log ? 1 : max}
              step={log ? 0.0001 : step}
              value={
                log ? Math.log(current.hz / 20) / Math.log(1000) : current[key]
              }
              onChange={(e) =>
                change(
                  key,
                  log
                    ? Math.round(20 * 1000 ** Number(e.target.value))
                    : Number(e.target.value),
                )
              }
            />
          </label>
        );
      })}
      <button className="pill" onClick={() => save(defaultPeq)}>
        {tr("Сбросить EQ")}
      </button>
    </details>
  );
}
export function AudioChain({ track, design, profiles, eq, audio, graph }) {
  const active = audio.current;
  const device = profiles.device?.name || tr("Системный выход");
  const peq = safePeq(profiles.profile ? profiles.profile.peq : design.peq);
  const gain = graph.current?.input(active?.element)?.gain.value;
  const stages = [
    qualityInfo(track).format || tr("Источник"),
    active?.source ? "PCM · Gapless" : tr("Поток"),
    rateFor(design.speed) !== 1 ? rateFor(design.speed) + "×" : null,
    design.normalization && design.normalization !== "off"
      ? "ReplayGain" +
        (design.normalization === "auto" ? " / RMS" : "") +
        (gain > 0 ? " · " + (20 * Math.log10(gain)).toFixed(1) + " dB" : "")
      : null,
    eq.some(Boolean) ? "EQ × 7" : null,
    peq.some((b) => b.db) ? "PEQ × 3" : null,
    graph.current?.context.sampleRate
      ? graph.current.context.sampleRate / 1000 + " kHz"
      : null,
    device,
  ].filter(Boolean);
  return (
    <div className="signal">
      <strong>
        <Activity size={17} /> {tr("Путь аудиосигнала")}
      </strong>
      <div>
        {stages.map((name, i) => (
          <React.Fragment key={i}>
            {i > 0 && <ChevronRight size={14} />}
            <span>{name}</span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
export function ToolDialog({
  track,
  tools,
  design,
  setDesign,
  profiles,
  eq,
  audio,
  graph,
  close,
  time,
  seek,
}) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  const { range, remaining } = tools;
  const rate = rateFor(design.speed);
  return createPortal(
    <dialog
      className="about audio-tools"
      ref={ref}
      aria-labelledby="tools-title"
      onClose={(e) => {
        if (!e.target.open) close();
      }}
    >
      <div className="flex items-center justify-between">
        <h2 id="tools-title">{tr("Воспроизведение")}</h2>
        <Icon
          icon={X}
          label={tr("Закрыть")}
          onClick={() => ref.current.close()}
        />
      </div>
      <strong className="block truncate">{track.title}</strong>
      <Quality track={track} />
      <AudioChain {...{ track, design, profiles, eq, audio, graph }} />
      <div className="tool-block">
        <strong>
          <SlidersHorizontal size={17} />
          {tr("Скорость")} · {rate}×
        </strong>
        <input
          type="range"
          min=".5"
          max="2"
          step=".05"
          aria-label={tr("Скорость")}
          value={rate}
          style={{ "--p": ((rate - 0.5) / 1.5) * 100 + "%" }}
          onChange={(e) =>
            setDesign({ ...design, speed: Number(e.target.value) })
          }
        />
        <div className="tool-pills">
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((v) => (
            <button
              key={v}
              className="pill"
              aria-pressed={v === rate}
              onClick={() => setDesign({ ...design, speed: v })}
            >
              {v}×
            </button>
          ))}
        </div>
        <small>
          {tr("Тональность сохраняется. Gapless работает при скорости 1×.")}
        </small>
      </div>
      {track.file && (
        <div className="tool-block">
          <strong>
            <Repeat size={17} />
            {tr("Повтор фрагмента")} · {clock(time)}
          </strong>
          <div className="tool-pills">
            <button
              className="pill"
              onClick={tools.mark}
              disabled={!!range && !range.b && time < range.a + 0.25}
            >
              {!range || range.b ? tr("Поставить A") : tr("Поставить B")}
            </button>
            {range && (
              <>
                <span>
                  A {clock(range.a)} {range.b ? " → B " + clock(range.b) : ""}
                </span>
                <button className="pill" onClick={tools.clear}>
                  {tr("Сбросить")}
                </button>
              </>
            )}
          </div>
          <input
            aria-label={tr("Позиция")}
            type="range"
            min="0"
            max={audio.current.duration || track.duration || 1}
            step=".01"
            style={{
              "--p":
                (100 * time) / (audio.current.duration || track.duration || 1) +
                "%",
            }}
            value={time}
            onChange={(e) => seek(+e.target.value)}
          />
        </div>
      )}
      <div className="tool-block">
        <strong>
          <Timer size={17} />
          {tr("Таймер сна")}{" "}
          {remaining > 0 && clock(Math.ceil(remaining / 1000))}
        </strong>
        <div className="tool-pills">
          {[1, 5, 15, 30, 45, 60].map((m) => (
            <button key={m} className="pill" onClick={() => tools.sleep(m)}>
              {m} {tr("мин")}
            </button>
          ))}
          {remaining > 0 && (
            <button className="pill" onClick={() => tools.sleep(0)}>
              {tr("Отменить")}
            </button>
          )}
        </div>
        <small>{tr("За последние 15 секунд звук плавно затихает.")}</small>
      </div>
      <button
        className="pill"
        aria-pressed={!!design.waveform}
        onClick={() => setDesign({ ...design, waveform: !design.waveform })}
      >
        <AudioLines size={16} />
        {tr("Волновая форма")}
      </button>
    </dialog>,
    document.body,
  );
}
