import { tr } from "./i18n.js";
import { periodName, trackingLabel } from "./insights.js";
function duration(seconds) {
  const s = Math.floor(seconds);
  if (!s) return "—";
  return [
    s >= 3600 ? Math.floor(s / 3600) + tr(" ч") : "",
    s >= 60 ? Math.floor((s % 3600) / 60) + tr(" мин") : "",
    s < 3600 ? (s % 60) + tr(" с") : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export function slides(stats) {
  return [
    { title: tr("Время"), rows: [] },
    { title: tr("Топ треков"), rows: stats.tracks },
    { title: tr("Топ исполнителей"), rows: stats.artists },
    { title: tr("Топ альбомов"), rows: stats.albums },
  ].map((p) => ({ ...p, rows: p.rows.slice(0, 5) }));
}
// One local canvas is both the preview and the full-resolution PNG.
export function drawCard(node, page, period, stats, index, total) {
  const ctx = node.getContext("2d"),
    style = getComputedStyle(node);
  const color = (k) => style.getPropertyValue("--" + k).trim();
  const ink = color("ink"),
    accent = color("accent"),
    bg = color("surface"),
    panel = color("panel");
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  gradient.addColorStop(0, bg);
  gradient.addColorStop(1, panel);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1350);
  function text(value, x, y, size, fill = ink, width = 930, weight = 650) {
    ctx.fillStyle = fill;
    let str = String(value);
    ctx.font = weight + " " + size + 'px "Google Sans",sans-serif';
    while (ctx.measureText(str).width > width && size > 34) {
      size -= 2;
      ctx.font = weight + " " + size + 'px "Google Sans",sans-serif';
    }
    if (ctx.measureText(str).width > width) {
      const chars = Array.from(str);
      while (
        chars.length &&
        ctx.measureText(chars.join("") + "…").width > width
      )
        chars.pop();
      str = chars.join("") + "…";
    }
    ctx.fillText(str, x, y);
  }
  function bar(x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  // A stack of elliptical grooves shifts orientation between cards.
  ctx.save();
  ctx.translate(index ? 1000 : 855, index ? 46 : 530);
  ctx.rotate(-0.67 + index * 0.42);
  for (let i = 0; i < 29; i++) {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = index ? 0.24 : 0.72;
    ctx.lineWidth = 4 + i * 0.13;
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      104 + i * 13,
      42 + i * 9,
      Math.sin(i * 0.09) * 0.72,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.restore();
  if (!index) {
    const fade = ctx.createLinearGradient(300, 0, 840, 0);
    fade.addColorStop(0, bg);
    fade.addColorStop(0.5, bg);
    fade.addColorStop(1, "transparent");
    ctx.save();
    ctx.globalAlpha = 0.84;
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.restore();
  }
  [26, 50, 32, 60, 21].forEach((h, i) =>
    bar(72 + i * 14, 96 - h / 2, 9, h, 5, accent),
  );
  text("Melo Wrapped", 163, 112, 48);
  ctx.textAlign = "right";
  text(periodName(period), 1008, 110, 39, ink, 410, 500);
  ctx.textAlign = "left";
  if (!index) {
    text(page.title, 72, 333, 48, accent);
    text(duration(stats.seconds), 68, 473, 128, ink, 530);
    [
      [stats.count, tr("Прослушивания")],
      [stats.tracks.length, tr("Разных треков")],
    ].forEach(([n, label], i) => {
      const x = 72 + 480 * i;
      ctx.globalAlpha = 0.1;
      bar(x, 850, 455, 242, 46, ink);
      ctx.globalAlpha = 1;
      text(n, x + 36, 972, 88, ink, 380);
      text(label, x + 36, 1044, 39, accent, 380, 550);
    });
  } else {
    text(page.title, 70, 295, 84);
    if (!page.rows.length) text(tr("Нет данных"), 72, 570, 60, accent);
    page.rows.forEach((row, i) => {
      const y = 432 + i * 152;
      text("0" + (i + 1), 72, y, 43, accent);
      text(row.title, 174, y, 54, ink, 690);
      if (row.artist) text(row.artist, 175, y + 47, 32, accent, 680, 500);
      ctx.textAlign = "right";
      text(row.count, 1008, y, 54, ink, 134);
      ctx.textAlign = "left";
      ctx.globalAlpha = 0.25;
      bar(175, y + 73, 830, 6, 3, ink);
      ctx.globalAlpha = 1;
      bar(
        175,
        y + 73,
        (830 * row.count) / Math.max(1, page.rows[0].count),
        6,
        3,
        accent,
      );
    });
    ctx.textAlign = "right";
    text(tr("Прослушивания"), 1008, 355, 32, accent);
    ctx.textAlign = "left";
  }
  text(trackingLabel(stats.durationStartDay), 72, 1180, 36, ink, 932, 550);
  if (stats.partial && stats.durationStartDay != null)
    text(
      tr("Неполная история · время учтено частично"),
      72,
      1235,
      32,
      ink,
      932,
      500,
    );
  for (let i = 0; i < total; i++) {
    ctx.globalAlpha = i === index ? 1 : 0.2;
    bar(72 + 238 * i, 1280, 218, 9, 5, accent);
  }
  ctx.globalAlpha = 1;
}
