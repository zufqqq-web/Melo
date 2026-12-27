import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pack } from "./update.mjs";

const fixture = JSON.parse(readFileSync("src-tauri/src/update-test.json"));
const exe = Buffer.from("MZ-test-only");

test("offline package and Tauri manifest share the signed installer", () => {
  const url = "https://example.org/setup.exe";
  const { bytes, manifest } = pack(exe, fixture, url);
  assert.equal(
    bytes.toString(),
    "MELO-WINDOWS-X64-1\n" + JSON.stringify(fixture) + "\nMZ-test-only",
  );
  assert.deepEqual(manifest.platforms["windows-x86_64"], {
    url,
    signature: fixture.signature,
  });
  assert.equal(manifest.version, fixture.version);
  assert.equal(pack(exe, fixture).manifest, undefined);
});

test("reject mismatched versions, bad keys and insecure URLs", () => {
  assert.throws(
    () => pack(exe, { ...fixture, version: "10.0.0" }),
    /app-version/,
  );
  assert.throws(() => pack(exe, { ...fixture, pubkey: "" }), /matching/);
  assert.throws(
    () => pack(exe, fixture, "http://example.org/setup.exe"),
    /HTTPS/,
  );
});
