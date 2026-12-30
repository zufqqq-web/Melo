// Missing settings are a fresh profile. A failed read must never enable autosave.
export function readLocal(key, fallback) {
  try {
    return {
      value: JSON.parse(localStorage.getItem(key)) ?? fallback,
      writable: true,
    };
  } catch {
    return { value: fallback, writable: false };
  }
}
export async function readPreferences(load, onFailure) {
  try {
    return { settings: await load(), writable: true };
  } catch {
    onFailure();
    return { settings: null, writable: false };
  }
}
