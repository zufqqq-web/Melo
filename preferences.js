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

// Preserve an unreadable value before resuming writes to just that key.
export function readSessionKey(key, fallback, valid) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { value: fallback, writable: true };
    try {
      const value = JSON.parse(raw);
      if (valid(value)) return { value, writable: true };
    } catch {}
    localStorage.setItem(key + ".invalid", raw);
    return { value: fallback, writable: true };
  } catch {
    return { value: fallback, writable: false };
  }
}

export function positionWriter(write, now = () => performance.now()) {
  let last = -Infinity;
  return (time, force = false) => {
    const at = now();
    if (!Number.isFinite(time) || time < 0 || (!force && at - last < 2500))
      return;
    write(time);
    last = at;
  };
}
