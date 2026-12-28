// Rechenzeit: 25 s, spielt drei ganze Kapitel in feinen Schritten
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Ablauf } from '../src/folge/ablauf.ts';
import { FENSTER, papierflieger, VORBEI } from '../src/folge/flieger.ts';
import { richte, winkel } from '../src/folge/erzaehler.ts';
import { lage, unterwegs, type Lage } from '../src/folge/flug.ts';
import { GALLERY_Y, TOWER } from '../src/regions/harzmeer/leuchtturm/masse.ts';
import type { World } from '../src/sim/world.ts';
import { Vorlauf } from '../src/vorlauf.ts';

type Punkt = { readonly t: number; readonly f: Lage; readonly w: World };
/** Spielt ein Kapitel und meldet jeden Schritt, in dem der Flieger zu sehen ist. */
function fliege(id: string, dt: number, je: (p: Punkt) => void, ende = 60): void {
  const k = papierflieger.kapitel.find((q) => q.id === id)!, w = new Vorlauf(k.lage, 5).finish(), a = new Ablauf(k, w, false, true, { bild: () => {}, text: () => {} }), start = w.time;
  while (!a.fertig && w.time - start < ende) {
    a.schritt(w);
    w.step(dt);
    const f = lage(w);
    if (f) je({ t: w.time - start, f, w });
  }
}
const weit = (a: Lage, b: Lage) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const dreh = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

for (const id of ['1', '2', '3']) test(`Papierflieger, Kapitel ${id}: fliegt ohne Sprung und ohne Ruck`, () => {
  let alt: Punkt | null = null, n = 0;
  fliege(id, 1 / 30, (p) => {
    n++;
    if (alt && p.t - alt.t < 0.05) {
      assert.ok(weit(p.f, alt.f) < 1.4, `${p.t.toFixed(2)} s: springt ${weit(p.f, alt.f).toFixed(2)}`);
      // Auf dem Hut dreht er sich mit Herrn Eilig, der darf um die Ecke rennen.
      const d = p.f.hut === 1 ? 0 : Math.max(dreh(p.f.ry, alt.f.ry), dreh(p.f.rx, alt.f.rx), dreh(p.f.rz, alt.f.rz));
      assert.ok(d < 0.22, `${p.t.toFixed(2)} s: dreht um ${d.toFixed(2)}`);
      assert.ok(Math.abs(p.f.k - alt.f.k) < 0.05, `${p.t.toFixed(2)} s: ändert die Größe`);
    }
    alt = p;
  });
  assert.ok(n > 200, `nur ${n} Schritte zu sehen`);
});

test('Papierflieger, Kapitel 1: segelt vor Kommas Fenster vorbei, nicht hindurch', () => {
  let nah: Punkt | null = null;
  fliege('1', 1 / 30, (p) => {
    if (Math.abs(p.f.x - FENSTER.x) < 3 && p.f.y < 6) assert.ok(p.f.z < FENSTER.z - 0.6, `${p.t.toFixed(2)} s: in der Wand`);
    if (!nah && unterwegs(p.w, 'fort') >= VORBEI) nah = p;
  });
  assert.ok(nah);
  const { f } = nah as Punkt;
  assert.ok(Math.hypot(f.x - FENSTER.x, f.y - FENSTER.y, f.z - FENSTER.z) < 2, 'nicht am Fenster');
});

test('Papierflieger, Kapitel 2: sitzt auf der Melone und läuft mit', () => {
  let n = 0;
  fliege('2', 1 / 30, ({ f, w }) => {
    if (f.hut < 1) return;
    n++;
    const e = w.people.eilig;
    assert.ok(Math.hypot(f.x - e.x, f.z - e.z) < 0.15, `${Math.hypot(f.x - e.x, f.z - e.z).toFixed(2)} neben dem Hut`);
  });
  assert.ok(n > 60, `nur ${n} Schritte auf dem Hut`);
});

test('Papierflieger, Kapitel 1: feinere Schritte, derselbe Flug', () => {
  const bei = (dt: number) => {
    const l: Lage[] = [];
    fliege('1', dt, ({ f, w }) => {
      const t = unterwegs(w, 'fort');
      if (t >= l.length + 1) l.push({ ...f, x: f.x, y: f.y, z: f.z });
    });
    return l;
  };
  const grob = bei(1 / 30), fein = bei(1 / 60);
  assert.ok(grob.length > 8);
  assert.equal(fein.length, grob.length);
  // Ein Schritt Versatz ist erlaubt.
  grob.forEach((f, i) => assert.ok(weit(f, fein[i]!) < 1.4, `${i + 1} s: ${weit(f, fein[i]!).toFixed(2)} auseinander`));
});

test('Papierflieger, Kapitel 3: kommt über das Geländer und bleibt vor Quast liegen', () => {
  let alt: Lage | null = null, liegt = 0;
  fliege('3', 1 / 30, ({ f, w, t }) => {
    const vonMitte = Math.hypot(f.x - TOWER[0], f.z - TOWER[2]), über = f.y - TOWER[1] - GALLERY_Y;
    if (Math.abs(vonMitte - 3.12) < 0.15) assert.ok(über > 0.95, `${t.toFixed(2)} s: im Geländer`);
    assert.ok(über > 0.05 || vonMitte > 4, `${t.toFixed(2)} s: im Boden`);
    if (w.regie.ist('flieger', 'gelandet')) {
      if (liegt++ && alt) assert.ok(weit(f, alt) < 1e-6, 'rutscht noch');
      const q = w.people.list.find((p) => p.name === 'Leuchtturmwärter Quast')!;
      assert.ok(Math.hypot(q.x - f.x, q.z - f.z) < 1.8, 'zu weit von Quast');
    }
    alt = f;
  });
  assert.ok(liegt > 60, `liegt nur ${liegt} Schritte`);
});

/** Was außer der `figur` zu sehen sein muss, auch über dem Textstreifen: bei 3.2 der Flieger, bei 4.2 Quast und die Flamme. */
const ZEIGT: readonly { kapitel: string; id: string; was: (w: World) => readonly (readonly [number, number, number])[] }[] = [
  { kapitel: '1', id: '1.3a', was: (w) => { const f = lage(w); return f && unterwegs(w, 'fort') > 0.2 ? [[f.x, f.y, f.z]] : []; } },
  { kapitel: '3', id: '3.2', was: (w) => { const f = lage(w); return f && w.regie.ist('flieger', 'gelandet') ? [[f.x + 0.4, f.y, f.z], [f.x - 0.4, f.y, f.z], [f.x, f.y, f.z + 0.4], [f.x, f.y, f.z - 0.4]] : []; } },
  { kapitel: '4', id: '4.2', was: (w) => { const q = w.people.list.find((p) => p.name === 'Leuchtturmwärter Quast')!; return [[q.x, q.y, q.z], [TOWER[0], TOWER[1] + GALLERY_Y + 5, TOWER[2]]]; } },
];
for (const { kapitel, id, was } of ZEIGT) test(`Papierflieger, ${id}: nichts Wichtiges liegt hinter dem Textstreifen`, () => {
  const k = papierflieger.kapitel.find((q) => q.id === kapitel)!, w = new Vorlauf(k.lage, 5).finish(), a = new Ablauf(k, w, false, true, { bild: () => {}, text: () => {} });
  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  let n = 0;
  while (!a.fertig) {
    a.schritt(w);
    w.step(1 / 30);
    if (a.bild?.e.id !== id || a.dunkel) continue;
    for (const [seite, frei] of [[1280 / 720, 0.85], [390 / 844, 0.75], [844 / 390, 0.77]] as const) {
      const cam = new THREE.PerspectiveCamera(winkel(seite, a.bild.blick), seite, 0.1, 500);
      richte(a.bild, a.anteil(w), w, seite < 1, pos, look);
      cam.setViewOffset(seite, 1, 0, (1 - frei) / 2, seite, 1);
      cam.position.copy(pos);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      for (const [x, y, z] of was(w)) {
        const p = new THREE.Vector3(x, y, z).project(cam), hoch = (1 - p.y) / 2 / frei;
        n++;
        assert.ok(Math.abs(p.x) < 1 && hoch > 0 && hoch < 1 && p.z < 1, `Seite ${seite.toFixed(2)}: bei ${p.x.toFixed(2)} quer, ${hoch.toFixed(2)} von oben`);
      }
    }
  }
  assert.ok(n > 100, `nur ${n} Punkte geprüft`);
});
