import { tr } from "../i18n";
import { Icon } from "./PlayerParts";
import { Search, Heart, ListX } from "lucide-react";
import { queueFor } from "../listening";
import { filterTracks } from "../libraryState";
import React, { useState, useLayoutEffect, useRef } from "react";
import { windowRange } from "../libraryState";
export const VirtualRows = React.memo(function VirtualRows({
  items,
  children,
}) {
  const ref = useRef();
  const [top, scroll] = useState(0);
  const [height, resize] = useState(500);
  useLayoutEffect(() => {
    const node = ref.current;
    const observer = new ResizeObserver(() => resize(node.clientHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const [start, end] = windowRange(items.length, top, height + 72);
  return (
    <div
      ref={ref}
      className="virtual-rows"
      onScroll={(e) => scroll(Math.floor(e.currentTarget.scrollTop / 72) * 72)}
    >
      <div style={{ height: items.length * 72 }}>
        <div style={{ transform: "translateY(" + start * 72 + "px)" }}>
          {items.slice(start, end).map(children)}
        </div>
      </div>
    </div>
  );
});

export function QueuePanel({
  q,
  tracks,
  query,
  search,
  fav,
  filter,
  updateQueue,
  open,
  renderQueueRow,
}) {
  const order = React.useMemo(
    () => queueFor(tracks, q.order),
    [tracks, q.order],
  );
  const rows = React.useMemo(
    () => filterTracks(order, query, fav),
    [order, query, fav],
  );
  const scoped = q.custom,
    scopeTitle = q.title || tr("Очередь");
  return (
    <div className="mt-7 flex flex-col min-h-0 gap-3">
      <div className="flex items-center gap-3">
        <Search size={19} />
        <input
          placeholder={tr("Поиск по медиатеке")}
          className="min-w-0 flex-1"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <Icon
          icon={Heart}
          label={tr("Только избранное")}
          fill={fav}
          cls={fav ? "accent" : ""}
          onClick={() => filter(!fav)}
        />
        <Icon
          icon={ListX}
          label={tr("Очистить очередь")}
          disabled={order.length < 2}
          onClick={() => updateQueue("clear")}
        />
      </div>
      {scoped && (
        <div className="scope">
          <b>{scopeTitle}</b>
          <button
            aria-label={tr("Вернуть всю очередь")}
            onClick={() => updateQueue("reset")}
          >
            {tr("Все треки ")}
          </button>
        </div>
      )}
      <div className="queue-scroll">
        {rows.length > 0 && (
          <VirtualRows key={query + fav} items={rows}>
            {renderQueueRow}
          </VirtualRows>
        )}
        {!rows.length && (
          <div className="py-16 text-center opacity-75">
            {tracks.length ? (
              tr("Треки не найдены")
            ) : (
              <button onClick={open}>
                {tr("Перетащите сюда музыку или выберите файлы ")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
