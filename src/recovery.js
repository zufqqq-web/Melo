export function rotate(copies, at) {
  const slot =
    copies.length >= 3
      ? copies.at(-1).slot
      : ["latest", "second", "third"].find(
          (key) => !copies.some((c) => c.slot === key),
        );
  return [{ slot, at }, ...copies.slice(0, 2)];
}
export function profile(copy) {
  const { settings, lists, design, eq, language, tracks } = copy;
  if (
    !tracks?.length ||
    !tracks.every((t) => t?.id && t.file) ||
    !settings?.offsets ||
    !Array.isArray(lists) ||
    !design ||
    !Array.isArray(eq)
  )
    throw Error("Invalid snapshot");
  const values = {
    preferences: settings,
    offsets: settings.offsets,
    playlists: lists,
    design,
    eq,
  };
  return Object.entries(values)
    .map(([k, v]) => ["melo." + k, JSON.stringify(v)])
    .concat([
      ["melo.queue", null],
      ["melo.position", null],
    ])
    .concat(language ? [["melo.language", language]] : []);
}

export async function restoreProfile(copy, io) {
  const entries = profile(copy);
  const before = {
    values: entries.map(([key]) => [key, io.read(key)]),
    settings: await io.settings(),
  };
  await io.prepare(before);
  try {
    await io.apply({ values: entries, settings: copy.settings });
    await io.commit(copy.tracks);
  } catch (error) {
    await io.apply(before);
    await io.clear();
    throw error;
  }
}
