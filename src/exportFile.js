import { desktop, saveArchive } from "./desktop";
export async function exportFile(blob, name, ext) {
  if (!blob) throw Error();
  const url = URL.createObjectURL(blob);
  try {
    if (desktop) return await saveArchive(url, name + "." + ext, ext);
    const a = document.createElement("a");
    a.href = url;
    a.download = name + "." + ext;
    a.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}
