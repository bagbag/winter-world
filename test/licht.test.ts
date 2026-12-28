import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/sim/world.ts';
import { Mood } from '../src/view/light.ts';

test('Das Licht springt zu keiner Uhrzeit, und keine Stunde ist dunkler als Mitternacht', () => {
  const w = new World(), mood = new Mood();
  const lum = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  for (const [name, cloud, snowfall] of [['klar', 0, 0], ['wolken', 0.7, 0], ['schnee', 0.75, 0.5], ['sturm', 1, 1], ['nebel', 0.45, 0]] as const) {
    const at = (hour: number) => {
      w.hour = hour;
      mood.set({ hour, daylight: w.daylight, cloud, snowfall });
      return (mood.sunPower * lum(mood.sun) + mood.skyPower * (lum(mood.sky) + lum(mood.ground))) * mood.exposure;
    };
    const midnight = at(0);
    for (let i = 1, before = midnight; i < 2400; i++) {
      const now = at(i / 100);
      assert.ok(Math.abs(now / before - 1) < 0.1, `${name}, ${i / 100} Uhr: ${before} auf ${now}`);
      assert.ok(now > midnight - 1e-6, `${name}, ${i / 100} Uhr: dunkler als Mitternacht`);
      before = now;
    }
  }
});

test('Die Sonne läuft gleichmäßig und nie rückwärts', () => {
  const mood = new Mood();
  const at = (hour: number) => {
    mood.set({ hour, daylight: 1, cloud: 0, snowfall: 0 });
    return Math.atan2(mood.sunDir.x, mood.sunDir.z);
  };
  for (let h = 6.7; h < 17.5; h += 0.01) {
    const step = at(h + 0.01) - at(h);
    assert.ok(step > 0 && step < 0.006, `${h.toFixed(2)} Uhr: ${step}`);
  }
});
