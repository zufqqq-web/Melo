(async () => {
  const result = {};
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const find = async (fn) => {
    for (let i = 0; i < 100; i++) {
      const v = fn();
      if (v) return v;
      await delay(80);
    }
    throw Error(String(fn));
  };
  const el = (s) => document.querySelector(s);
  try {
    await find(() => el(".play"));
    await delay(700);
    const a = el("audio");
    result.restored = !!a.src;
    el('[title="Ещё"]').click();
    const about = await find(() => Array.from(document.querySelectorAll(".menu button"))
      .find((b) => b.innerText.includes("О приложении")));
    about.click();
    const dialog = await find(() => el("dialog.about[open]"));
    const version = await window.__TAURI_INTERNALS__.invoke("plugin:app|version");
    result.about = dialog.innerText.includes("Версия " + version) &&
      dialog.innerText.includes("Обновить из файла") &&
      dialog.scrollWidth <= dialog.clientWidth;
    dialog.querySelector('[aria-label="Закрыть"]').click();
    await find(() => !dialog.open);
    {
      el('[title="Ещё"]').click();
      const refresh = await find(() =>
        Array.from(document.querySelectorAll(".menu button")).find((b) =>
          b.innerText.includes("Обновить папки"),
        ),
      );
      refresh.click();
      await find(() => document.body.innerText.includes("Добавлено треков"));
    }
    await find(() => a.src && a.readyState >= 1);
    result.duration = a.duration;
    result.asset =
      a.src.startsWith("http://asset.localhost") || a.src.startsWith("asset:");
    const response = await fetch(a.src, { headers: { Range: "bytes=32-63" } });
    result.range = response.status;
    result.bytes = (await response.arrayBuffer()).byteLength;
    result.cover = el(".art img").naturalWidth;
    a.muted = true;
    await a.play();
    a.currentTime = 1.2;
    await delay(550);
    result.playing = a.currentTime > 1.2;
    result.lyrics = el(".current")?.innerText;
    el(".tabs button:last-child").click();
    await find(() => el(".row.selected"));
    const field = el('[placeholder="Поиск по медиатеке"]');
    const setQuery = (value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    setQuery("unmatched-smoke-query");
    await find(() => !el(".row"));
    setQuery("");
    await find(() => el(".row.selected"));
    result.queue = true;
    el(".tabs button:first-child").click();
    await find(() => el(".current")?.innerText === "Second");
    a.pause();
    const faces = await document.fonts.load('600 24px "Google Sans"', "Melo Музыка");
    result.googleSans =
      faces.length >= 2 && faces.every((face) => face.status === "loaded") &&
      [el(".current"), el(".meta h1")].every((node) =>
        getComputedStyle(node).fontFamily.startsWith('"Google Sans"'),
      );
    if (!el(".meta .accent")) el(".meta .icon").click();
    await delay(350);
    result.saved = (
      await window.__TAURI_INTERNALS__.invoke("load_preferences")
    ).favorites.length;
    const api = window.meloSmokeOffline ? null : await fetch(
      "https://lrclib.net/api/search?track_name=MeloWebviewTest987321NoTrack",
      {
        headers: { "Lrclib-Client": "Melo v1.0 (" + location.origin + ")" },
        signal: AbortSignal.timeout(14000),
      },
    );
    result.lrclib = api?.status ?? "skipped";
    result.ok =
      result.range === 206 &&
      result.bytes === 32 &&
      result.asset &&
      result.cover === 32 &&
      result.duration === 20 &&
      result.playing &&
      result.lyrics === "Second" &&
      result.googleSans &&
      result.saved === 1 &&
      result.about &&
      result.queue &&
      (window.meloSmokeOffline || api.ok);
  } catch (e) {
    result.error = String(e);
    result.state = document.body.innerText.slice(-160);
  }
  await window.__TAURI_INTERNALS__.invoke("finish", { result });
})();
