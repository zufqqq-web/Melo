import React, { useState, useEffect } from "react";
import {
  Music2,
  ListPlus,
  Pencil,
  Trash2,
  RotateCcw,
  Minus,
  Plus,
} from "lucide-react";
import { useCover } from "./useCover";
import { tr } from "./i18n";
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
function Row({ item, active, choose, remove, edit, addTo }) {
  const cover = useCover(item.cover);
  return (
    <div
      className={"row flex items-center gap-3 " + (active ? "selected" : "")}
    >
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
          <b className="block truncate">{item.title}</b>
          <small className="block truncate">
            {item.artist || tr("Неизвестный исполнитель")}
          </small>
        </span>
      </button>
      <small>{item.duration ? clock(item.duration) : ""}</small>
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
        icon={Trash2}
        label={tr("Удалить из медиатеки")}
        onClick={remove}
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

function Backdrop({ cover }) {
  const [layers, setLayers] = useState([cover]);
  useEffect(() => {
    setLayers((old) =>
      old.at(-1) === cover
        ? old
        : [...old.filter((x) => x !== cover).slice(-2), cover],
    );
    const timer = setTimeout(() => setLayers([cover]), 1050);
    return () => clearTimeout(timer);
  }, [cover]);
  return (
    <div className="wash" aria-hidden="true">
      {layers.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className={i === layers.length - 1 ? "visible-layer" : ""}
        />
      ))}
    </div>
  );
}
export { clock, Icon, Row, Offset, Backdrop };
