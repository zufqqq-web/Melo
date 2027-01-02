import { Quality } from "./PlaybackTools";
import React, { useState, useEffect } from "react";
import {
  Music2,
  ListEnd,
  X,
  GripVertical,
  ListPlus,
  Pencil,
  Trash2,
  RotateCcw,
  Minus,
  Plus,
} from "lucide-react";
import { useCover } from "../hooks/useCover";
import { tr } from "../i18n";
const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function Icon({
  icon: I,
  label,
  onClick,
  size = 22,
  cls = "",
  fill = false,
  ...props
}) {
  return (
    <button
      title={label}
      aria-label={label}
      onClick={onClick}
      className={"icon " + cls}
      {...props}
    >
      <I size={size} fill={fill ? "currentColor" : "none"} />
    </button>
  );
}
function Row({
  item,
  active,
  choose,
  remove,
  edit,
  addTo,
  queueEdit,
  playNext,
}) {
  const cover = useCover(item.cover);
  return (
    <div
      data-queue-id={queueEdit ? item.id : undefined}
      onDragOver={(e) => {
        if (
          queueEdit &&
          e.dataTransfer.types.includes("application/x-melo-track")
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.classList.add("drop-target");
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.classList.remove("drop-target");
      }}
      onDrop={(e) => {
        const id = e.dataTransfer.getData("application/x-melo-track");
        if (!queueEdit || !id) return;
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove("drop-target");
        queueEdit("move", id, item.id);
      }}
      className={"row flex items-center gap-3 " + (active ? "selected" : "")}
    >
      {queueEdit && (
        <span
          className="queue-grip"
          title={tr("Перетащить")}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("application/x-melo-track", item.id);
          }}
        >
          <GripVertical size={16} />
        </span>
      )}
      <button
        className="flex flex-1 min-w-0 items-center gap-3 text-left"
        onClick={choose}
      >
        {cover ? (
          <img
            loading="lazy"
            decoding="async"
            src={cover}
            className="size-12 rounded-xl object-cover"
          />
        ) : (
          <Music2 />
        )}
        <span className="min-w-0">
          <b className="block truncate">
            <Quality track={item} compact />
            {item.title}
          </b>
          <small className="block truncate">
            {item.artist || tr("Неизвестный исполнитель")}
          </small>
        </span>
      </button>
      <small>{item.duration ? clock(item.duration) : ""}</small>
      {playNext && !active && (
        <Icon
          icon={ListEnd}
          label={tr("Играть следующим")}
          size={17}
          onClick={playNext}
        />
      )}
      <Icon
        icon={ListPlus}
        label={tr("Добавить в плейлист")}
        size={18}
        onClick={addTo}
      />
      <Icon
        icon={Pencil}
        label={tr("Редактировать трек")}
        onClick={edit}
        size={17}
      />
      <Icon
        icon={queueEdit ? X : Trash2}
        label={
          queueEdit ? tr("Удалить из очереди") : tr("Удалить из медиатеки")
        }
        onClick={queueEdit ? () => queueEdit("remove", item.id) : remove}
        size={18}
      />
    </div>
  );
}

function Offset({ value, change }) {
  const adjust = (ms) => change(Math.max(-10000, Math.min(10000, ms)));
  return (
    <div className="offset">
      <div className="flex items-center justify-between">
        <span>{tr("Смещение текста")}</span>
        <output>
          {value > 0 ? "+" : ""}
          {value}
          {tr(" мс ")}
        </output>
        <Icon
          size={17}
          icon={RotateCcw}
          label={tr("Сбросить смещение")}
          onClick={() => adjust(0)}
        />
      </div>
      <div className="flex items-center gap-2">
        <Icon
          size={18}
          icon={Minus}
          label={tr("Раньше на 50 мс")}
          onClick={() => adjust(value - 50)}
        />
        <input
          aria-label={tr("Смещение текста")}
          type="range"
          min="-10000"
          max="10000"
          step="50"
          value={value}
          style={{ "--p": (value + 10000) / 200 + "%" }}
          onChange={(e) => adjust(+e.target.value)}
        />
        <Icon
          size={18}
          icon={Plus}
          label={tr("Позже на 50 мс")}
          onClick={() => adjust(value + 50)}
        />
      </div>
      <div className="flex justify-between text-xs opacity-75">
        <span>{tr("Раньше")}</span>
        <span>{tr("Позже")}</span>
      </div>
    </div>
  );
}

function Backdrop({ cover, glass, pending }) {
  const [layers, setLayers] = useState([cover]);
  useEffect(() => {
    if (glass && pending) return;
    let live = true,
      timer;
    function reveal(src) {
      if (!live) return;
      setLayers((old) =>
        old.at(-1) === src
          ? old
          : [...old.filter((x) => x !== src).slice(glass ? -1 : -2), src],
      );
      timer = setTimeout(() => setLayers([src]), 1050);
    }
    if (glass) {
      const next = new Image();
      next.src = cover;
      next.decode().then(
        () => reveal(cover),
        () => reveal("/sunset.png"),
      );
    } else reveal(cover);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [cover, glass, pending]);
  return (
    <div className="wash" aria-hidden="true">
      {layers.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className={
            i === layers.length - 1 ? "visible-layer" : glass ? "outgoing" : ""
          }
        />
      ))}
    </div>
  );
}
export { clock, Icon, Row, Offset, Backdrop };
