import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unterwegs, until, world } from './leben-harzmeer-welt.ts';

const { fahrt } = await import('../src/regions/harzmeer/fahrplan.ts');
type W = ReturnType<typeof world>;
export const wer = (w: W, name: string) => w.people.list.find((p) => p.name.endsWith(name))!;
export const anBord = (w: W, name: string): boolean => { const p = wer(w, name); return p.visible && unterwegs(w, p) && p.y > -6 && p.y < -5; };
export const still = (hour: number, kind: 'klar' | 'sturm' = 'klar'): W => { const w = world(); w.weather.auto = false; w.weather.set(kind, 9999); w.hour = hour; return w; };

/** Ein ganzer Umlauf. Jeder läuft in seiner eigenen Datei, sonst reicht die Frist nicht. */
export const umlaufTag = (umlauf: 0 | 1, gast: string, start: number): Promise<void> => test(`Umlauf ${umlauf + 1}: Swantje steuert, ${gast} steigt ein, in Vorläufig aus und wieder ein`, () => {
  const w = still(start), hin = fahrt(umlauf, 'insel').ab, dort = fahrt(umlauf, 'vorlaeufig').an, heim = fahrt(umlauf, 'hafen');
  until(w, w.day, hin + 0.3);
  assert.ok(anBord(w, 'Swantje') && anBord(w, gast), `${gast}: ${wer(w, gast).note}`);
  until(w, w.day, dort + 0.2);
  assert.notEqual(wer(w, gast).pose, 'sitz', `${gast} vertritt sich die Beine`);
  until(w, w.day, heim.ab + 0.3);
  assert.ok(anBord(w, gast), `${gast}: ${wer(w, gast).note}`);
  assert.ok(umlauf ? anBord(w, 'Fiete') : anBord(w, 'Demnächst'));
  until(w, w.day, heim.an + 0.25);
  assert.ok(wer(w, gast).z < 87 && wer(w, gast).x < 40, `${gast} ist wieder an Land`);
});
