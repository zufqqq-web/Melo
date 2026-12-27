import messages from "./messages.json" with { type: "json" };
export const languages = {
  ru: "Русский",
  en: "English",
  uz: "O‘zbekcha",
  kk: "Қазақша",
};
const columns = { en: 0, uz: 1, kk: 2 };
export const validLanguage = (value) =>
  Object.hasOwn(languages, value) ? value : "ru";
function initial() {
  if (typeof window === "undefined") return "ru";
  try {
    return validLanguage(localStorage.getItem("melo.language"));
  } catch {
    return "ru";
  }
}
let current = initial();
export function language() {
  return current;
}
export function changeLanguage(code) {
  current = validLanguage(code);
  document.documentElement.lang = current;
  document.title = tr("Melo — локальный плеер");
  try {
    localStorage.setItem("melo.language", current);
    return true;
  } catch {
    return false;
  }
}
export function tr(text, code = current) {
  if (code === "ru" || !text) return text;
  const key = text.trim();
  const translated = messages[key]?.[columns[code]];
  return translated ? text.replace(key, () => translated) : text;
}
export class CollectionError extends Error {}
