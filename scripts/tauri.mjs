import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, delimiter } from "node:path";

// Prefer the system toolchain. A project-local rustup + MinGW can be used
// on Windows workstations without a system-wide Rust installation.
const env = { ...process.env };
const local = resolve(".tools");
if (
  process.platform === "win32" &&
  existsSync(resolve(local, "cargo/bin/cargo.exe")) &&
  spawnSync("cargo", ["--version"], { stdio: "ignore", windowsHide: true })
    .status !== 0
) {
  env.CARGO_HOME = resolve(local, "cargo");
  env.RUSTUP_HOME = resolve(local, "rustup");
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === "PATH") || "PATH";
  env[pathKey] = [
    resolve(local, "cargo/bin"),
    resolve(local, "w64devkit/bin"),
    process.env.PATH,
  ].join(delimiter);
  env.CARGO_BUILD_JOBS ??= "4";
}
const result = spawnSync(
  process.execPath,
  [resolve("node_modules/@tauri-apps/cli/tauri.js"), ...process.argv.slice(2)],
  { stdio: "inherit", env },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
