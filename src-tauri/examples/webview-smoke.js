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
    // Open before lyrics search so its lazy stylesheet cannot mask regressions.
    el("header .collection").click();
    const pack = await find(() => el("dialog.pack[open]"));
    await Promise.all(
      pack.getAnimations().map((animation) => animation.finished),
    );
    const rect = pack.getBoundingClientRect();
    const filters = pack.querySelectorAll(".filters button");
    result.collection =
      Math.abs(rect.left + rect.width / 2 - innerWidth / 2) < 2 &&
      Math.abs(rect.top + rect.height / 2 - innerHeight / 2) < 2 &&
      parseFloat(
        getComputedStyle(pack.querySelector(".finder-content")).paddingLeft,
      ) > 0 &&
      getComputedStyle(filters[0]).backgroundColor !==
        getComputedStyle(filters[1]).backgroundColor;
    filters[1].click();
    await find(() => filters[1].getAttribute("aria-pressed") === "true");
    pack.querySelector('[aria-label="Закрыть"]').click();
    await find(() => !pack.open);
    el('[title="Ещё"]').click();
    const about = await find(() =>
      Array.from(document.querySelectorAll(".menu button")).find((b) =>
        b.innerText.includes("О приложении"),
      ),
    );
    about.click();
    const dialog = await find(() => el("dialog.about[open]"));
    const version =
      await window.__TAURI_INTERNALS__.invoke("plugin:app|version");
    result.about =
      dialog.innerText.includes("Версия " + version) &&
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
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(field, value);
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
    const faces = await document.fonts.load(
      '600 24px "Google Sans"',
      "Melo Музыка",
    );
    result.googleSans =
      faces.length >= 2 &&
      faces.every((face) => face.status === "loaded") &&
      [el(".current"), el(".meta h1")].every((node) =>
        getComputedStyle(node).fontFamily.startsWith('"Google Sans"'),
      );
    if (!el(".meta .accent")) el(".meta .icon").click();
    await delay(350);
    result.saved = (
      await window.__TAURI_INTERNALS__.invoke("load_preferences")
    ).favorites.length;
    const click = async (selector) => (await find(() => el(selector))).click();
    const button = async (label) =>
      (
        await find(() =>
          Array.from(document.querySelectorAll("dialog.sheet button")).find(
            (b) => b.textContent.trim() === label,
          ),
        )
      ).click();
    const close = async () => {
      await click('.sheet [aria-label="Закрыть"]');
      await find(() => !el("dialog.sheet"));
    };
    await click('[title="Оформление"]');
    await button("Мята");
    await button("Справа");
    await close();
    await find(() => el('[data-align="right"]'));
    result.design = getComputedStyle(el(".current")).textAlign === "right";
    await click('[title="Оформление"]');
    await button("По обложке");
    await button("Авто");
    await close();
    await click('[title="Эквалайзер"]');
    await button("Бас");
    await find(() => el(".equalizer input")?.value === "6");
    result.eq = document.querySelectorAll(".equalizer input").length === 7;
    await button("Ровный");
    await close();
    await a.play();
    await delay(1450);
    a.pause();
    await click('[title="Медиатека"]');
    await button("История");
    await find(() => el(".shelf .entry"));
    await button("Статистика");
    await find(() => el(".metrics"));
    await button("Альбомы");
    await click(".shelf .entry button");
    await find(() => el(".group-head"));
    await button("Плейлисты");
    const name = await find(() => el('[aria-label="Название плейлиста"]'));
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(name, "Тест Melo");
    name.dispatchEvent(new Event("input", { bubbles: true }));
    await button("Создать");
    await click('.sheet [aria-label="Добавить в плейлист"]');
    await button("Готово");
    await button("Слушать");
    await find(() => el(".scope"));
    result.library = el(".scope").textContent.includes("Тест Melo");
    await click('[aria-label="Вернуть всю очередь"]');
    await click('[title="Мини-плеер"]');
    await find(() => el(".mini-shell"));
    await delay(500);
    result.mini =
      innerWidth < 600 &&
      el(".controls").getBoundingClientRect().bottom <= innerHeight;
    await click('[title="Вернуть окно"]');
    await find(() => !el(".mini-shell") && innerWidth >= 830);
    a.pause();
    const api = window.meloSmokeOffline
      ? null
      : await fetch(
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
      result.collection &&
      result.queue &&
      result.library &&
      result.eq &&
      result.design &&
      result.mini &&
      (window.meloSmokeOffline || api.ok);
  } catch (e) {
    result.error = String(e);
    result.state = document.body.innerText.slice(-160);
  }
  await window.__TAURI_INTERNALS__.invoke("finish", { result });
})();
