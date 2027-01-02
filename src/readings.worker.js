const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const han = /\p{Script=Han}/u;
const hangul = /\p{Script=Hangul}/u;
let tokenizer;
async function japanese() {
  const url = self.location.origin + "/kuromoji/tokenizer.js";
  const [, { toRomaji }] = await Promise.all([
    import(/* @vite-ignore */ url),
    import("wanakana"),
  ]);
  tokenizer ??= new Promise((resolve, reject) => {
    self.kuromoji
      .builder({ dicPath: "/kuromoji/data" })
      .build((err, dict) => (err ? reject(err) : resolve(dict)));
  }).catch((err) => {
    tokenizer = null;
    throw err;
  });
  const dict = await tokenizer;
  return (text) =>
    dict
      .tokenize(text)
      .map((t) => {
        if (!kana.test(t.surface_form) && !han.test(t.surface_form))
          return t.surface_form;
        const sound =
          t.pos === "助詞" || t.pos === "感動詞" ? t.pronunciation : t.reading;
        return toRomaji(sound || t.reading || t.surface_form).toLowerCase();
      })
      .join(" ")
      .replace(/\s+/g, " ")
      .replace(/ +([。、！？,.!?])/g, "$1")
      .trim();
}

self.onmessage = async ({ data: { id, text, mode } }) => {
  const hasKana = text.some((s) => kana.test(s));
  const lang = text.map((s) => {
    if (hangul.test(s)) return "ko";
    if (kana.test(s)) return "ja";
    if (han.test(s)) return mode === "ja" || hasKana ? "ja" : "zh";
  });
  const converters = {};
  await Promise.allSettled(
    [...new Set(lang)].map(async (key) => {
      if (key === "ja") converters.ja = await japanese();
      if (key === "ko") {
        const { default: hangulRomanization } =
          await import("hangul-romanization");
        converters.ko = (s) =>
          s.replace(/[가-힣]+/g, (word) => hangulRomanization.convert(word));
      }
      if (key === "zh") {
        const { pinyin } = await import("pinyin-pro");
        converters.zh = (s) => pinyin(s, { nonZh: "consecutive" });
      }
    }),
  );
  const values = text.map((s, i) => {
    const value = converters[lang[i]]?.(s);
    return value && value !== s ? value : "";
  });
  self.postMessage({ id, values });
};
