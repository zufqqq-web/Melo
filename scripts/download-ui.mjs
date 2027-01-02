import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { preview } from "vite";

const server = await preview({
  preview: { host: "127.0.0.1", port: 4184, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", console.error);
  await page.route("https://**/*", (route) => route.abort());
  await page.addInitScript(() => {
    window.isTauri = true;
    window.actions = [];
    let managed = false;
    window.__TAURI_INTERNALS__ = {
      metadata: {
        currentWindow: { label: "main" },
        currentWebview: { label: "main" },
      },
      transformCallback: () => 1,
      invoke: async (cmd, args) => {
        if (cmd === "restore_sources") return [];
        if (cmd === "component_status" || cmd === "install_components") {
          let changed = false;
          if (cmd === "install_components") {
            window.actions.push(args.force);
            changed = !managed || args.force;
            managed = true;
          }
          return {
            versions: managed
              ? ["2026.12.12", "9.1", "9.1"]
              : [null, null, null],
            managed,
            changed,
          };
        }
        if (cmd !== "download_track") return null;
        if (args.url !== "https://example.org/test") throw "yt-dlp";
        // Empty MPEG-1 Layer III frames, 128 kbps at 44.1 kHz.
        const bytes = new Uint8Array(417 * 40);
        for (let i = 0; i < bytes.length; i += 417)
          bytes.set([255, 251, 144, 0], i);
        return bytes.buffer;
      },
    };
  });
  await page.goto("http://127.0.0.1:4184");
  const open = page.getByRole("button", { name: "Скачать по ссылке" });
  const link = page.getByLabel("Ссылка на трек");
  const submit = page.getByRole("button", { name: "Скачать", exact: true });
  const title = page
    .locator("dialog.studio")
    .getByLabel("Название", { exact: true });
  await open.click();
  await link.fill("https://example.org/error");
  await page.getByRole("button", { name: "Установить автоматически" }).click();
  await page
    .locator("dialog [role=alert]")
    .getByText(/компоненты/)
    .waitFor();
  for (const action of ["cancel", "edit", "unchanged"]) {
    if (action !== "cancel") await open.click();
    await link.fill("https://example.org/test");
    await submit.click();
    await title.waitFor();
    if (action === "cancel") await page.keyboard.press("Escape");
    else {
      if (action === "edit") await title.fill("Local test");
      await page.locator("dialog .studio-save").click();
    }
    await title.waitFor({ state: "hidden" });
  }
  await page.click("[data-page=settings]");
  const section = page
    .locator("section")
    .filter({
      has: page.getByRole("heading", { name: "Компоненты", exact: true }),
    });
  await section.getByText("2026.12.12").waitFor();
  await section.getByRole("button", { name: "Обновить", exact: true }).click();
  await section.getByText("Установлены последние версии").waitFor();
  await section.getByRole("button", { name: "Переустановить" }).click();
  await section.getByText("Компоненты установлены").waitFor();
  assert.deepEqual(await page.evaluate(() => window.actions), [
    false,
    false,
    true,
  ]);
  await page.reload();
  await open.waitFor();
  const saved = await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("keyval-store");
      req.onsuccess = () => resolve(req.result);
    });
    return new Promise((resolve) => {
      const req = db.transaction("keyval").objectStore("keyval").getAll();
      req.onsuccess = () =>
        resolve(req.result.map((t) => [t.title, t.file.size]));
    });
  });
  assert.deepEqual(saved.sort(), [
    ["Local test", 16680],
    ["Melo", 16680],
  ]);
  console.log(
    "Download dialog, error, cancel, edit, unchanged save and persistence OK",
  );
} finally {
  await browser?.close();
  await server.close();
}
