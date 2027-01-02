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

export function trackCorrection(profile, id) {
  const value = profile?.trackOffsets?.[id];
  return Number.isFinite(value) && Math.abs(value) <= 10000 ? value : 0;
}
export function withCorrection(profile, id, ms) {
  const trackOffsets = { ...profile.trackOffsets };
  if (!ms) delete trackOffsets[id];
  else if (Number.isFinite(ms))
    trackOffsets[id] = Math.max(-10000, Math.min(10000, Math.round(ms)));
  return { ...profile, trackOffsets };
}
export function lyricOffset(trackOffset, profile, id) {
  return trackOffset + (profile?.delay ?? 0) + trackCorrection(profile, id);
}
