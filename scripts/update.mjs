import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const read = (path) => readFileSync(path, "utf8").trim();

export function pack(exe, { version, pubkey, signature }, url) {
  if (exe.toString("ascii", 0, 2) !== "MZ")
    throw Error("Expected Windows setup.exe");
  const lines = (text) => Buffer.from(text, "base64").toString().split(/\r?\n/);
  const [, key] = lines(pubkey);
  const [, sig, comment] = lines(signature);
  if (
    !key ||
    Buffer.from(key, "base64").length !== 42 ||
    !sig ||
    !Buffer.from(key, "base64")
      .subarray(2, 10)
      .equals(Buffer.from(sig, "base64").subarray(2, 10))
  )
    throw Error("Expected the matching Tauri .pub file and installer .sig");
  if (!comment?.split("\t").includes("version:" + version))
    throw Error("Sign the installer with --app-version " + version);
  const header = JSON.stringify({ version, pubkey, signature });
  const bytes = Buffer.concat([
    Buffer.from("MELO-WINDOWS-X64-1\n" + header + "\n"),
    exe,
  ]);
  if (bytes.length > 256 * 1024 * 1024 || Buffer.byteLength(header) >= 8192)
    throw Error("Package exceeds Melo limits");
  if (url && new URL(url).protocol !== "https:") throw Error("Use HTTPS");
  const manifest = url && {
    version,
    platforms: { "windows-x86_64": { url, signature } },
  };
  return {
    bytes,
    manifest,
    fingerprint: createHash("sha256").update(pubkey).digest("hex"),
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [, , publicFile, url] = process.argv;
  if (!publicFile)
    throw Error("npm run update:pack -- <key.pub> [https://.../setup.exe]");
  const { version } = JSON.parse(read("src-tauri/tauri.conf.json"));
  const dir = "src-tauri/target/release/bundle/nsis";
  const setup = join(dir, `Melo_${version}_x64-setup.exe`);
  const output = join(dir, `Melo_${version}_x64.melo-update`);
  const { bytes, manifest, fingerprint } = pack(
    readFileSync(setup),
    {
      version,
      pubkey: read(publicFile),
      signature: read(setup + ".sig"),
    },
    url,
  );
  writeFileSync(output, bytes);
  if (manifest)
    writeFileSync(
      join(dir, "latest.json"),
      JSON.stringify(manifest, null, 2) + "\n",
    );
  console.log(output, "\nPublic key SHA-256", fingerprint);
}
