import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anBord, still, wer } from './faehre-welt.ts';
import { unterwegs, until } from './leben-harzmeer-welt.ts';

for (const hour of [7, 9, 11, 15, 17.3, 19]) test(`Zeitsprung auf ${hour} Uhr bei Sturm: Niemand steht im Wasser, das Boot fährt nicht allein`, () => {
  const w = still(12.7, 'sturm');
  until(w, w.day, 12.8);
  w.hour = hour;
  until(w, w.day, hour + 0.15);
  assert.ok(anBord(w, 'Swantje'), wer(w, 'Swantje').note);
  for (const p of w.people.list) if (p.visible && p.alpha > 0.5 && p.y < -5.95 && p.x > -135 && p.x < 195 && p.z > 75) assert.ok(unterwegs(w, p), `${p.name}: ${p.note}`);
});
