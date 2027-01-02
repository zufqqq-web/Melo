import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowLeft, ArrowRight, Download, X, AudioLines } from "lucide-react";
import { tr } from "../i18n";
import { insights, periodName, periods, trackingLabel } from "../insights";
import { desktop, saveArchive } from "../desktop";
import { drawCard, slides } from "../wrappedCard";
import "../styles/wrapped.css";
export function Period({ value, change }) {
  return (
    <div className="chips periods">
      {Object.keys(periods).map((p) => (
        <button
          type="button"
          key={p}
          className="pill"
          aria-pressed={value === p}
          onClick={() => change(p)}
        >
          {periodName(p)}
        </button>
      ))}
    </div>
  );
}
export function Wrapped({ log, byId }) {
  const [open, set] = useState(false);
  return (
    <>
      <button className="wrapped-launch" onClick={() => set(true)}>
        <AudioLines />
        Melo Wrapped <ArrowRight />
      </button>
      {open && <Story log={log} byId={byId} close={() => set(false)} />}
    </>
  );
}
function Story({ log, byId, close }) {
  const dialog = useRef(),
    canvas = useRef();
  const [period, change] = useState("all"),
    [index, step] = useState(0),
    [error, fail] = useState(false);
  const stats = useMemo(() => insights(log, byId, period), [log, byId, period]);
  const pages = slides(stats),
    page = pages[index] ?? pages[0];
  const move = (n) => step((index + n + pages.length) % pages.length);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    if (!canvas.current) return;
    const node = canvas.current;
    function draw() {
      drawCard(node, page, period, stats, index, pages.length);
    }
    draw();
    document.fonts.ready.then(() => {
      if (node.isConnected) draw();
    });
  }, [stats, index, period]);
  async function download() {
    fail(false);
    let href;
    try {
      const blob = await new Promise((resolve) =>
        canvas.current.toBlob(resolve, "image/png"),
      );
      href = URL.createObjectURL(blob);
      const name = "Melo-Wrapped-" + period + "-" + (index + 1) + ".png";
      if (desktop) await saveArchive(href, name, "png");
      else {
        const a = document.createElement("a");
        a.href = href;
        a.download = name;
        a.click();
      }
    } catch {
      fail(true);
    } finally {
      if (href) setTimeout(() => URL.revokeObjectURL(href), 1000);
    }
  }
  return (
    <dialog
      className="wrapped"
      aria-label="Melo Wrapped"
      ref={dialog}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
    >
      <div className="wrap-top">
        <Period
          value={period}
          change={(p) => {
            change(p);
            step(0);
            fail(false);
          }}
        />
        <button className="icon" aria-label={tr("Закрыть")} onClick={close}>
          <X />
        </button>
      </div>
      {stats.tracks.length ? (
        <>
          <div className="wrap-slide">
            <button
              className="icon"
              onClick={() => move(-1)}
              aria-label={tr("Назад")}
            >
              <ArrowLeft />
            </button>
            <canvas
              ref={canvas}
              key={period + index}
              width="1080"
              height="1350"
              role="img"
              aria-label={
                page.title +
                " · " +
                page.rows.map((t) => t.title + " " + t.count).join(", ") +
                " · " +
                trackingLabel(stats.durationStartDay)
              }
              onClick={() => move(1)}
            />
            <button
              className="icon"
              onClick={() => move(1)}
              aria-label={tr("Вперёд")}
            >
              <ArrowRight />
            </button>
          </div>
          <div className="wrap-bottom">
            <div className="wrap-dots">
              {pages.map((p, i) => (
                <button
                  key={i}
                  aria-label={p.title}
                  aria-pressed={index === i}
                  onClick={() => step(i)}
                />
              ))}
            </div>
            <button className="pill export-card" onClick={download}>
              <Download size={18} /> PNG
            </button>
          </div>
          {error && <p role="alert">{tr("Не удалось сохранить PNG")}</p>}
        </>
      ) : (
        <p className="wrap-empty">
          {tr("Нет прослушиваний")}
          <br />
          {trackingLabel(stats.durationStartDay)}
        </p>
      )}
    </dialog>
  );
}
