import { getCurrentWindow } from "@tauri-apps/api/window";
import { tr } from "./i18n";
import "./styles/overlay.css";
const channel = new BroadcastChannel("melo.desktop.lyrics");
const line = document.querySelector("#line"),
  next = document.querySelector("#next"),
  close = document.querySelector("#close");
close.title = tr("Закрыть");
close.onclick = () => getCurrentWindow().close();
channel.onmessage = ({ data }) => {
  if (data.close) {
    getCurrentWindow().close();
    return;
  }
  if (typeof data.text !== "string") return;
  const p = data.options || {};
  line.style.filter = data.glow
    ? "drop-shadow(0 0 7px color-mix(in srgb, var(--fill) 50%, transparent))"
    : "none";
  line.style.fontFamily = p.font || "Segoe UI";
  if (p.size) line.style.fontSize = p.size + "px";
  line.style.setProperty("--fill", p.color || "white");
  if (p.alpha != null)
    document.querySelector("main").style.background =
      "rgb(22 19 27 / " + p.alpha + "%)";
  next.hidden = !data.next;
  if (line.textContent !== data.text) line.textContent = data.text;
  if (next.textContent !== data.next) next.textContent = data.next;
  line.style.setProperty("--end", data.fill + "%");
};
window.addEventListener("pagehide", () =>
  channel.postMessage({ closed: true }),
);
channel.postMessage({ ready: true });
