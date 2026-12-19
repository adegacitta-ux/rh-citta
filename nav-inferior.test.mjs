import test from "node:test";
import assert from "node:assert/strict";
import { isAndroidInstalledApp } from "./nav-inferior.mjs";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A155M) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

test("folga extra só no app instalado no Android", () => {
  assert.equal(isAndroidInstalledApp(ANDROID, true), true);
  assert.equal(isAndroidInstalledApp(ANDROID, false), false);
  assert.equal(isAndroidInstalledApp(IPHONE, true), false);
  assert.equal(isAndroidInstalledApp(IPHONE, false), false);
  assert.equal(isAndroidInstalledApp("", true), false);
  assert.equal(isAndroidInstalledApp(undefined, undefined), false);
});
