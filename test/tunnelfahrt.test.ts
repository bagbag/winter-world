import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { pose, type Pose } from '../src/core/path.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import type { Solid } from '../src/view/camera/sight.ts';
import type { Subject } from '../src/view/camera/subjects.ts';
import { roehren, type Roehre } from '../src/view/table/roehren.ts';
import { heightAt } from '../src/world/layout.ts';

const DT = 1 / 30, set = citySetting(new Shown(new World())), [EINS, ZWEI, DREI] = roehren as [Roehre, Roehre, Roehre];
/** Ein Zug aus Wagen zu 6 Einheiten auf dem Gleis einer Röhre, vorwärts oder rückwärts */
function fahre(r: Roehre, sinn: 1 | -1, wagen: number, tempo: number) {
  const o = pose(), z = { s: (sinn > 0 ? r.von : r.bis) - sinn * 75, v: tempo, sinn };
  const at = (d: number, a: number, out: Pose): void => { r.path.at(z.s + sinn * (d + z.v * a), out); out.dx *= sinn; out.dz *= sinn; };
  const mitte = wagen > 1 ? 9.5 : 3, s: Subject = { key: 'zug:probe', known: true, wide: 2.2, tall: 0.9, at: (a, out) => (at(-mitte, a, o), Object.assign(out, { x: o.x, y: o.y + 1.2, z: o.z }), true), gleis: () => ({ at, v: z.v, mitte }) };
  const koerper = (a: number): Solid[] => Array.from({ length: wagen }, (_, i) => (at(-3 - i * 6.5, a, o), { kind: 'quader', x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz), w: 1.7, d: 6, y0: o.y + 0.1, y1: o.y + 2.8, of: s.key }));
  return { z, s, koerper };
}
type Bild = { t: number; drin: boolean; veil: number; p: THREE.Vector3 };
type Fall = { r: Roehre; sinn?: 1 | -1; wagen?: number; tempo?: number; calm?: boolean; hoch?: boolean; yaw?: number; dist?: number; je?: (f: { rig: CameraRig; z: ReturnType<typeof fahre>['z']; t: number; drin: boolean }) => void; dauer?: number; /** weitere Fahrzeuge */ fremd?: (a: number) => Solid[] };
const imWagen = (q: Solid, c: THREE.Vector3): boolean => { const x = c.x - q.x, z = c.z - q.z, s = q.kind === 'quader' ? q : null, k = Math.cos(s?.ry ?? 0), n = Math.sin(s?.ry ?? 0); return !!s && c.y > s.y0 && c.y < s.y1 && Math.abs(x * k - z * n) < s.w / 2 && Math.abs(x * n + z * k) < s.d / 2; };
const fahreMit = (yaw: number, je: NonNullable<Fall['je']>) => lauf({ r: EINS, yaw, je, dauer: 34 });
function lauf({ r, sinn = 1, wagen = 4, tempo = 7, calm = false, hoch = false, yaw = 0.6, dist = 30, je, dauer, fremd = () => [] }: Fall): { imZug: number; bilder: Bild[]; rig: CameraRig; vorher: object; fehler: string[]; dreht: number; schnell: number } {
  const { z, s, koerper } = fahre(r, sinn, wagen, tempo), movers = (a: number): Solid[] => [...koerper(a), ...fremd(a)], cam = new THREE.PerspectiveCamera(hoch ? 46 : 32, hoch ? 390 / 844 : 16 / 9, 0.3, 2500), rig = new CameraRig(cam, { ...set, movers });
  rig.resize(hoch ? 390 : 1280, hoch ? 844 : 720);
  const p = { x: 0, y: 0, z: 0 };
  s.at(0, p);
  rig.jump({ x: p.x, z: p.z, yaw, pitch: 0.5, dist }, true);
  rig.follow(s, dist, 'Zug', calm);
  rig.lande();
  const vorher = { yaw: rig.goal.yaw, pitch: rig.goal.pitch, dist: rig.goal.dist }, bilder: Bild[] = [], q = new THREE.Quaternion(), alt = new THREE.Vector3(), rel = new THREE.Vector3(), zuvor = new THREE.Vector3();
  const fehler = new Map<string, string>();
  let dreht = 0, schnell = 0, imZug = 0;
  const ende = dauer ?? (r.bis - r.von + 75 + 90) / tempo + 6;
  for (let t = 0; t < ende || (!dauer && t < ende + 25 && (set.sight.rohr || rig.shown.dist < 0.6 * dist)); t += DT) {
    z.s += sinn * z.v * DT;
    const drin = !!set.sight.rohr;
    je?.({ rig, z, t, drin });
    alt.copy(cam.position), q.copy(cam.quaternion);
    const dunkel = rig.veil;
    rig.update(DT, calm);
    const c = cam.position, h = heightAt(c.x, c.z), rohr = roehren.map((q) => { const n = q.path.nearest(c.x, c.z), y = c.y - q.path.at(n.s, pose()).y; return { d: n.d, tief: Math.min(n.s - q.von, q.bis - n.s), da: n.d < 1.6 && y > 1 && y < 3.4 }; }).find((q) => q.da && q.tief > -5), innen = !!rohr;
    set.sight.movers(movers(0));
    if (rig.veil < 0.9 && movers(0).some((q) => imWagen(q, c))) imZug++;
    // Im Freien oder in der Röhre, nie im Fels, in einem Bau oder einem Wagen
    const schlecht = (was: string): void => void fehler.set(was, (fehler.get(was) ?? `ab ${t.toFixed(1)} s, ${z.s.toFixed(0)}`));
    if (!innen && c.y < h) schlecht('im Fels');
    if (rohr && h > c.y && rohr.d > 1) schlecht('zu nah an der Wand');
    if (rig.locked && rig.veil < 0.9 && !innen && set.sight.crowded(c.x, c.y, c.z, 0.2, -Infinity)) schlecht('steckt in etwas');
    if (t > 1 && rig.veil < 0.9 && dunkel < 0.9) {
      const w = q.angleTo(cam.quaternion) / DT;
      if (w > 1.2) schlecht(`dreht zu schnell`);
      s.at(0, p);
      const v = rel.copy(c).sub(p as THREE.Vector3).distanceTo(zuvor) / DT;
      dreht = Math.max(dreht, w), schnell = Math.max(schnell, v);
      if (rig.locked && !rig.flying && v > 30) schlecht('zu schnell');
    }
    s.at(0, p);
    zuvor.copy(c).sub(p as THREE.Vector3);
    bilder.push({ t, drin: !!rohr && rohr.tief > 0, veil: rig.veil, p: c.clone() });
  }
  return { imZug, bilder, rig, vorher, fehler: [...fehler].map((f) => f.join(' ')), dreht, schnell };
}
const drin = (b: readonly Bild[]): number => b.filter((q) => q.drin).length * DT;
const gewählt = ({ goal: { yaw, pitch, dist } }: CameraRig): object => ({ yaw, pitch, dist });

for (const r of [EINS, ZWEI, DREI]) for (const sinn of [1, -1] as const) test(`Tunnel ${r.art}, Richtung ${sinn}: Die Kamera fährt mit hinein, bleibt im Freien oder in der Röhre und kehrt zum gewählten Blick zurück`, () => {
  for (const hoch of [false, true]) for (const [wagen, tempo] of [[1, 7.6], [4, r.art === 'stadt' ? 7 : 10]] as const) for (const yaw of [0.6, 2.4, -1.8]) {
    const { bilder, rig, vorher, fehler, dreht, schnell } = lauf({ r, sinn, wagen, tempo, hoch, yaw }), was = `${r.art} ${sinn}, ${wagen} Wagen, ${hoch ? 'hoch' : 'quer'}, Blick ${yaw}`;
    if (process.env.ZEIG) { console.log(was, 'drin', drin(bilder).toFixed(1), 'Blende', bilder.filter((b) => b.veil > 0).length, 'dreht', dreht.toFixed(2), 'schnell', schnell.toFixed(0), rig.shown.dist.toFixed(0), fehler.join('; ')); continue; }
    assert.deepEqual(fehler, [], was);
    assert.ok(drin(bilder) > (r.bis - r.von) / tempo - 0.3, `${was}: nur ${drin(bilder).toFixed(1)} s in der Röhre`);
    assert.deepEqual(gewählt(rig), vorher, was);
    const v = rig.shown;
    assert.ok(Math.abs(v.dist - rig.goal.dist) < 0.6 * rig.goal.dist && !bilder.at(-1)!.drin && !bilder.at(-1)!.veil, `${was}: nicht zurück`);
  }
});

test('Weniger Bewegung: hinein und hinaus geht es durch eine Blende, ohne Schwenk', () => {
  for (const r of [EINS, ZWEI, DREI]) {
    const { bilder, rig, vorher, fehler } = lauf({ r, calm: true });
    assert.deepEqual(fehler, [], r.art);
    assert.ok(drin(bilder) > (r.bis - r.von) / 7 - 0.7);
    assert.deepEqual(gewählt(rig), vorher);
    assert.ok(bilder.some((b, i) => b.veil > 0.9 && bilder[i + 20]?.drin) || bilder.some((b) => b.veil > 0.9), r.art);
    for (let i = 31; i < bilder.length; i++) if (bilder[i]!.drin !== bilder[i - 1]!.drin && bilder[i]!.p.distanceTo(bilder[i - 1]!.p) > 2) assert.ok(bilder[i]!.veil === 1, `${r.art}: springt bei ${bilder[i]!.t.toFixed(1)} s sichtbar`);
  }
});

test('Hält der Zug im Berg, bleibt die Kamera bei ihm; Ziehen dreht den Kopf, Zoomen rückt heran, der gewählte Blick bleibt', () => {
  let seit = 0, yaw = 0, nah = 0;
  const { bilder, rig, vorher, fehler } = lauf({ r: EINS, dauer: 60, je: ({ rig, z, drin }) => {
    if (!drin || z.s < 185) return;
    seit += DT;
    z.v = seit < 12 ? 0 : 7;
    if (Math.abs(seit - 2) < DT / 2) yaw = rig.shown.yaw, rig.grab(true), rig.turn(-0.8, 0.1), rig.grab(false);
    if (Math.abs(seit - 3) < DT / 2) assert.ok(rig.shown.yaw - yaw > 0.6, 'der Kopf dreht sich'), rig.zoom(3), rig.zoom(3);
    if (Math.abs(seit - 11) < DT / 2) nah = rig.shown.dist, assert.ok(Math.abs(rig.shown.yaw - yaw) < 0.2, 'und schaut wieder nach vorn');
  } });
  assert.deepEqual(fehler.filter((f) => !f.startsWith('dreht')), [], 'nur der Finger dreht so schnell');
  assert.ok(nah > 8 && nah < 12, `Abstand ${nah.toFixed(1)}`);
  assert.ok(drin(bilder) > 22);
  assert.deepEqual(gewählt(rig), vorher);
});

test('Loslassen, Verreisen und Zurück im Berg führen durch eine Blende hinaus, nie durch den Fels', () => {
  for (const [was, tu] of Object.entries({ loslassen: (r: CameraRig) => r.release(), reisen: (r: CameraRig) => r.travel({ x: 0, z: 10, dist: 40 }, 'Markt', false), zurück: (r: CameraRig) => r.back(false), springen: (r: CameraRig) => r.jump({ x: 0, z: 10, dist: 40 }) }) as [string, (r: CameraRig) => void][]) {
    let da = 0;
    const { bilder, rig, fehler } = lauf({ r: EINS, dauer: 24, je: ({ rig, z, t, drin }) => { if (!da && drin && z.s > 185) da = t, tu(rig); } });
    assert.deepEqual(fehler.filter((f) => !f.startsWith('dreht')), [], was);
    assert.ok(da && !rig.locked && !rig.veil && !set.sight.rohr, was);
    const i = bilder.findIndex((b, k) => b.t > da && b.p.distanceTo(bilder[k - 1]!.p) > 3);
    assert.ok(i > 0 && bilder[i]!.veil === 1, `${was}: der Sprung liegt im Dunkeln`);
    assert.ok(rig.cam.position.y > heightAt(rig.cam.position.x, rig.cam.position.z) + 0.5, was);
  }
});

test('Wer von weit weg zuschaut oder selbst im Zug sitzt, bleibt draußen', () => {
  assert.equal(drin(lauf({ r: EINS, dist: 160 }).bilder), 0);
  const { bilder } = lauf({ r: EINS, je: ({ rig }) => { rig.sitzt = true; } });
  assert.ok(!bilder.some((b) => b.drin || b.veil));
});

test('Wer erst im Berg zu begleiten beginnt, kommt durch eine Blende hinein', () => {
  const { bilder, fehler } = lauf({ r: EINS, dauer: 12, je: ({ z, t }) => { if (!t) z.s = 165; } });
  assert.deepEqual(fehler, []);
  assert.ok(drin(bilder) > 4 && bilder.some((b) => b.veil > 0.9));
});

test('Fährt der Zug kurz vor dem Berg erst wieder an, eilt der Schwenk mit, statt abzublenden', () => {
  const { bilder, fehler, dreht } = lauf({ r: EINS, dauer: 40, je: ({ z, t }) => { if (!t) z.s = 105; z.v = t < 5 ? 3.1 : Math.min(7, 3.1 + (t - 5) * 0.75); } });
  // Nur hier darf sie etwas schneller drehen als sonst: Sie hält mit dem Zug Schritt.
  assert.deepEqual(fehler.filter((f) => !f.startsWith('dreht')), []);
  assert.ok(dreht < 1.5, `Drehtempo ${dreht}`);
  assert.ok(drin(bilder) > 8 && !bilder.some((b) => b.veil), 'ohne Blende');
});

/** Die Fahrt in Abschnitten: davor, Schwenk hinein, drin, kurz nach dem Berg, Schwenk zurück */
const PHASEN: Record<string, (rig: CameraRig, s: number) => boolean> = {
  davor: (_, s) => s > EINS.von - 60, 'Schwenk Anfang': (rig) => stelle(rig, 'hin', 0.1), 'Schwenk Mitte': (rig) => stelle(rig, 'hin', 0.45), 'Schwenk Ende': (rig) => stelle(rig, 'hin', 0.8), 'vor dem Mund': (rig) => stelle(rig, 'drin', 0),
  drin: (_, s) => s > 185, 'nach dem Berg': (_, s) => s > EINS.bis + 3, 'Rückweg Anfang': (rig) => stelle(rig, 'her', 0.05), 'Rückweg Mitte': (rig) => stelle(rig, 'her', 0.5), 'Rückweg Ende': (rig) => stelle(rig, 'her', 0.92),
};
const stelle = (rig: CameraRig, lage: string, ab: number): boolean => { const f = (rig as unknown as { fahrt: { lage: string; u: number } }).fahrt; return f.lage === lage && (lage === 'her' ? 1 - f.u : lage === 'hin' ? f.u : 0) >= ab; };

for (const yaw of [0.6, 2.4]) test(`Loslassen in jedem Abschnitt, Blick ${yaw}: Der Zug fährt nie durch die stehende Kamera`, () => {
  for (const [was, da] of Object.entries(PHASEN)) {
    let los = 0;
    const r = fahreMit(yaw, ({ rig, z, t }) => { if (!los && da(rig, z.s)) los = t, rig.release(); });
    assert.ok(los > 0 && !r.rig.locked, `${was}: nie erreicht`);
    assert.equal(r.imZug, 0, was);
    assert.deepEqual(r.fehler.filter((f) => !f.startsWith('dreht')), [], was);
  }
});

test('Ziehen in jedem Abschnitt: Das Bild folgt dem Finger, ohne umzuschlagen oder in den Zug zu geraten', () => {
  // Mit `steil` hat vorher jemand den Blick weit nach unten gezogen.
  for (const [was, da] of Object.entries(PHASEN)) for (const [yaw, sinn, steil] of [[0.6, 1], [0.6, -1], [0, 1], [3.1, -1], [0.6, 1, true]] as const) {
    let ab = 0;
    const r = fahreMit(yaw, ({ rig, z, t }) => {
      if (steil && !t) rig.turn(0, 0.5);
      if (!ab && da(rig, z.s)) ab = t;
      const zieht = ab > 0 && t < ab + 1;
      if (zieht) rig.grab(true), rig.turn(sinn * 1.2 * DT, 0);
      else rig.grab(false);
    });
    assert.ok(ab > 0, `${was}: nie erreicht`);
    // Finger und Schwenk zusammen
    assert.ok(r.dreht < 2.5, `${was}, Blick ${yaw}${steil ? ' steil' : ''}, ${sinn}: dreht mit ${r.dreht.toFixed(1)}`);
    assert.equal(r.imZug, 0, `${was}, Blick ${yaw}, ${sinn}`);
    assert.ok(!r.fehler.some((f) => f.startsWith('im Fels')), `${was}, Blick ${yaw}: ${r.fehler}`);
  }
});

test('Steht vorn im Weg ein Zug, bleibt sie draußen; bremst einer erst unterwegs, blendet sie rechtzeitig hinaus', () => {
  const steht = (s: number): Solid => { const o = EINS.path.at(s, pose()); return { kind: 'quader', x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz), w: 1.7, d: 9, y0: o.y + 0.1, y1: o.y + 2.8, of: 'zug:fremd' }; };
  const vorn = lauf({ r: EINS, fremd: () => [steht(200)], je: ({ z }) => { if (z.s > 187) z.v = 0; }, dauer: 25 });
  assert.equal(drin(vorn.bilder), 0);
  let da = false;
  const jäh = lauf({ r: EINS, fremd: () => (da ? [steht(203)] : []), je: ({ z }) => { da = z.s > 180; z.v = Math.min(7, Math.max(0, 193 - z.s)); }, dauer: 25 });
  assert.ok(drin(jäh.bilder) > 2);
  assert.equal(jäh.imZug, 0);
  assert.ok(!jäh.bilder.at(-1)!.drin && jäh.bilder.some((b) => b.veil === 1));
});
