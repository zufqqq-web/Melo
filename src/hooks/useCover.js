import { useState, useEffect } from "react";
import { mediaUrl, releaseUrl } from "../desktop";
// Share a Blob URL among mounted tiles, the player and the backdrop.
const cache = new WeakMap();
export function useCover(file) {
  const [entry, show] = useState();
  useEffect(() => {
    if (!file) {
      show(undefined);
      return;
    }
    let item = cache.get(file);
    if (!item) {
      item = { url: mediaUrl(file), users: 0 };
      cache.set(file, item);
    }
    item.users++;
    show({ file, url: item.url });
    return () => {
      if (--item.users === 0) {
        cache.delete(file);
        releaseUrl(item.url);
      }
    };
  }, [file]);
  return file && entry?.file === file ? entry.url : undefined;
}
