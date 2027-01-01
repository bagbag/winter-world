import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { akten, rückkehr, wache, type Ort } from '../src/verlust.ts';

const speicher = new Map<string, string>(), hören = new Map<string, ((e: Event) => void)[]>(), ort: Ort = { order: { kind: 'folge', chapter: 'eilig/2' }, view: { x: 1, y: 2, z: 3, yaw: 0, pitch: 0.5, dist: 40 }, loud: true };
let geladen = 0;
const ziel = { hidden: false, addEventListener: (n: string, f: (e: Event) => void) => void hören.set(n, [...(hören.get(n) ?? []), f]) };
const ruf = (n: string): void => hören.get(n)?.forEach((f) => f({ preventDefault() {} } as Event));
const fest = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => fest.get(k) ?? null, setItem: (k: string, v: string) => void fest.set(k, v) },
  sessionStorage: { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) },
  document: ziel, addEventListener: ziel.addEventListener, location: { reload: () => geladen++ },
});
// Jeder Fall beginnt mit frischer Uhr, sonst schreibt die Wache aus dem vorigen weiter mit.
beforeEach(() => (mock.timers.reset(), mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 }), speicher.clear(), fest.clear(), hören.clear(), (geladen = 0), (ziel.hidden = false)));
/** Ein Besuch nach dem Laden bis zum Verlust. Beim Neuladen meldet sich erst `pagehide`, dann verschwindet die Seite. */
function verliere(): void {
  wache(ziel as unknown as HTMLCanvasElement, () => ort, () => {}, () => 'mittel').bild();
  ruf('webglcontextlost');
  mock.timers.tick(300);
  ruf('pagehide');
  ziel.hidden = true;
  ruf('visibilitychange');
  ziel.hidden = false;
  hören.clear();
}

test('nach einem Verlust geht es am selben Ort weiter, und nur einmal', () => {
  verliere();
  assert.equal(geladen, 1);
  assert.deepEqual(rückkehr(), { ort, sparsamer: 0, aufgeben: false });
  assert.equal(rückkehr().ort, null);
});
test('wer die Seite selbst verlässt oder weglegt, fängt wieder auf dem Startbild an', () => {
  wache(ziel as unknown as HTMLCanvasElement, () => ort, () => {}, () => 'mittel');
  mock.timers.tick(2000);
  ruf('pagehide');
  assert.deepEqual(rückkehr(), { ort: null, sparsamer: 0, aufgeben: false });
  mock.timers.tick(2000);
  ziel.hidden = true;
  ruf('visibilitychange');
  assert.equal(rückkehr().ort, null);
});
test('beendet der Browser die Seite mitten im Bild, gilt das als Verlust', () => {
  wache(ziel as unknown as HTMLCanvasElement, () => ort, () => {}, () => 'mittel');
  mock.timers.tick(2000);
  hören.clear();
  assert.deepEqual(rückkehr().ort, ort);
});
test('Verluste kurz hintereinander werden sparsamer und enden mit einer Frage statt einer Schleife', () => {
  const folge = [1, 2, 3, 4].map(() => (verliere(), rückkehr()));
  assert.deepEqual(folge.map((r) => [r.sparsamer, r.aufgeben]), [[0, false], [1, false], [2, false], [3, true]]);
  // Der Knopf „Noch einmal versuchen“ lädt neu: gleicher Ort, weiter sparsam.
  assert.deepEqual(rückkehr(), { ort, sparsamer: 2, aufgeben: false });
});
test('schon beim Laden verloren: gleich sparsamer, beim zweiten Mal die Frage', () => {
  const w = wache(ziel as unknown as HTMLCanvasElement, () => null, () => {}, () => 'mittel');
  w.schritt('karten');
  ruf('webglcontextlost');
  assert.deepEqual(rückkehr(), { ort: null, sparsamer: 1, aufgeben: false });
  // Diesmal beendet das Gerät die ganze Seite.
  hören.clear();
  wache(ziel as unknown as HTMLCanvasElement, () => null, () => {}, () => 'niedrig').schritt('karten');
  assert.deepEqual(rückkehr(), { ort: null, sparsamer: 3, aufgeben: true });
});
test('nach fünf ruhigen Minuten zählt ein alter Verlust nicht mehr', () => {
  verliere();
  mock.timers.tick(5 * 60_000 + 1);
  verliere();
  assert.equal(rückkehr().sparsamer, 0);
});
test('bricht jedes Bild ab, geht es zurück wie nach einem Verlust; ein einzelner Fehler stört nicht', () => {
  const w = wache(ziel as unknown as HTMLCanvasElement, () => ort, () => {}, () => 'mittel'), kaputt = (): void => hören.get('error')?.forEach((f) => f({ message: 'x ist weg' } as unknown as Event));
  w.bild();
  kaputt();
  mock.timers.tick(2000);
  w.bild();
  mock.timers.tick(2000);
  assert.equal(geladen, 0);
  kaputt();
  mock.timers.tick(2000);
  mock.timers.tick(300);
  assert.equal(geladen, 1);
  assert.deepEqual(rückkehr().ort, ort);
  assert.deepEqual(akten().map((a) => [a.was, a.text, a.stufe, a.x, a.z, a.bilder]), [['fehler', 'x ist weg', 'mittel', 1, 3, 2]]);
});
test('eine vom Gerät beendete Seite steht beim nächsten Laden in den Akten', () => {
  wache(ziel as unknown as HTMLCanvasElement, () => ort, () => {}, () => 'niedrig').auffällig('leer');
  mock.timers.tick(2000);
  rückkehr();
  assert.deepEqual(akten().map((a) => [a.was, a.stufe]), [['beendet', 'niedrig'], ['leer', 'niedrig']]);
});
test('bricht die Seite beim Laden ab, steht der Schritt in den Akten, nach dem ersten Bild keiner mehr', () => {
  const w = wache(ziel as unknown as HTMLCanvasElement, () => null, () => {}, () => 'mittel');
  w.schritt('vorlauf');
  // Ohne Zeitgeber: So lange rechnet ein Schritt am Stück.
  rückkehr();
  w.bild();
  mock.timers.tick(2000);
  rückkehr();
  assert.deepEqual(akten().map((a) => a.schritt), [undefined, 'vorlauf']);
});
