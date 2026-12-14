import test from "node:test";
import assert from "node:assert/strict";
import { plimNotes, soundOn, setSoundOn, SOUND_OFF_KEY, playPlim } from "./som.mjs";

function mem() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }

test("sounds: ponto short, conquista bigger, nivel the biggest; all end on a high note", () => {
  const len = k => Math.max(...plimNotes(k).map(n => n.t + (n.d || 0.22)));
  assert.ok(len("ponto") < len("conquista") && len("conquista") < len("nivel"));
  assert.ok(len("nivel") < 1.5);
  for (const k of ["ponto", "conquista", "nivel"]) {
    const notes = plimNotes(k);
    assert.ok(notes.every(n => n.f > 200 && n.f < 5000 && (n.v || 0.16) <= 0.16));
    assert.ok(notes.at(-1).f >= notes[0].f);
  }
  assert.deepEqual(plimNotes("x"), plimNotes("ponto"));
});

test("sound is on by default and can be turned off and on", () => {
  const s = mem();
  assert.equal(soundOn(s), true);
  setSoundOn(false, s); assert.equal(s.getItem(SOUND_OFF_KEY), "1"); assert.equal(soundOn(s), false);
  setSoundOn(true, s); assert.equal(soundOn(s), true);
  assert.equal(soundOn({ getItem() { throw new Error("blocked"); } }), true);
  const desc = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("denied"); } });
  try { assert.equal(soundOn(), true); assert.doesNotThrow(() => setSoundOn(false)); }
  finally { if (desc) Object.defineProperty(globalThis, "localStorage", desc); else delete globalThis.localStorage; }
});

test("playPlim does nothing without Web Audio (node)", () => {
  assert.equal(playPlim("ponto"), false);
});
