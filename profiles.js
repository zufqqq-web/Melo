export function activeProfile(profiles, device) {
  if (!device || profiles.enabled === false) return null;
  const item = profiles.devices?.[device.id];
  return item &&
    Array.isArray(item.eq) &&
    item.eq.length === 7 &&
    item.eq.every((x) => Number.isFinite(x) && Math.abs(x) <= 12) &&
    Number.isFinite(item.delay) &&
    Math.abs(item.delay) <= 2000
    ? item
    : null;
}

export function saveProfile(state, id, profile) {
  const devices = { ...state.devices };
  if (profile) devices[id] = profile;
  else delete devices[id];
  return { ...state, devices };
}
export function lyricOffset(trackOffset, profile) {
  return trackOffset + (profile?.delay ?? 0);
}
