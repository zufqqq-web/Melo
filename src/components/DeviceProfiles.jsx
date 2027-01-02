import { Offset } from "./PlayerParts";
import { lyricOffset, trackCorrection, withCorrection } from "../profiles";
import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { tr } from "../i18n";
import { windowsDesktop } from "../desktop";
import { useStored } from "../hooks/usePlayer";
import { activeProfile, saveProfile } from "../profiles";

export function useProfiles(notify) {
  const [device, setDevice] = useState(null);
  const [state, save] = useStored(
    "audioProfiles",
    { enabled: true, devices: {} },
    notify,
  );
  useEffect(() => {
    if (!windowsDesktop) return;
    let live = true,
      changed = false,
      off;
    async function start() {
      const stop = await listen("audio-output", ({ payload }) => {
        changed = true;
        if (live) setDevice(payload);
      });
      if (!live) return stop();
      off = stop;
      const initial = await invoke("audio_output");
      if (live && !changed) setDevice(initial);
    }
    start().catch(() => {
      if (live) notify(tr("Не удалось определить аудиоустройство"));
    });
    return () => {
      live = false;
      off?.();
    };
  }, []);
  const profile = activeProfile(state, device);
  function update(profile) {
    if (device) save((previous) => saveProfile(previous, device.id, profile));
  }
  return {
    device,
    profile,
    update,
    enabled: state.enabled !== false,
    toggle: () => save((old) => ({ ...old, enabled: old.enabled === false })),
  };
}

export function DeviceProfiles({ profiles, eq, track, tracks, offsets }) {
  const { device, profile, update, enabled, toggle } = profiles;
  const [choice, select] = useState("");
  const [query, search] = useState("");
  const song = (choice && tracks.find((t) => t.id === choice)) || track;
  const offset = offsets[song.id] ?? song.offsetMs ?? 0;
  const options = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    return term
      ? tracks
          .filter((t) =>
            (t.title + " " + t.artist + " " + (t.album || ""))
              .toLowerCase()
              .includes(term),
          )
          .slice(0, 40)
      : [];
  }, [query, tracks]);
  return (
    <div className="device-profiles">
      <button
        className="spectrum-toggle"
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={toggle}
      >
        {tr("Профили устройств")}
        <span aria-hidden="true" />
      </button>
      <strong aria-live="polite">
        {device?.name || tr("Нет устройства вывода")}
      </strong>
      <small>
        {profile
          ? tr("Эквалайзер и задержка для этого устройства")
          : tr("Общий эквалайзер без дополнительной задержки")}
      </small>
      {enabled &&
        device &&
        (profile ? (
          <>
            <label className="fade-control">
              {tr("Задержка текста")} · {profile.delay > 0 ? "+" : ""}
              {profile.delay}
              {tr(" мс ")}
              <input
                type="range"
                min="-2000"
                max="2000"
                step="10"
                value={profile.delay}
                style={{ "--p": (profile.delay + 2000) / 40 + "%" }}
                onChange={(e) =>
                  update({ ...profile, delay: Number(e.target.value) })
                }
              />
            </label>
            <small>
              {tr("Если текст опережает звук, увеличьте задержку.")}
            </small>
            {song?.file && (
              <div className="track-correction">
                <small>
                  {tr("Поправка для трека")} · {song.artist} — {song.title}
                </small>
                <details className="choose-offset">
                  <summary>{tr("Выбрать другой трек")}</summary>
                  <input
                    type="search"
                    placeholder={tr("Поиск")}
                    aria-label={tr("Поиск")}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      select("");
                      search("");
                    }}
                  >
                    {tr("Текущий трек")} · {track.title}
                  </button>
                  {options.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      title={item.file?.name}
                      onClick={(e) => {
                        select(item.id);
                        search("");
                        e.currentTarget.closest("details").open = false;
                      }}
                    >
                      {item.artist} — {item.title}{" "}
                      {item.album && " · " + item.album}
                    </button>
                  ))}
                </details>
                <Offset
                  value={trackCorrection(profile, song.id)}
                  change={(ms) => update(withCorrection(profile, song.id, ms))}
                />
                <small>
                  {tr("Итоговое смещение")} ·{" "}
                  {lyricOffset(offset, profile, song.id)}
                  {tr(" мс ")}
                </small>
              </div>
            )}
            <button className="pill" onClick={() => update(null)}>
              {tr("Удалить профиль")}
            </button>
          </>
        ) : (
          <button className="pill" onClick={() => update({ eq, delay: 0 })}>
            {tr("Создать профиль")}
          </button>
        ))}
    </div>
  );
}
