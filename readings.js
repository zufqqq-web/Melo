import { useEffect, useMemo, useState } from "react";

let worker;
let requestId = 0;
export function useReadings(lines, plain, mode) {
  const text = useMemo(
    () => lines?.map((l) => l.text) ?? plain?.split(/\r?\n/) ?? [],
    [lines, plain],
  );
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (
      mode === "off" ||
      !text.some((s) =>
        /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}\p{Script=Hangul}]/u.test(
          s,
        ),
      )
    )
      return;
    worker ??= new Worker(new URL("./readings.worker.js", import.meta.url), {
      type: "module",
    });
    const id = ++requestId;
    const receive = ({ data }) => {
      if (data.id === id) setResult({ text, mode, values: data.values });
    };
    worker.addEventListener("message", receive);
    worker.postMessage({ id, text, mode });
    return () => worker.removeEventListener("message", receive);
  }, [text, mode]);
  return result?.text === text && result.mode === mode ? result.values : null;
}
