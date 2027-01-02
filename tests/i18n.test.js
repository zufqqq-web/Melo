import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { tr, validLanguage } from "../src/i18n.js";
import messages from "../src/messages.json" with { type: "json" };

test("every localized interface label has English, Uzbek and Kazakh text", () => {
  for (const [key, values] of Object.entries(messages)) {
    assert.equal(values.length, 3, key);
    assert.ok(
      values.every((x) => x.trim().length > 0),
      key,
    );
    assert.doesNotMatch(values[0] + values[1], /[А-Яа-яЁё]/, key);
  }
  for (const file of fs
    .readdirSync("src", { recursive: true })
    .filter((f) => /\.jsx?$/.test(f) && !f.includes(".test."))) {
    const code = fs.readFileSync("src/" + file, "utf8");
    for (const [, key] of code.matchAll(/\btr\(\s*"([^"]+)"/g))
      assert.ok(Object.hasOwn(messages, key.trim()), file + " " + key);
  }
});
test("preserve spaces, unknown titles and Russian fallback", () => {
  assert.equal(tr(" мс ", "en"), " ms ");
  assert.equal(tr("Моя песня", "kk"), "Моя песня");
  assert.equal(validLanguage("constructor"), "ru");
  assert.equal(validLanguage("uz"), "uz");
  assert.equal(tr("Настройки", "kk"), "Баптаулар");
  assert.equal(tr("Светлая", "uz"), "Yorug‘");
});
