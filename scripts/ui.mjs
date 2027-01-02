// Run after npm run build with playwright-core and Microsoft Edge installed.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { preview } from "vite";
const server = await preview({
  preview: { port: 4183, host: "127.0.0.1", strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const { p, errors } = await openLibrary(browser);
  await p.click("[data-page=settings]");
  await p.click(".customize summary");
  const bg = p.locator(".customize select").first();
  assert.equal(await bg.inputValue(), "gradient");
  const glow = p.getByRole("switch", { name: "Свечение текста" });
  await glow.click();
  await p.click('[data-scheme-choice="light"]');
  assert.equal(await bg.inputValue(), "auto");
  assert.equal(await glow.getAttribute("aria-checked"), "true");
  await bg.selectOption("solid");
  await p.click('[data-style-choice="glass"]');
  assert.equal(await bg.inputValue(), "auto");
  await p.click('[data-style-choice="material"]');
  await p.click('[data-scheme-choice="auto"]');
  assert.equal(await bg.inputValue(), "gradient");
  await p.emulateMedia({ colorScheme: "light" });
  await p.waitForSelector('.shell[data-scheme="light"]');
  assert.equal(await bg.inputValue(), "solid");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.waitForSelector('.shell[data-scheme="dark"][data-glow="false"]');
  await p.reload();
  await p.click(".song-info button");
  const line = p.locator(".lyrics .current");
  await line.waitFor();
  assert.equal(await line.evaluate((e) => getComputedStyle(e).filter), "none");
  await p.click('.side-tools [aria-label="Ещё"]');
  const chooser = p.waitForEvent("filechooser");
  await p.click('.menu button:has-text("Загрузить .lrc")');
  await (
    await chooser
  ).setFiles({
    name: "Intro.lrc",
    mimeType: "text/plain",
    buffer: Buffer.from("[00:00.00]Updated B"),
  });
  await p.waitForSelector(".lyrics .current:has-text('Updated B')");
  await p.click("[data-back]");
  await p.click("[data-page=settings]");
  await glow.click();
  await p.selectOption(".audio-settings select", "sweep");
  await p.click(".song-info button");
  await p.waitForSelector(".lyric-sweep");
  assert.match(
    await line.evaluate((e) => getComputedStyle(e).filter),
    /drop-shadow/,
  );
  await p.reload();
  await p.waitForSelector(".shell[data-glow=true]");
  const saved = await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("keyval-store");
      req.onsuccess = () => resolve(req.result);
    });
    const rows = db.transaction("keyval").objectStore("keyval").getAll();
    return new Promise((resolve) => {
      rows.onsuccess = () => resolve(rows.result.map((t) => t.lrc));
    });
  });
  assert.deepEqual(saved, ["[00:00.00]original a", "[00:00.00]Updated B"]);
  // Exercise real image extraction, including Material's neutral fallback.
  for (const [color, profile] of [
    ["#82e3c7", "mint"],
    ["#ff3388", "rose"],
    ["#888888", "cover"],
  ]) {
    await p.evaluate(async (color) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 64, 64);
      const cover = await new Promise((done) => canvas.toBlob(done));
      const db = await new Promise((resolve) => {
        const req = indexedDB.open("keyval-store");
        req.onsuccess = () => resolve(req.result);
      });
      const tx = db.transaction("keyval", "readwrite");
      const rows = tx.objectStore("keyval");
      const req = rows.get("b");
      req.onsuccess = () => rows.put({ ...req.result, cover }, "b");
      await new Promise((resolve) => {
        tx.oncomplete = resolve;
      });
      db.close();
      const d = JSON.parse(localStorage.getItem("melo.design"));
      d.studio["material-dark-mint"] = { bg: "solid", glow: false };
      d.studio["material-dark-rose"] = { bg: "auto", glow: true };
      localStorage.setItem("melo.design", JSON.stringify(d));
    }, color);
    await p.reload();
    await p.waitForSelector(
      '.shell[data-palette="cover"][data-profile="' + profile + '"]',
    );
    await p.click("[data-page=settings]");
    await p.click(".customize summary");
    assert.equal(
      await bg.inputValue(),
      { mint: "solid", rose: "auto", cover: "gradient" }[profile],
    );
    if (profile === "mint") {
      await glow.click();
      await p.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("melo.design")).studio[
            "material-dark-mint"
          ].glow === true,
      );
    }
  }
  console.log("Cover art selects mint, rose and neutral profiles OK");
  // A track theme must follow the current song across every section.
  await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open("keyval-store");
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction("keyval", "readwrite");
    const rows = tx.objectStore("keyval");
    const request = rows.get("b");
    request.onsuccess = () =>
      rows.put(
        {
          ...request.result,
          visual: { theme: "mint", mode: "dark" },
          lrc: Array.from(
            { length: 16 },
            (_, i) => "[00:" + String(i).padStart(2, "0") + ".00]Line " + i,
          ).join("\n"),
        },
        "b",
      );
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
    const d = JSON.parse(localStorage.getItem("melo.design"));
    localStorage.setItem(
      "melo.design",
      JSON.stringify({ ...d, theme: "sunset", mode: "dark" }),
    );
  });
  await p.reload();
  const mint = async () => {
    await p.waitForSelector('.shell[data-palette="mint"]');
    assert.equal(
      await p
        .locator(".shell")
        .evaluate((e) => e.style.getPropertyValue("--accent")),
      "#82e3c7",
    );
  };
  await mint();
  await p.click("[data-page=library]");
  await p.click(".song-info button");
  await mint();
  await p.click('[aria-label="Ещё"]');
  await p.click('.menu button:has-text("Настройки текста")');
  const sheet = p.locator("dialog.sheet[open]");
  await sheet.getByLabel("Видимые строки").fill("3");
  await sheet.getByLabel("Интервал между строками").fill("32");
  await sheet.getByLabel("Размер текста").fill("125");
  await sheet.getByLabel("Высота строки").fill("145");
  await p.keyboard.press("Escape");
  await line.waitFor();
  const visible = p.locator(".lyrics button:visible");
  assert.equal(await visible.count(), 3);
  assert.equal(
    await line.evaluate((el) => getComputedStyle(el).paddingTop),
    "16px",
  );
  assert.ok(
    await p
      .locator("main > .player")
      .evaluate(
        (el) =>
          parseFloat(getComputedStyle(el).right) > 0 &&
          el.getBoundingClientRect().left > 0,
      ),
  );
  await p.click("[data-back]");
  await mint();
  for (const section of ["lists", "home", "settings"]) {
    await p.click("[data-page=" + section + "]");
    await mint();
  }
  await p.getByRole("button", { name: "Общая тема", exact: true }).click();
  await p.waitForSelector('.shell[data-palette="sunset"]');
  await p.click("[data-page=library]");
  await mint();
  await p.reload();
  await mint();
  await p.click(".song-info button");
  await line.waitFor();
  assert.equal(await visible.count(), 3);
  await p.click("[data-back]");
  await p.click("[data-page=settings]");
  await p.getByLabel("Видимые строки").fill("1");
  await p.click(".song-info button");
  await line.waitFor();
  assert.equal(await visible.count(), 1);
  await p.locator(".lyrics").hover();
  await p.mouse.wheel(0, 290);
  await p.click(".sync-back");
  await line.waitFor();
  await p.click("[data-back]");
  console.log(
    "Mint override, navigation, lyrics layout, manual scroll and reload OK",
  );
  await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open("keyval-store");
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction("keyval", "readwrite");
    const rows = tx.objectStore("keyval");
    const request = rows.get("b");
    request.onsuccess = () =>
      rows.put(
        {
          ...request.result,
          selectedLyrics: { plain: "First\nSecond\nThird\nLast" },
        },
        "b",
      );
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
  });
  await p.setViewportSize({ width: 840, height: 650 });
  await p.reload();
  await mint();
  await p.click(".song-info button");
  await p.waitForSelector(".lyrics.plain > div:visible");
  const plain = p.locator(".lyrics.plain > div:visible");
  assert.equal(await plain.innerText(), "First");
  await p.locator(".lyrics.plain").evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await p.waitForFunction(() =>
    [...document.querySelectorAll(".plain > div")].some(
      (el) =>
        el.textContent === "Last" &&
        getComputedStyle(el).visibility === "visible",
    ),
  );
  assert.equal(await plain.innerText(), "Last");
  assert.ok(
    await p
      .locator(".player")
      .evaluate((el) => el.getBoundingClientRect().left > 0),
  );
  await p.setViewportSize({ width: 1100, height: 760 });
  // Keep the active file small and use synthetic metadata for a large library.
  await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("keyval-store");
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction("keyval", "readwrite");
    const rows = tx.objectStore("keyval");
    const { file } = await new Promise((resolve) => {
      const request = rows.get("b");
      request.onsuccess = () => resolve(request.result);
    });
    for (let i = 2; i < 10000; i++) {
      const id = "t" + String(i).padStart(5, "0");
      rows.put(
        {
          id,
          title: "Bench " + i,
          artist: "Artist " + (i % 25),
          album: "Album " + (i % 250),
          order: i,
          file,
          duration: 90,
        },
        id,
      );
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
  });
  const start = Date.now();
  await p.reload();
  await p.waitForFunction(
    () => JSON.parse(localStorage.getItem("melo.queue")).order.length === 10000,
  );
  await p.click("[data-page=library]");
  const rows = p.locator(".shelf .virtual-rows").first();
  await rows.waitFor();
  const mounted = await rows.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    return el.firstChild.firstChild.childElementCount;
  });
  assert.ok(mounted > 0 && mounted < 50);
  await p.waitForSelector(".shelf .virtual-rows:has-text('Bench 9999')");
  const elapsed = Date.now() - start;
  await p.fill('.shelf input[type="search"]', "Bench 4242");
  await p.waitForSelector(".shelf:has-text('Bench 4242')");
  console.log({
    tracks: 10000,
    mounted,
    reloadAndScrollMs: elapsed,
    searchMs: Date.now() - start - elapsed,
  });
  assert.deepEqual(errors, []);
  console.log(
    "Edge: corrupted session, migration, appearance isolation, system switching, glow, duplicate LRC and reload OK",
  );
  for (const [name, profile, color] of [
    ["Закат", "sunset", "#ff8000"],
    ["Мята", "mint", "#00ff80"],
    ["Небо", "sky", "#0000ff"],
    ["Ирис", "iris", "#8000ff"],
    ["Пион", "rose", "#ff4081"],
  ])
    await checkCoverSettings(browser, name, profile, color);
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}

async function openLibrary(browser) {
  const p = await browser.newPage({
    colorScheme: "dark",
    viewport: { width: 1100, height: 760 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.setDefaultTimeout(8000);
  await p.route("https://**/*", (r) => r.abort());
  await p.goto("http://127.0.0.1:4183");
  await p.waitForSelector(".shell");
  await p.evaluate(async () => {
    localStorage.setItem("melo.position", "{");
    localStorage.setItem("melo.queue", "{");
    localStorage.setItem(
      "melo.preferences",
      JSON.stringify({ current: "b", volume: 0.6 }),
    );
    localStorage.setItem(
      "melo.design",
      JSON.stringify({
        theme: "cover",
        scale: 105,
        studio: { cover: { bg: "gradient" } },
      }),
    );
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("keyval-store");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction("keyval", "readwrite");
    const rows = tx.objectStore("keyval");
    const bytes = new Uint8Array(16044);
    const view = new DataView(bytes.buffer);
    for (const [pos, str] of [
      [0, "RIFF"],
      [8, "WAVEfmt "],
      [36, "data"],
    ])
      bytes.set(new TextEncoder().encode(str), pos);
    for (const [pos, val] of [
      [4, 16036],
      [16, 16],
      [24, 8000],
      [28, 16000],
      [40, 16000],
    ])
      view.setUint32(pos, val, true);
    for (const [pos, val] of [
      [20, 1],
      [22, 1],
      [32, 2],
      [34, 16],
    ])
      view.setUint16(pos, val, true);
    const file = new File([bytes], "Intro.wav", { type: "audio/wav" });
    for (const id of ["a", "b"])
      rows.put(
        {
          id,
          title: "Intro " + id,
          artist: "Test",
          duration: 1,
          file,
          lrc: "[00:00.00]original " + id,
        },
        id,
      );
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
  });
  await p.reload();
  await p.waitForSelector(".song-info:has-text('Intro b')");
  await p.waitForFunction(
    () =>
      localStorage.getItem("melo.queue.invalid") === "{" &&
      JSON.parse(localStorage.getItem("melo.queue")).current === "b",
  );
  return { p, errors };
}

async function checkCoverSettings(browser, name, profile, color) {
  const { p, errors } = await openLibrary(browser);
  await p.evaluate(async (target) => {
    const db = await new Promise((done) => {
      const r = indexedDB.open("keyval-store");
      r.onsuccess = () => done(r.result);
    });
    for (const [id, color] of [
      ["a", target],
      ["b", "#888888"],
    ]) {
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      const ctx = c.getContext("2d");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 32, 32);
      const cover = await new Promise((resolve) => c.toBlob(resolve));
      const tx = db.transaction("keyval", "readwrite"),
        rows = tx.objectStore("keyval"),
        req = rows.get(id);
      req.onsuccess = () => rows.put({ ...req.result, cover }, id);
      await new Promise((resolve) => (tx.oncomplete = resolve));
    }
    db.close();
    localStorage.setItem(
      "melo.design",
      JSON.stringify({
        theme: "cover",
        profileVersion: 1,
        studio: {},
      }),
    );
  }, color);
  await p.reload();

  await p.waitForSelector(".shell[data-profile=cover]");
  await p.click("[data-page=settings]");
  const select = (name) =>
    p.locator(".swatches").getByRole("button", { name, exact: true }).click();
  await select(name);
  await p.click(".customize summary");
  await p.getByLabel("Фон этой палитры").selectOption("gradient");
  await p.getByLabel("Цвет фона", { exact: true }).fill("#125abc");
  await p.getByLabel("Второй цвет").fill("#242358");
  await p.getByLabel("Заливка текста").fill("#dacafa");
  await p.getByLabel("Шрифт текста").selectOption("Georgia");
  await p.getByLabel("Размер текста", { exact: true }).fill("125");
  const look = () =>
    p.locator(".shell").evaluate((el) => ({
      profile: el.dataset.profile,
      gradient: el.querySelector(".custom-wall")?.style.backgroundImage,
      text: el.style.getPropertyValue("--fill-color"),
      font: el.style.getPropertyValue("--verse-font"),
      size: el.style.getPropertyValue("--text-scale"),
    }));
  const expected = await look();

  assert.equal(expected.profile, profile);
  assert.match(expected.gradient, /linear-gradient/);
  assert.equal(expected.text, "#dacafa");
  assert.match(expected.font, /Georgia/);
  assert.equal(expected.size, "1.25");
  await select("По обложке");
  await p.waitForSelector(".shell[data-profile=cover]");
  await p.click("[data-page=library]");
  await p.click('.shelf .virtual-rows button:has-text("Intro a")');
  await p.waitForSelector(
    ".shell[data-palette=cover]:not([data-profile=cover])",
  );
  const actual = await look();

  assert.deepEqual(actual, expected);
  assert.deepEqual(errors, []);
  await p.close();
  console.log(
    profile,
    "cover reuses the exact manual gradient, text color, font and scale",
  );
}
