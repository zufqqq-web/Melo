import { Calendar, Bulk, PlaylistTools } from "./LibraryTools";
import { useStored } from "./usePlayer";
import { Pin } from "lucide-react";
import { smartGroups } from "./insights";
import { Period, Wrapped } from "./Wrapped";
import { trackIndex, filterTracks } from "./libraryState.js";
import { tr, language } from "./i18n.js";
import React, { useRef, useEffect, useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  X,
  Check,
  Play,
  Disc3,
  Music2,
  MicVocal,
  ListMusic,
  Trash2,
  PenLine,
  Headphones,
  Clock3,
  ChartNoAxesColumn,
} from "lucide-react";
import { bands, presets, groupTracks, toggleTrack } from "./listening";
import { useCover } from "./useCover";
import "./explore.css";
import { VirtualRows } from "./Queue";

const sectionNames = {
  tracks: "Треки",
  favorites: "Избранное",
  lists: "Плейлисты",
  artists: "Исполнители",
  albums: "Альбомы",
  history: "История",
  stats: "Статистика",
};
export const colors = {
  cover: ["По обложке", "#ffb190"],
  sunset: ["Закат", "#ffb190", "#492415", "#211616", "#463029"],
  mint: ["Мята", "#82e3c7", "#00382f", "#0c1b19", "#243f3b"],
  sky: ["Небо", "#abcaff", "#0e315c", "#101925", "#28394e"],
  iris: ["Ирис", "#d4bcff", "#38196b", "#1a1424", "#403051"],
  rose: ["Пион", "#ffb1ca", "#5c1234", "#25151f", "#4b293a"],
};
export function appearance(options, automatic) {
  const [, accent, on, surface, panel] = colors[options.theme] || colors.cover;
  return {
    ...(options.mode === "light"
      ? on
        ? {
            "--accent": on,
            "--on-accent": "#ffffff",
            "--highlight": on,
            "--surface": "color-mix(in srgb," + accent + " 12%,white)",
            "--panel": "color-mix(in srgb," + accent + " 31%,white)",
            "--ink": "#1d1b20",
            "--secondary": "#49454f",
          }
        : automatic.light
      : on
        ? {
            "--accent": accent,
            "--on-accent": on,
            "--surface": surface,
            "--panel": panel,
            "--highlight": accent,
            "--secondary": "#dbd7df",
            "--ink": "#fffbff",
          }
        : automatic.dark),
    "--text-scale": options.scale / 100,
  };
}
export function Sheet({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="sheet"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="sheet-top">
          <h2>{title}</h2>
          <button
            aria-label={tr("Закрыть")}
            className="icon muted"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Design({ value, set }) {
  const change = (data) => set({ ...value, ...data });
  return (
    <div className="design">
      <h3>{tr("Цветовая тема")}</h3>
      <Swatches theme={value.theme} choose={(theme) => change({ theme })} />
      <div className="sample" style={{ textAlign: value.align || "left" }}>
        <div>{tr("Тают крыши вдали")}</div>
        <b>{tr("Солнце тонет в волнах")}</b>
        <div>{tr("Небо цвета огня")}</div>
      </div>
      <h3>
        {tr("Размер текста · ")}
        {value.scale}%
      </h3>
      <input
        type="range"
        min="70"
        max="150"
        step="5"
        aria-label={tr("Размер текста")}
        value={value.scale}
        style={{ "--p": (value.scale - 70) / 0.8 + "%" }}
        onChange={(e) => change({ scale: +e.target.value })}
      />
      <h3>{tr("Расположение текста")}</h3>
      <div className="chips">
        {[
          ["", tr("Авто")],
          ["left", tr("Слева")],
          ["center", tr("По центру")],
          ["right", tr("Справа")],
        ].map(([align, name]) => (
          <button
            className="pill"
            key={name}
            aria-pressed={value.align === align}
            onClick={() => change({ align })}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Equalizer({ values, set }) {
  return (
    <div>
      <div className="chips">
        {Object.entries(presets).map(([name, gains]) => (
          <button
            key={name}
            className="pill"
            aria-pressed={values.every((x, i) => x === gains[i])}
            onClick={() => set(gains)}
          >
            {tr(name)}
          </button>
        ))}
      </div>
      <div className="equalizer">
        {values.map((gain, i) => (
          <label key={i}>
            <output>
              {gain > 0 ? "+" : ""}
              {gain}
            </output>
            <input
              type="range"
              aria-label={bands[i] + tr(" Гц")}
              aria-valuetext={gain + tr(" дБ")}
              min="-12"
              max="12"
              value={gain}
              style={{ "--p": ((gain + 12) / 24) * 100 + "%" }}
              onChange={(e) =>
                set(values.map((x, j) => (j === i ? +e.target.value : x)))
              }
            />
            <span>
              {bands[i] >= 1000 ? bands[i] / 1000 + tr("к") : bands[i]}
            </span>
          </label>
        ))}
      </div>
      <small>
        {tr(
          "Частота в Гц · усиление от −12 до +12 дБ. Выбери «Ровный» для сброса. ",
        )}
      </small>
    </div>
  );
}
export function Art({ file, icon: Icon = Music2 }) {
  const src = useCover(file);
  return (
    <span className="tile">
      {src ? (
        <img loading="lazy" decoding="async" src={src} alt="" />
      ) : (
        <Icon />
      )}
    </span>
  );
}
function Entry({ title, caption, cover, icon, onClick, children }) {
  return (
    <div className="entry">
      <button disabled={!onClick} onClick={onClick}>
        <Art file={cover} icon={icon} />
        <span>
          <b>{title}</b>
          <small>{caption}</small>
        </span>
      </button>
      {children}
    </div>
  );
}
function Stats({ log, byId, launch }) {
  const items = Object.values(log.totals).sort((a, b) => b.seconds - a.seconds);
  const seconds = items.reduce((n, t) => n + t.seconds, 0);
  const count = items.reduce((n, t) => n + t.count, 0);
  const metrics = [
    [
      Clock3,
      Math.floor(seconds / 3600) +
        tr(" ч ") +
        Math.floor((seconds % 3600) / 60) +
        tr(" мин"),
      tr("Время"),
    ],
    [Headphones, count, tr("Прослушивания")],
    [ChartNoAxesColumn, items.length, tr("Разных треков")],
  ];
  return (
    <>
      <Wrapped log={log} byId={byId} />
      <Calendar log={log} />
      <div className="metrics">
        {metrics.map(([Icon, value, title]) => (
          <div key={title}>
            <Icon />
            <b>{value}</b>
            <small>{title}</small>
          </div>
        ))}
      </div>
      <h3>{tr("Чаще всего звучат")}</h3>
      {items.slice(0, 10).map((t) => {
        const song = byId.get(t.id);
        return (
          <Entry
            key={t.id}
            title={song?.title || t.title}
            caption={
              (t.artist || tr("Без исполнителя")) +
              " · " +
              t.count +
              tr(" просл. · ") +
              Math.floor(t.seconds / 60) +
              tr(" мин ") +
              Math.floor(t.seconds % 60) +
              tr(" с")
            }
            cover={song?.cover}
            onClick={song && (() => launch(song))}
          >
            <div className="meter">
              <span
                style={{ width: (t.seconds / items[0].seconds) * 100 + "%" }}
              />
            </div>
          </Entry>
        );
      })}
    </>
  );
}
function GroupRows({ items, children }) {
  return items.length > 40 ? (
    <VirtualRows items={items}>{children}</VirtualRows>
  ) : (
    items.map(children)
  );
}
function LibraryBrowser({
  store,
  notify,
  tracks,
  lists,
  setLists,
  log,
  launch,
  initial,
  start,
  renderRow,
}) {
  const [section, setSection] = useState(
      start || (initial ? "lists" : "artists"),
    ),
    [key, select] = useState(null);
  const [name, rename] = useState(""),
    [editing, edit] = useState(false),
    [deleting, ask] = useState(false),
    [query, search] = useState("");
  const byId = useMemo(() => trackIndex(tracks), [tracks]);
  const [pins, setPins] = useStored("pinned", [], notify || (() => {}));
  const [folder, setFolder] = useState("");
  const playlist = section === "lists";
  const [period, changePeriod] = useState("month");
  const [now, refresh] = useState(Date.now);
  const smart = playlist && !initial;
  useEffect(() => {
    if (!smart) return;
    refresh(Date.now());
    const timer = setInterval(() => refresh(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [smart]);
  const groups = useMemo(
    () =>
      playlist
        ? [
            ...(smart
              ? smartGroups(
                  tracks,
                  byId,
                  log,
                  period,
                  Math.max(now, Date.now()),
                )
              : []),
            ...lists.map((l) => ({
              ...l,
              items: l.ids.map((id) => byId.get(id)).filter(Boolean),
            })),
          ]
        : ["artists", "albums"].includes(section)
          ? groupTracks(tracks, section)
          : [],
    [
      tracks,
      section,
      lists,
      byId,
      language(),
      smart,
      smart ? log : null,
      period,
      now,
    ],
  );
  const group = groups.find((g) => g.key === key);
  const needle = query.toLowerCase().trim();
  const matches = (s) => !needle || s.toLowerCase().includes(needle);
  const all = section === "tracks" || section === "favorites";
  const subset = useMemo(
    () =>
      filterTracks(
        editing || all ? tracks : group?.items || [],
        needle,
        section === "favorites",
      ),
    [editing, all, tracks, group, needle, section],
  );
  const membership = useMemo(() => new Set(group?.ids), [group]);
  const visibleGroups = useMemo(
    () =>
      group
        ? []
        : groups
            .filter(
              (g) =>
                (!playlist || !folder || g.folder === folder) &&
                matches(
                  g.title + " " + (g.subtitle || "") + " " + (g.folder || ""),
                ),
            )
            .sort(
              (a, b) =>
                Number(pins.includes(b.key)) - Number(pins.includes(a.key)),
            ),
    [groups, group, needle, folder, pins, playlist],
  );
  function open(k) {
    select(k);
    edit(false);
    rename("");
    search("");
    ask(false);
  }
  function update(data) {
    setLists(lists.map((l) => (l.key === key ? { ...l, ...data } : l)));
  }
  function create(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const id = crypto.randomUUID();
    setLists([
      ...lists,
      { key: id, folder, title: name.trim(), ids: initial ? [initial.id] : [] },
    ]);
    open(id);
    edit(!initial);
  }
  function move(id, delta) {
    const ids = [...group.ids],
      i = ids.indexOf(id),
      j = i + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    update({ ids });
  }
  const history = log.history.filter((t) => matches(t.title + " " + t.artist));
  return (
    <>
      <div className="chips">
        {Object.entries(sectionNames)
          .filter(([k]) =>
            !start
              ? !["tracks", "favorites"].includes(k)
              : start === "lists"
                ? false
                : k !== "lists",
          )
          .map(([k, label]) => (
            <button
              key={k}
              className="pill"
              aria-pressed={section === k}
              onClick={() => {
                open(null);
                setFolder("");
                setSection(k);
              }}
            >
              {tr(label)}
            </button>
          ))}
      </div>
      <div className="shelf" key={section + (key || "")}>
        {section === "stats" ? (
          <Stats {...{ log, byId, launch }} />
        ) : (
          <>
            {group && (
              <div className="group-head">
                <button
                  className="icon muted"
                  aria-label={tr("Назад")}
                  onClick={() => open(null)}
                >
                  <ArrowLeft />
                </button>
                <h3>{group.title}</h3>
                {playlist && !group.smart && (
                  <>
                    <button
                      className="pill"
                      onClick={() => {
                        edit(!editing);
                        rename(group.title);
                        search("");
                        ask(false);
                      }}
                    >
                      {editing ? <Check size={18} /> : <PenLine size={18} />}
                      {editing ? tr("Готово") : tr("Изменить")}
                    </button>
                    <button
                      className="icon"
                      aria-label={tr("Удалить плейлист")}
                      onClick={() => ask(!deleting)}
                    >
                      <Trash2 size={18} />
                    </button>
                  </>
                )}
                {group.items.length > 0 && !editing && (
                  <button
                    className="pill"
                    onClick={() => launch(group.items[0], group)}
                  >
                    <Play size={16} />
                    {tr("Слушать ")}
                  </button>
                )}
              </div>
            )}
            {deleting && (
              <div className="group-head">
                {tr("Удалить плейлист без удаления треков? ")}
                <button
                  className="pill"
                  onClick={() => {
                    setLists(lists.filter((l) => l.key !== key));
                    open(null);
                  }}
                >
                  {tr("Удалить ")}
                </button>
                <button className="pill" onClick={() => ask(false)}>
                  {tr("Отмена ")}
                </button>
              </div>
            )}
            {store && section === "tracks" && (
              <Bulk tracks={subset} {...{ store, notify }} />
            )}
            {playlist && !initial && (
              <PlaylistTools
                {...{
                  lists,
                  setLists,
                  tracks,
                  notify,
                  group,
                  update,
                  folder,
                  setFolder,
                }}
              />
            )}
            {smart && (!group || key === "smart:fav") && (
              <div className="smart-period">
                <b>{tr("Любимые треки")}</b>
                <Period value={period} change={changePeriod} />
              </div>
            )}
            {playlist && !group && initial && (
              <p>
                {tr("Выбери плейлисты для трека «")}
                {initial.title}»
              </p>
            )}
            {playlist && (!group || editing) && (
              <form
                className="group-head"
                onSubmit={
                  group
                    ? (e) => {
                        e.preventDefault();
                        if (name.trim()) update({ title: name.trim() });
                      }
                    : create
                }
              >
                <input
                  aria-label={tr("Название плейлиста")}
                  placeholder={tr("Название плейлиста")}
                  value={name}
                  maxLength={80}
                  onChange={(e) => rename(e.target.value)}
                />
                <button
                  className="pill"
                  disabled={!name.trim() || name.trim() === group?.title}
                >
                  {group ? tr("Переименовать") : tr("Создать")}
                </button>
              </form>
            )}
            <input
              type="search"
              placeholder={
                editing ? tr("Найти трек для добавления") : tr("Поиск")
              }
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {all ? (
              subset.length ? (
                <VirtualRows key={query} items={subset}>
                  {renderRow}
                </VirtualRows>
              ) : (
                <p>
                  {query
                    ? tr("Треки не найдены")
                    : section === "favorites"
                      ? tr("Отмечай любимые треки сердечком")
                      : tr("Добавь музыку в медиатеку")}
                </p>
              )
            ) : section === "history" ? (
              <>
                {history.map((t, i) => {
                  const song = byId.get(t.id);
                  return (
                    <Entry
                      key={t.at + "-" + i}
                      title={t.title}
                      caption={
                        new Date(t.at).toLocaleString(language()) +
                        " · " +
                        (t.artist || tr("Без исполнителя"))
                      }
                      cover={song?.cover}
                      onClick={song && (() => launch(song))}
                    />
                  );
                })}
                {!history.length && <p>{tr("Нет прослушиваний")}</p>}
              </>
            ) : group ? (
              <>
                {subset.length > 0 && (
                  <VirtualRows key={query} items={subset}>
                    {(t) => {
                      const inList = membership.has(t.id);
                      const toggle = () =>
                        update({ ids: toggleTrack(group.ids, t.id) });
                      return (
                        <Entry
                          key={t.id}
                          title={t.title}
                          caption={t.artist || tr("Без исполнителя")}
                          cover={t.cover}
                          onClick={editing ? toggle : () => launch(t, group)}
                        >
                          {playlist &&
                            !group.smart &&
                            (editing ? (
                              <button
                                className="icon"
                                aria-pressed={inList}
                                aria-label={
                                  inList
                                    ? tr("Убрать из плейлиста")
                                    : tr("Добавить в плейлист")
                                }
                                onClick={toggle}
                              >
                                {inList ? <Check /> : <Plus />}
                              </button>
                            ) : (
                              <>
                                <button
                                  className="icon"
                                  aria-label={tr("Выше")}
                                  disabled={group.ids[0] === t.id}
                                  onClick={() => move(t.id, -1)}
                                >
                                  <ArrowUp size={17} />
                                </button>
                                <button
                                  className="icon"
                                  aria-label={tr("Ниже")}
                                  disabled={group.ids.at(-1) === t.id}
                                  onClick={() => move(t.id, 1)}
                                >
                                  <ArrowDown size={17} />
                                </button>
                                <button
                                  className="icon"
                                  aria-label={tr("Убрать из плейлиста")}
                                  onClick={toggle}
                                >
                                  <X size={17} />
                                </button>
                              </>
                            ))}
                        </Entry>
                      );
                    }}
                  </VirtualRows>
                )}
                {!subset.length && (
                  <p>
                    {!tracks.length
                      ? tr("Сначала добавь музыку в медиатеку")
                      : group.smart && !query
                        ? tr("Недостаточно данных для этой подборки")
                        : editing || query
                          ? tr("Треки не найдены")
                          : tr("Нажми «Изменить», чтобы добавить музыку")}
                  </p>
                )}
              </>
            ) : (
              <>
                <GroupRows items={visibleGroups} key={query}>
                  {(g) => (
                    <Entry
                      key={g.key}
                      title={g.title}
                      caption={
                        (g.folder ? "📁 " + g.folder + " · " : "") +
                        (g.smart ? tr("Умный плейлист") + " · " : "") +
                        (g.subtitle ? g.subtitle + " · " : "") +
                        tr("Треков · ") +
                        g.items.length
                      }
                      cover={g.items.find((t) => t.cover)?.cover}
                      icon={
                        playlist
                          ? ListMusic
                          : section === "artists"
                            ? MicVocal
                            : Disc3
                      }
                      onClick={() => open(g.key)}
                    >
                      {!initial && (playlist || section === "albums") && (
                        <button
                          className="icon"
                          aria-label={tr("Закрепить")}
                          aria-pressed={pins.includes(g.key)}
                          onClick={() => setPins(toggleTrack(pins, g.key))}
                        >
                          <Pin size={17} />
                        </button>
                      )}
                      {playlist && initial && (
                        <button
                          className="pill"
                          aria-pressed={g.ids.includes(initial.id)}
                          onClick={() =>
                            setLists(
                              lists.map((l) =>
                                l.key === g.key
                                  ? {
                                      ...l,
                                      ids: toggleTrack(l.ids, initial.id),
                                    }
                                  : l,
                              ),
                            )
                          }
                        >
                          {g.ids.includes(initial.id)
                            ? tr("Добавлено")
                            : tr("Добавить")}
                        </button>
                      )}
                    </Entry>
                  )}
                </GroupRows>
                {!groups.length && (
                  <p>
                    {playlist
                      ? tr("Создай свой первый плейлист")
                      : tr("Добавь музыку, чтобы увидеть медиатеку")}
                  </p>
                )}
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}

export const LibraryView = React.memo(LibraryBrowser);

export function Swatches({ theme, choose }) {
  return (
    <div className="swatches">
      {Object.entries(colors).map(([key, [label, c]]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === theme}
          onClick={() => choose(key)}
        >
          <span
            style={{
              background:
                key === "cover"
                  ? "conic-gradient(#ffae88,#b4aeff,#7be1c3,#ffae88)"
                  : c,
            }}
          >
            {key === theme && <Check />}
          </span>
          {tr(label)}
        </button>
      ))}
    </div>
  );
}
