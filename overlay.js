import { getCurrentWindow } from "@tauri-apps/api/window";
import { tr } from "./i18n";
import "./overlay.css";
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
  if (line.textContent !== data.text) line.textContent = data.text;
  if (next.textContent !== data.next) next.textContent = data.next;
  line.style.setProperty("--end", data.fill + "%");
};
window.addEventListener("pagehide", () =>
  channel.postMessage({ closed: true }),
);
channel.postMessage({ ready: true });
