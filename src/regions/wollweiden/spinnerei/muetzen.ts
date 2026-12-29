import * as THREE from 'three';
import { clamp } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import { augapfel, pupille } from '../../augen.ts';
import type { Eye, Site } from '../../contract.ts';
import { facing } from '../../place.ts';
import { WAND, bommel, hatRoof, hatTip, type Cottage } from './dorfkern.ts';
import { C, DRY, strand, type V3 } from './kit.ts';
import { hut, schläfrig, type Haus } from './lupfen.ts';

/** Halbmesser des Kopfs, der unter der Mütze steckt */
const KOPF = 1.42, AUGE: readonly V3[] = [[-0.5, 0.42, 1.24], [0.5, 0.42, 1.24]], MUND: V3 = [0, -0.42, 1.36];
type Gesicht = { readonly haut: number; readonly nase: number; readonly dran: (g: Geo) => void };
/** Jedes Haus hat sein eigenes Gesicht: eins mit Brille, eins mit Zöpfchen, eins mit Schnurrbart. */
const GESICHT: Readonly<Record<Haus, Gesicht>> = {
  'zwei-rechts': { haut: 0xf0c49e, nase: C.senf, dran: (g) => {
    for (const s of [-1, 1]) g.torus(0.48, 0.045, s * 0.5, 0.42, 1.42, C.petrol, DRY);
    g.beam([-0.06, 0.46, 1.44], [0.06, 0.46, 1.44], 0.04, C.petrol, DRY);
    for (const s of [-1, 1]) g.beam([s * 0.96, 0.46, 1.4], [s * 1.28, 0.42, 0.5], 0.035, C.petrol, DRY);
    for (const a of [-0.5, 0, 0.5]) strand(g, [[a * 0.3, 1.36, 0], [a * 0.7, 1.75, 0.1], [a * 1.1, 1.62, 0.25]], 0.05, C.creme, { n: 8, snow: 0 });
  } },
  'zwei-links': { haut: 0xf4cfb0, nase: C.rosa, dran: (g) => {
    // Ein Zöpfchen mit Schleife, das endlich einmal Luft bekommt
    strand(g, [[0, 1.3, 0], [0.05, 1.75, 0], [0.3, 1.95, 0.1], [0.5, 1.75, 0.15]], 0.12, C.ziegel, { n: 10, seg: 7, snow: 0 });
    for (const s of [-1, 1]) g.ball(0.17, s * 0.16, 1.42, 0.06, C.rosa, { snow: 0, sy: 0.7, sz: 0.5 }, 8);
    for (const s of [-1, 1]) for (const [x, y] of [[0.62, -0.12], [0.8, -0.02], [0.78, -0.22]] as const) g.ball(0.045, s * x, y, Math.sqrt(KOPF ** 2 - x * x - y * y), 0xc07a52, DRY, 4);
  } },
  'eine-fallen': { haut: 0xe6b48c, nase: C.ziegel, dran: (g) => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) strand(g, [[s * 0.06, -0.2 - i * 0.03, 1.44], [s * 0.45, -0.22 - i * 0.06, 1.4], [s * 0.82, -0.06 - i * 0.09, 1.16]], 0.085, i % 2 ? C.stein : C.creme, { n: 8, seg: 6, snow: 0 });
    for (const s of [-1, 1]) strand(g, [[s * 0.3, 0.88, 1.12], [s * 0.52, 0.94, 1.06], [s * 0.74, 0.86, 0.96]], 0.07, C.creme, { n: 6, seg: 6, snow: 0 });
  } },
};
const nase = (haus: Haus) => (g: Geo): void => {
  const { haut, nase: farbe, dran } = GESICHT[haus];
  // Nachts scheint das Licht aus dem Haus von unten aufs Gesicht. Die Lampe am Boden reicht nicht so hoch.
  g.glow = 0.2; g.q = -1;
  g.ball(KOPF, 0, 0, 0, haut, { snow: 0, sy: 1.02 }, 18);
  for (const s of [-1, 1]) g.ball(0.2, s * 0.86, -0.1, 1.1, 0xe58a86, { snow: 0, sz: 0.3, ry: s * 0.66 }, 8);
  // Die Nase ist ein Knopf.
  g.at(0, 0.04, KOPF + 0.02, 0, () => g.cyl(0.2, 0.2, 0.1, 0, -0.05, 0, farbe, { rx: Math.PI / 2, snow: 0 }, 14));
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.ball(0.028, x * 0.06, 0.04 + y * 0.06, KOPF + 0.075, C.dunkel, DRY, 4);
  dran(g);
};
const lacht = (g: Geo): void => strand(g, [[-0.42, 0.12, -0.08], [-0.22, -0.06, 0], [0, -0.12, 0.02], [0.22, -0.06, 0], [0.42, 0.12, -0.08]], 0.05, C.ziegel, { n: 9, seg: 5, snow: 0 });
const oh = (g: Geo): void => { g.ball(0.19, 0, 0, 0, C.ziegel, { snow: 0, sz: 0.4 }, 9); g.ball(0.13, 0, 0, 0.04, C.dunkel, { snow: 0, sz: 0.4 }, 9); };

/** Von hier an zählt niemand mehr Maschen, wie bei den Nahdetails des Hauses. */
const NAH = 95;
const VORN = new THREE.Vector3(), HOCH = new THREE.Vector3(0, 1, 0), DREH = new THREE.Quaternion();

/** Mütze, Kopf und Licht eines Mützenhauses. Die Mütze steht immer da, der Rest nur, solange sie gelüpft ist. */
export function mützenkopf(site: Site, haus: Haus, o: Cottage, [x, y, z]: V3, ry: number): { readonly group: THREE.Group; update(w: World, eye: Eye, bommelLos: boolean): void } {
  const group = new THREE.Group();
  group.applyMatrix4(facing(x, y + WAND, z, ry));
  const kappe = (g: Geo, fein: boolean): void => {
    hatRoof(g, o.kind, o.w, o.d, 0, 'grund');
    if (!o.loose) bommel(o.kind, 'grund')(g);
    if (!fein) return;
    hatRoof(g, o.kind, o.w, o.d, 0, 'maschen');
    const [tx, ty] = hatTip(o.kind);
    if (!o.loose) bommel(o.kind, 'maschen')(g);
    else strand(g, [[tx, ty - 0.45, 0], [tx + 0.1, ty - 0.12, 0.05], [tx + 0.32, ty - 0.05, 0.1], [tx + 0.42, ty - 0.3, 0.12]], 0.04, C.creme, { n: 10, snow: 0 });
  };
  const deckel = site.part([{ draw: (g) => kappe(g, true), until: NAH }, { draw: (g) => kappe(g, false), until: Infinity }]);
  const los = o.loose ? site.part((g) => { bommel(o.kind, 'grund')(g); bommel(o.kind, 'maschen')(g); }) : null;
  if (los) deckel.add(los);
  const kopf = site.part(nase(haus)), augen = AUGE.map(() => site.part(augapfel)), pupillen = AUGE.map(() => site.part(pupille)), mund = site.part(lacht), staunt = site.part(oh);
  augen.forEach((a, i) => { a.position.set(...AUGE[i]!); a.rotation.y = i ? 0.3 : -0.3; pupillen[i]!.position.z = 0.1; a.add(pupillen[i]!); kopf.add(a); });
  for (const m of [mund, staunt]) m.position.set(...MUND), kopf.add(m);
  // Warmes Licht aus dem Haus, solange der Deckel offen ist
  const schein = site.part((g) => g.box(o.w - 0.1, 0.04, o.d - 0.1, 0, 0, 0, C.warm, { snow: 0, glow: -0.8 }));
  schein.position.y = 0.01;
  group.add(deckel, kopf, schein);
  const vor = 2.2 + o.d / 2, lampe = site.lamp({ x: x + Math.sin(ry) * vor, z: z + Math.cos(ry) * vor, r: 5.5, color: 0xffb066, power: 0, on: () => 1 });
  let zuletzt = -Infinity;
  return {
    group,
    update: (w, eye, bommelLos) => {
      const da = hut(w, haus, eye.calm), offen = da !== null;
      if (los) los.visible = !bommelLos;
      kopf.visible = schein.visible = offen;
      lampe.power = offen ? (schläfrig(w) ? 0.8 : 0.5) * da.hut.kopf : 0;
      if (!da) { deckel.position.set(0, 0, 0); deckel.quaternion.identity(); return; }
      const { hoch, kippt, schwenkt, dreht, kopf: raus, schüttelt, blind } = da.hut, t = w.time - da.zuletzt;
      // Das Haus sieht den an, der tippt, und zieht die Mütze von ihm weg nach hinten.
      const zu = Math.atan2(eye.x - x, eye.z - z) - ry, s = Math.sin(zu), c = Math.cos(zu);
      deckel.position.set(-s * kippt * 1.7, hoch, -c * kippt * 1.7);
      deckel.quaternion.setFromAxisAngle(VORN.set(c, 0, -s), -kippt).multiply(DREH.setFromAxisAngle(VORN.set(s, 0, c), schwenkt)).multiply(DREH.setFromAxisAngle(HOCH, dreht));
      kopf.position.y = -1.5 + 2.65 * clamp(raus);
      kopf.rotation.y = zu + schüttelt;
      const müde = schläfrig(w) ? 0.55 : 1, blinzelt = blind < 0.5 && t % 1.7 > 1.55 ? 0.1 : müde;
      augen.forEach((a, i) => { const k = 1.75 * (blind > 0.02 ? 1.12 : 1); a.scale.set(k, k * blinzelt, 1.4); pupillen[i]!.position.y = 0.06 * (1 - blind); });
      mund.visible = blind < 0.4;
      staunt.visible = !mund.visible;
      // Beim ersten Ruck rieselt der Schnee vom Bündchen.
      if (da.zuletzt > zuletzt) {
        zuletzt = da.zuletzt;
        if (t < 0.5 && !eye.calm) for (let i = 0; i < 16; i++) {
          const a = i * 2.39996, r = o.w / 2 + 0.6;
          site.puff(x + Math.sin(a) * r, y + WAND + 0.3, z + Math.cos(a) * r, 0.28 + (i % 3) * 0.12, 1.25, 1.1, -1.4, Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.15);
        }
      }
    },
  };
}
