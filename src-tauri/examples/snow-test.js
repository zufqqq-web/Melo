(async () => {
  const invoke = window.__TAURI_INTERNALS__.invoke;
  const el = (s) => document.querySelector(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn) {
    for (let i = 0; i < 60; i++) {
      if (fn()) return;
      await wait(80);
    }
    throw Error(String(fn));
  }
  async function click(s) {
    await until(() => el(s));
    el(s).click();
    await wait(100);
  }
  const result = {};
  try {
    await until(() => el("audio")?.src);
    await wait(650);
    const checkpoint = sessionStorage.getItem("test-queue");
    if (checkpoint) {
      sessionStorage.removeItem("test-queue");
      await until(() => Math.abs(el("audio").currentTime - 6.25) < 0.1);
      if (
        !el("audio").paused ||
        localStorage.getItem("melo.queue") !== checkpoint
      )
        throw Error("queue restore");
      result.frames = JSON.parse(sessionStorage.getItem("frames"));
      result.resume = true;
      await click('.bar-tools [title="Очередь"]');
      await click('[title="Перемешать"]');
      await click('[aria-label="Вернуть всю очередь"]');
      el("audio").currentTime = 0;
      await wait(400);
    } else {
      await click("[data-page=settings]");
      const toggle = ".snow-toggle";
      if (el(".snow")) await click(toggle);
      result.frames = {};
      for (const style of ["material", "glass"]) {
        await click('[data-style-choice="' + style + '"]');
        await wait(900);
        for (const enabled of [false, true]) {
          if (!!el(".snow") !== enabled) await click(toggle);
          await wait(600);
          const name = style + (enabled ? "On" : "Off");
          if (
            !!el(".snow") !== enabled ||
            (enabled &&
              (getComputedStyle(el(".snow")).pointerEvents !== "none" ||
                el(".snow").children.length !== 48 ||
                !el(".snow i").style.transform))
          )
            throw Error(name);
          const initial = el(".snow i")?.style.transform;
          await invoke("phase", { name });
          let count = 0,
            start = performance.now();
          while (performance.now() - start < 4200) {
            await new Promise(requestAnimationFrame);
            count++;
          }
          if (enabled && initial === el(".snow i").style.transform)
            throw Error("static snow");
          result.frames[name] = Math.round(
            (count * 1000) / (performance.now() - start),
          );
        }
        await click(toggle);
      }
      await click('[data-style-choice="material"]');
      await click('.bar-tools [title="Очередь"]');
      const rows = () =>
        Array.from(document.querySelectorAll(".queue-scroll .row"));
      await until(() => rows().length >= 2);
      const first = el(".row.selected").dataset.queueId;
      await click('[title="Перемешать"]');
      await click('[title="Вперёд"]');
      await until(() => el(".row.selected").dataset.queueId !== first);
      await click('.controls [title="Назад"]');
      await until(() => el(".row.selected").dataset.queueId === first);
      const dt = new DataTransfer();
      const drag = (el, type) =>
        el.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            dataTransfer: dt,
            cancelable: true,
          }),
        );
      drag(rows()[1].querySelector(".queue-grip"), "dragstart");
      drag(rows()[0], "dragover");
      drag(rows()[0], "drop");
      await until(() => rows()[1].dataset.queueId === first);
      await click('[title="Играть следующим"]');
      await until(() => rows()[0].dataset.queueId === first);
      await click('.row:not(.selected) [title="Удалить из очереди"]');
      await until(() => rows().length === 1);
      await click('[aria-label="Вернуть всю очередь"]');
      await click('[title="Очистить очередь"]');
      await until(() => rows().length === 1);
      const a = Array.from(document.querySelectorAll("audio")).find(
        (a) => !a.paused,
      );
      a.pause();
      a.currentTime = 6.25;
      await wait(500);
      sessionStorage.setItem("test-queue", localStorage.getItem("melo.queue"));
      sessionStorage.setItem("frames", JSON.stringify(result.frames));
      location.reload();
      return;
    }
    result.ok = true;
  } catch (e) {
    result.error = String(e);
    result.ok = false;
  }
  await invoke("finish", { result });
})();
