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
    const f11 = () =>
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "F11",
          code: "F11",
          bubbles: true,
          cancelable: true,
        }),
      );
    const fullscreen = () =>
      window.__TAURI_INTERNALS__.invoke("plugin:window|is_fullscreen");
    f11();
    await delay(500);
    result.fullscreen = await fullscreen();
    f11();
    await delay(500);
    result.f11 = result.fullscreen && !(await fullscreen());

    result.restored = !!a.src;
    const checkpoint = sessionStorage.getItem("smoke-restore");
    if (checkpoint) {
      sessionStorage.removeItem("smoke-restore");
      Object.assign(result, JSON.parse(checkpoint));
      result.recovery =
        !!a.src &&
        localStorage.getItem("melo.design") === result.expectedDesign;
      delete result.expectedDesign;
      result.restoredInterface =
        document.documentElement.lang === "en" &&
        !!el('.shell[data-scheme="light"]');
      result.ok =
        result.ok &&
        result.recovery &&
        result.restoredInterface &&
        document.documentElement.dataset.theme === "glass";
      el('[data-page="settings"]').click();
      const select = await find(() => el(".interface-settings select"));
      select.value = "ru";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      el('[data-style-choice="material"]').click();
      await find(() => document.documentElement.dataset.theme === "material");
      el('[data-scheme-choice="dark"]').click();
      await find(
        () =>
          document.documentElement.lang === "ru" &&
          JSON.parse(localStorage.getItem("melo.design")).mode === "dark",
      );

      await window.__TAURI_INTERNALS__.invoke("finish", { result });
      return;
    }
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
    const dock = async (page) => {
      (await find(() => el('[data-page="' + page + '"]'))).click();
      await find(() => el('[data-page="' + page + '"][aria-current]'));
    };
    result.layout =
      el(".now").getBoundingClientRect().bottom <= innerHeight + 1 &&
      el(".hero").clientWidth > 400 &&
      el(".workspace").scrollWidth <= el(".workspace").clientWidth;
    await dock("library");
    await dock("settings");
    await find(() => el(".backup"));
    if (a.src) {
      const save = await find(() => el(".backup button:not(:disabled)"));
      save.click();
      await find(() => el(".backup").innerText.includes("Последняя копия"));
      result.backup = true;
    }

    await find(
      () =>
        el(".dock [aria-current] span").offsetWidth > 40 &&
        Math.abs(
          el(".dock i").getBoundingClientRect().left -
            el(".dock [aria-current]").getBoundingClientRect().left,
        ) < 1,
    );
    result.floating =
      el(".now").getBoundingClientRect().bottom < innerHeight - 8 &&
      el(".now").getBoundingClientRect().left > 10;
    const about = await find(() =>
      Array.from(document.querySelectorAll(".preferences button")).find((b) =>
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
      const refresh = await find(() =>
        Array.from(document.querySelectorAll(".preferences button")).find((b) =>
          b.innerText.includes("Обновить папки"),
        ),
      );
      refresh.click();
      await find(() => document.body.innerText.includes("Добавлено треков"));
    }
    await dock("home");
    el(".song-info button").click();
    await find(() => el("main .play"));
    el('[title="Ещё"]').click();
    await find(() => el(".menu"));
    result.clean =
      !el("header .collection,header .add-music,header .folder,header .dock") &&
      !/Обнов|О приложении|Свернуть/.test(el(".menu").innerText);
    el('[title="Ещё"]').click();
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
    await find(
      () => a.currentTime > 1.2 && el(".current")?.innerText === "Second",
    );
    const spectrum = await find(() => el("canvas.spectrum"));
    if (
      getComputedStyle(spectrum).pointerEvents !== "none" ||
      getComputedStyle(spectrum).position !== "fixed" ||
      !spectrum.width
    )
      throw Error("Spectrum must stay behind the player");
    result.spectrum = true;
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
          Array.from(
            document.querySelectorAll("dialog.sheet button,.desk button"),
          ).find((b) => b.textContent.trim() === label),
        )
      ).click();
    await click("[data-back]");
    await dock("settings");
    await click('[data-style-choice="material"]');
    await find(() => document.documentElement.dataset.theme === "material");
    await click('[data-style-choice="glass"]');
    await find(
      () =>
        el(".glass-filter") &&
        getComputedStyle(el(".dock")).backdropFilter.includes(
          "melo-lens-dock",
        ) &&
        getComputedStyle(el(".now")).backdropFilter.includes("melo-lens-bar"),
    );
    const invoke = window.__TAURI_INTERNALS__.invoke;
    await invoke("windows_options", { tray: true, keys: false });
    await invoke("windows_options", { tray: false, keys: false });
    result.tray = true;
    try {
      await invoke("now_playing", {
        title: "Melo test",
        artist: "Test",
        playing: false,
      });
      result.smtc = true;
    } catch (error) {
      result.smtc = String(error);
    }

    const rpc = await find(() => el(".discord-settings button"));
    if (rpc.getAttribute("aria-checked") !== "false" || !a.paused)
      throw Error("Discord default");
    rpc.click();
    await find(() => rpc.getAttribute("aria-checked") === "true");
    await delay(300);
    rpc.click();
    await find(() => rpc.getAttribute("aria-checked") === "false");
    result.rpcSwitch = true;
    const actual = await invoke("audio_output");
    result.outputDetected = !!actual?.id;
    const emitDevice = (payload) =>
      invoke("plugin:event|emit", { event: "audio-output", payload });
    const headphones = { id: "smoke-headphones", name: "Smoke headset" };
    await emitDevice(headphones);
    await find(
      () => el(".device-profiles strong")?.innerText === headphones.name,
    );
    if (
      el(".device-profiles [role=switch]").getAttribute("aria-checked") ===
      "false"
    )
      await click(".device-profiles [role=switch]");
    if (!el(".device-profiles input")) await click(".device-profiles .pill");
    const delayInput = await find(() => el(".device-profiles input"));
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(delayInput, "230");
    delayInput.dispatchEvent(new Event("input", { bubbles: true }));
    await find(() => delayInput.value === "230");
    const correction = await find(() =>
      el(".track-correction input[type=range]"),
    );
    const inputValue = (item, v) => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(item, String(v));
      item.dispatchEvent(new Event("input", { bubbles: true }));
    };
    inputValue(correction, 150);
    await find(() => el(".track-correction").innerText.includes("380"));
    await button("Бас");
    await find(() => el(".equalizer input").value === "6");
    await emitDevice(null);
    await find(
      () =>
        !el(".device-profiles input") && el(".equalizer input").value === "0",
    );
    await emitDevice(headphones);
    await find(
      () =>
        el(".device-profiles input")?.value === "230" &&
        el(".equalizer input").value === "6",
    );
    await find(() => el(".track-correction input[type=range]").value === "150");
    inputValue(el(".track-correction input[type=range]"), 0);
    await click(".choose-offset summary");
    const filter = el(".choose-offset input");
    inputValue(filter, "Якорь");
    await find(() => el(".choose-offset button:nth-of-type(2)"));
    await click(".choose-offset button:nth-of-type(2)");
    await find(() => el(".track-correction small").innerText.includes("Якорь"));
    inputValue(el(".track-correction input[type=range]"), -250);
    await find(() => el(".track-correction").innerText.includes("-20"));
    await click(".choose-offset summary");
    await click(".choose-offset button");
    await find(() => el(".track-correction input[type=range]").value === "0");
    result.profileCorrection = true;
    const style = el(".audio-settings select");
    style.value = "sweep";
    style.dispatchEvent(new Event("change", { bubbles: true }));
    await delay(90);
    const channel = new BroadcastChannel("melo.smoke.overlay");
    let message;
    channel.onmessage = (e) => (message = e.data);
    a.currentTime = 1.12;
    await delay(120);
    await click(".audio-settings button[role=switch]:nth-of-type(2)");
    await find(() => message === "First");
    await click(".audio-settings button[role=switch]:nth-of-type(2)");
    channel.close();
    result.overlay = true;
    await click(".playback-settings [role=switch]");
    await delay(120);
    a.currentTime = 1.12;
    await click(".song-info button");
    await find(() => el(".current")?.innerText === "First");
    await find(() => el(".lyric-sweep") && el(".wave-shape rect"));
    result.sweepAndWaveform = true;
    await emitDevice(null);
    await find(() => el(".current")?.innerText === "Second");
    await emitDevice(headphones);
    await find(() => el(".current")?.innerText === "First");
    await click("[data-back]");
    await find(() => el(".device-profiles input"));

    const currentStyle = el(".audio-settings select");
    currentStyle.value = "words";
    currentStyle.dispatchEvent(new Event("change", { bubbles: true }));
    await delay(80);
    await click(".playback-settings [role=switch]");
    await click(".device-profiles .pill");
    await find(() => !el(".device-profiles input"));
    await emitDevice(actual);
    result.profiles = true;
    if (!el(".snow-options")) await click(".snow-toggle");
    await click('[data-snow-style="pixel"]');
    const snowCanvas = await find(() => el(".pixel-winter canvas"));
    await find(
      () =>
        snowCanvas.width ===
        Math.round(
          innerWidth * Math.min(1, 1920 / innerWidth, 1200 / innerHeight),
        ),
    );
    if (el(".snow") || getComputedStyle(snowCanvas).pointerEvents !== "none")
      throw Error("Snow layering");
    await click('[data-snow-style="classic"]');
    await find(() => el(".snow") && !el(".pixel-winter"));
    await click(".snow-toggle");
    await find(() => !el(".snow") && !el(".pixel-winter"));
    result.pixelSnow = true;
    const storedPalette = () => {
      const d=JSON.parse(localStorage.getItem("melo.design"));
      return d.studio[[d.style || "material",el(".shell").dataset.scheme,d.theme || "cover"].join("-")];
    };
    await click(".design + details ~ .spectrum-toggle");
    await find(
      () => storedPalette().spectrum === false,
    );
    await click(".design + details ~ .spectrum-toggle");
    await find(
      () => storedPalette().spectrum === true,
    );
    const changeLocale = async (code, title) => {
      const select = await find(() => el(".interface-settings select"));
      select.value = code;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await find(
        () =>
          document.documentElement.lang === code &&
          el(".desk h1")?.textContent === title &&
          localStorage.getItem("melo.language") === code,
      );
    };
    await a.play();
    const start = a.currentTime;
    await click('[data-scheme-choice="light"]');
    await find(() => getComputedStyle(el(".shell")).colorScheme === "light");
    for (const [code, title] of [
      ["en", "Settings"],
      ["uz", "Sozlamalar"],
      ["kk", "Баптаулар"],
      ["ru", "Настройки"],
    ])
      await changeLocale(code, title);
    await find(() => a.currentTime > start);
    result.locales = !a.paused && el("audio") === a;
    a.pause();
    await click('[data-scheme-choice="dark"]');
    result.themes = !!(await find(() => el('.shell[data-scheme="dark"]')));
    await dock("library");
    const openTheme = async () => {
      await click('.row.selected [aria-label="Редактировать трек"]');
      await click('.studio [data-tab="theme"]');
      await find(() => el(".theme-preview"));
    };
    await openTheme();
    await click(".studio .swatches button:nth-child(4)");
    await click(".studio-theme button:nth-child(2)");
    await click('.studio [aria-label="Закрыть"]');
    await find(() => !el(".studio"));
    if (!el('.shell[data-scheme="dark"]'))
      throw Error("Theme leaked on cancel");
    await openTheme();
    await click(".studio .swatches button:nth-child(4)");
    await click(".studio-theme button:nth-child(2)");
    await click(".studio-save");
    await find(
      () =>
        el('.shell[data-scheme="light"]')?.style.getPropertyValue(
          "--accent",
        ) === "#0e315c",
    );
    await openTheme();
    await click(".studio-theme button:last-child");
    await click(".studio-save");
    await find(() => el('.shell[data-scheme="dark"]'));
    await dock("settings");
    result.trackTheme = true;
    await button("Мята");
    await button("Справа");
    await find(() => el('[data-align="right"]'));
    await click(".song-info button");
    await find(() => el(".current"));
    await find(
      () =>
        el(".glass-selection") &&
        getComputedStyle(el(".tabs")).backdropFilter.includes(
          "melo-lens-tabs",
        ) &&
        getComputedStyle(el(".controls")).backdropFilter.includes(
          "melo-lens-transport",
        ) &&
        el("#melo-lens-transport feImage")
          ?.getAttribute("href")
          ?.startsWith("data:image/png"),
    );
    await click(".tabs button:last-child");
    await find(
      () =>
        el(".tabs button:last-child .glass-selection") &&
        el(".queue-scroll .row"),
    );
    if (getComputedStyle(el(".queue-scroll .row")).backdropFilter !== "none")
      throw Error("Blur on a virtual row");
    await click(".tabs button:first-child");
    await find(() => el(".current"));
    result.glass = true;
    result.design = getComputedStyle(el(".current")).textAlign === "right";
    await click('[title="Ещё"]');
    await click(".menu [data-add-to-list]");
    await find(() => el("dialog.sheet[open]")?.innerText.includes("Проверка"));
    await click('dialog.sheet [aria-label="Закрыть"]');
    await find(() => !el("dialog.sheet"));

    await click("[data-back]");
    await find(() => el(".now"));
    await button("По обложке");
    await button("Авто");

    await button("Бас");
    await find(() => el(".equalizer input")?.value === "6");
    result.eq = document.querySelectorAll(".equalizer input").length === 7;
    await button("Ровный");

    await a.play();
    await delay(1450);
    const before = a.currentTime;
    await dock("library");
    await find(() => el(".now"));
    await button("История");
    await find(() => el(".shelf .entry"));
    await button("Статистика");
    await find(() => el(".metrics"));
    await click(".wrapped-launch");
    await find(() => el("dialog.wrapped canvas"));
    for (const period of document.querySelectorAll(
      ".wrapped .periods button",
    )) {
      period.click();
      await find(() => period.getAttribute("aria-pressed") === "true");
      await find(() => el(".wrapped canvas"));
    }
    for (const page of document.querySelectorAll(".wrap-dots button")) {
      page.click();
      await find(() => page.getAttribute("aria-pressed") === "true");
      const canvas = el(".wrapped canvas");
      const png = await new Promise((done) => canvas.toBlob(done, "image/png"));
      if (canvas.width !== 1080 || canvas.height !== 1350 || png.size < 4000)
        throw Error("PNG");
    }
    result.wrapped = true;
    await click('.wrapped [aria-label="Закрыть"]');
    await find(() => !el(".wrapped"));
    await button("Альбомы");
    await click(".shelf .entry button");
    await find(() => el(".group-head"));
    await dock("lists");
    await find(
      () =>
        Array.from(document.querySelectorAll(".entry")).filter((e) =>
          e.innerText.includes("Умный плейлист"),
        ).length === 4,
    );
    await click(".shelf .entry button");
    await find(
      () => el(".group-head h3")?.innerText === "Самые прослушиваемые",
    );
    if (el('[aria-label="Удалить плейлист"]'))
      throw Error("editable smart list");
    await click('.group-head [aria-label="Назад"]');
    result.smart = true;
    const name = await find(() => el('[aria-label="Название плейлиста"]'));
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(name, "Тест Melo");
    name.dispatchEvent(new Event("input", { bubbles: true }));
    await button("Создать");
    await click('.desk [aria-label="Добавить в плейлист"]');
    await button("Готово");
    await delay(300);
    result.continuous =
      el("audio") === a && !a.paused && a.currentTime > before;
    await button("Слушать");
    await click('.bar-tools [title="Очередь"]');
    await find(() => el(".scope"));
    result.library = el(".scope").textContent.includes("Тест Melo");
    await click('[aria-label="Вернуть всю очередь"]');
    await click('[title="Мини-плеер"]');
    await find(() => el(".mini-shell"));
    await delay(500);
    result.mini =
      getComputedStyle(el(".mini-shell .player")).backdropFilter.includes(
        "melo-lens",
      ) &&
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
      result.f11 &&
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
      result.locales &&
      result.themes &&
      result.layout &&
      result.clean &&
      result.floating &&
      (!result.restored || result.backup) &&
      result.continuous &&
      result.library &&
      result.eq &&
      result.design &&
      result.mini &&
      (window.meloSmokeOffline || api.ok);
    if (result.ok) {
      await click("[data-back]");
      await dock("settings");
      const slider = await find(() => el(".fade-control input"));
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(slider, "3");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      const b = document.querySelectorAll("audio")[1];
      await find(() => b.readyState >= 2);
      a.currentTime = 18;
      await a.play();
      await find(() => !b.paused && b.volume > 0 && a.volume > 0);
      await find(() => a.paused && !b.paused && b.currentTime > 1);
      b.pause();
      b.currentTime = 0;
      await delay(300);
      result.crossfade = true;
      await click('.now [title="Предыдущий"]');
      const previous = await find(() =>
        Array.from(document.querySelectorAll("audio")).find(
          (item) =>
            !item.paused && decodeURIComponent(item.src).includes("Проверка"),
        ),
      );
      previous.pause();
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(slider, "0");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      await delay(150);
      const starts = [];
      const originalStart = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (when, offset, ...rest) {
        starts.push({
          when,
          offset,
          frames: this.buffer.length,
          rate: this.context.sampleRate,
        });
        return originalStart.call(this, when, offset, ...rest);
      };
      const mode = el(".playback-settings select");
      mode.value = "auto";
      mode.dispatchEvent(new Event("change", { bubbles: true }));
      await click(".playback-settings [role=switch]:last-of-type");
      previous.currentTime = 18.5;
      await delay(150);
      await click(".now .play");
      await find(() => starts.length >= 2);
      AudioBufferSourceNode.prototype.start = originalStart;
      const [first, second] = starts;
      result.gaplessFrameError = Math.abs(
        (second.when - first.when + first.offset) * first.rate - first.frames,
      );
      if (result.gaplessFrameError > 0.001) throw Error("PCM scheduling error");
      await find(() =>
        JSON.parse(localStorage.getItem("melo.queue")).current.includes(
          "Якорь",
        ),
      );
      await click(".now .play");
      await click(".playback-settings [role=switch]:last-of-type");
      await click('.now [title="Предыдущий"]');
      const restoredTrack = await find(() =>
        Array.from(document.querySelectorAll("audio")).find(
          (item) =>
            !item.paused && decodeURIComponent(item.src).includes("Проверка"),
        ),
      );
      restoredTrack.pause();
      restoredTrack.currentTime = 0;
      mode.value = "off";
      mode.dispatchEvent(new Event("change", { bubbles: true }));
      await changeLocale("en", "Settings");
      await click('[data-scheme-choice="light"]');
      await find(
        () => JSON.parse(localStorage.getItem("melo.design")).mode === "light",
      );
      const save = await find(() => el(".backup button:not(:disabled)"));
      save.click();
      await delay(500);
      const restore = await find(() =>
        el(".backup button:last-child:not(:disabled)"),
      );
      result.expectedDesign = localStorage.getItem("melo.design");
      sessionStorage.setItem("smoke-restore", JSON.stringify(result));
      localStorage.setItem("melo.design", "{}");
      localStorage.setItem("melo.language", "ru");
      window.confirm = () => true;
      restore.click();
      await delay(4000);
      throw Error("Recovery did not reload");
    }
  } catch (e) {
    result.ok = false;
    result.error = String(e);
    result.state = document.body.innerText.slice(-160);
  }
  await window.__TAURI_INTERNALS__.invoke("finish", { result });
})();
