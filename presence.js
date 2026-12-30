export function validClient(id) {
  return /^\d{17,20}$/.test(id) && BigInt(id) <= 18446744073709551615n;
}
export function presence(client, track, audio, now = Date.now()) {
  if (
    !validClient(client) ||
    !track?.file ||
    !audio ||
    audio.paused ||
    audio.ended
  )
    return null;
  const speed = audio.playbackRate || 1;
  const start = Math.floor(now / 1000 - audio.currentTime / speed);
  const duration = Number.isFinite(audio.duration)
    ? audio.duration
    : track.duration;
  const image = publicArt(track.discordImage);
  return {
    client,
    title: track.title,
    artist: track.artist || "Melo",
    image,
    ...(duration > 0
      ? { start, end: start + Math.ceil(duration / speed) }
      : {}),
  };
}

export function publicArt(input) {
  if (!input) return;

  try {
    const url = new URL(input);
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.href.length <= 256
    )
      return url.href;
  } catch {}
}
