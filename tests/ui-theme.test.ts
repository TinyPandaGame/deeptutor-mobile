import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_UI_THEME, normalizeUiTheme } from "../src/lib/ui-theme.ts";

test("the comic theme is the fallback and explicit choices are retained", () => {
  assert.equal(DEFAULT_UI_THEME, "comic");
  assert.equal(normalizeUiTheme(null), "comic");
  assert.equal(normalizeUiTheme("unrecognized"), "comic");
  assert.equal(normalizeUiTheme("classic"), "classic");
  assert.equal(normalizeUiTheme("comic"), "comic");
});
