import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import type { Step } from '../../contract.ts';
import { WARE } from '../../model.ts';
import { knit, rnd, strand, type V3 } from '../spinnerei/kit.ts';
import { surface } from '../schafweide/kit.ts';
import { HÜGEL } from './lage.ts';
import { TIEF, buckel, haut } from './wolle.ts';

/*
 * Das fünfzehnte Schaf. Zwirn hält es für einen Hügel, und wer schläft, widerspricht nicht.
 * Alles liegt um den Fuß unter der Körpermitte, +z zeigt zum Kopf.
 */
const T = { wolle: 0xf1e6cf, tief: 0xd9c7a8, gesicht: 0x54433f, schnauze: 0x67534d, huf: 0x2e2422, ohr: 0xd99a92, lid: 0xf1e6cf, petrol: 0x2c5a63, senf: 0xdda236 } as const;
const TAU = Math.PI * 2;
/** Die Wolle glimmt nachts ein wenig, sonst wäre das Schaf von Weitem ein dunkler Stein. */
const SCHIMMER = 0.14;

const { rz, mitte } = HÜGEL;
const dunkel = new THREE.Color(T.tief), hell = new THREE.Color(T.wolle), ton = new THREE.Color();
const körper = (nu: number, nv: number) => (g: Geo): void => {
  surface(g, nu, nv, haut, T.wolle, { flip: true, snow: 0.3, glow: SCHIMMER, stuff: 'wolle', tint: (i, j) => {
    const a = ((i + 0.5) / nu) * TAU, t = ((j + 0.5) / nv) * TIEF, s = Math.sin(t);
    return ton.copy(dunkel).lerp(hell, Math.min(1, buckel(Math.sin(a) * s, Math.cos(t), Math.cos(a) * s) * 1.25)).getHex();
  } });
  // Stummelschwanz
  g.ball(1.5, 0, mitte + 0.6, -rz * 1.02, T.wolle, { snow: 0.3, sy: 0.85 }, 10);
};
/** Weiche Büschel: flache Kuppen, am Rand in die Fläche geschmiegt, damit das Licht darüberfließt statt an Kanten zu springen. */
const ECKEN = 6;
const büschel = (g: Geo, orte: Iterable<readonly [p: V3, n: V3, breit: number, hoch: number, farbe: number]>, { rand, neigt, ...o }: { snow: number; glow?: number; /** Helligkeit in den Ritzen */ rand: number; /** Wie rund das Licht jedes Büschel zeigt */ neigt: number }): void => {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], n = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3();
  let i = 0;
  for (const [p, [nx, ny, nz], breit, hoch, farbe] of orte) {
    n.set(nx, ny, nz);
    s.set(rnd(i, 1) - 0.5, rnd(i, 2) - 0.5, rnd(i, 3) - 0.5).cross(n).normalize();
    t.crossVectors(n, s);
    ton.set(farbe);
    const ecke = (k: number): void => {
      const w = (k / ECKEN) * TAU, r = breit * (0.86 + 0.28 * rnd(i, 5 + (k % ECKEN))), x = Math.cos(w), y = Math.sin(w), d = (q: 'x' | 'y' | 'z') => s[q] * x + t[q] * y;
      pos.push(p[0] + d('x') * r - n.x * 0.1, p[1] + d('y') * r - n.y * 0.1, p[2] + d('z') * r - n.z * 0.1);
      nor.push(n.x + d('x') * neigt, n.y + d('y') * neigt, n.z + d('z') * neigt);
      col.push(ton.r * rand, ton.g * rand, ton.b * rand);
    };
    for (let k = 0; k < ECKEN; k++) {
      ecke(k); ecke(k + 1);
      pos.push(p[0] + n.x * hoch, p[1] + n.y * hoch, p[2] + n.z * hoch); nor.push(n.x, n.y, n.z); col.push(ton.r * 1.02, ton.g * 1.02, ton.b * 1.02);
    }
    i++;
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, { ...o, stuff: 'wolle' });
};
/** Punkte rundum, gleichmäßig verteilt. `ab`: so weit nach unten, 1 oben … −1 unten */
const verteilt = (i: number, zahl: number, ab: number): { y: number; a: number } => ({ y: 1 - ((1 - ab) * (i + 0.5)) / zahl, a: i * 2.39996 + rnd(i) * 0.4 });
function* aufDerHaut(zahl: number, breit: number): Generator<readonly [V3, V3, number, number, number]> {
  const p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < zahl; i++) {
    const { y, a } = verteilt(i, zahl, -0.62), u = (((a / TAU) % 1) + 1) % 1, v = Math.acos(y) / TIEF;
    p.set(...haut(u, v)); q.set(...haut(u + 0.004, v)).sub(p); n.set(...haut(u, v + 0.004)).sub(p).cross(q).normalize();
    if (n.dot(t.set(p.x, p.y - mitte, p.z)) < 0) n.negate();
    yield [[p.x, p.y, p.z], [n.x, n.y, n.z], breit * (0.8 + 0.4 * rnd(i, 4)), 0.13 + rnd(i, 9) * 0.07, i % 3 ? T.wolle : 0xf5ebd6];
  }
}
/** Bommel der Mütze: rund, die Locken macht der Werkstoff. */
const bommel = (fein: boolean) => (g: Geo): void => surface(g, fein ? 26 : 10, fein ? 16 : 7, (u, v) => {
  const a = u * TAU, t = 0.001 + v * (Math.PI - 0.002);
  return [Math.cos(a) * Math.sin(t) * DICK, Math.cos(t) * DICK, Math.sin(a) * Math.sin(t) * DICK];
}, HELLROT, { ...matt, stuff: 'wolle', tint: (i, j) => ton.set(HELLROT).multiplyScalar(0.9 + 0.2 * rnd(i, j)).getHex() });
const HELLROT = new THREE.Color(WARE.band).lerp(new THREE.Color(0xffffff), 0.04).getHex();

/** Schlafmütze, unten weit, nach rechts gekippt */
const mütze = (u: number, v: number): V3 => {
  const a = -u * TAU, r = 1.95 * (1 - v) ** 0.8 + 0.1, kipp = Math.max(0, v - 0.25);
  return [Math.cos(a) * r + kipp ** 1.5 * 5, 1 + v * 3.6 - kipp ** 2 * 5.6, 1.1 + Math.sin(a) * r * 1.02 - v * 0.9];
};
const ringel = (_: number, r: number): number => (r < 2 ? T.lid : Math.floor((r - 2) / 2) % 2 ? T.senf : T.petrol);
const [BX, BY, BZ] = mütze(0.5, 1), BOMMEL: V3 = [BX + 0.3, BY - 0.7, BZ - 0.7], DICK = 0.95;
/** Unterkante der Hufe unter dem Hals, etwas eingedrückt */
export const HUFE = -2.77;
const matt = { snow: 0 } as const;

/* ------------------------------------------------------------- Augen */
/** Mitte des Augapfels am Kopf, zur Seite gedreht. Wach wird das rechte des Schafs (−x), über das linke rutscht die Mütze. */
export const AUGE = { x: 0.98, y: 0.84, z: 2.97, ry: 0.22 } as const;
const APFEL = 0.55;
/** So hoch steht die Lidkante über der Waagerechten, im Bogenmaß, wenn das Auge zu ist: ein Bogen wie im Schlaf */
const KANTE = -0.44;
/** Kugelkappe um die Drehachse x: vom Winkel `von` an eine halbe Kugel weit, `rand` ist die Kante */
const kappe = (g: Geo, r: number, von: number, n: number, color: number): void =>
  surface(g, n, n, (u, v) => { const a = v * Math.PI, e = von + u * Math.PI; return [-Math.cos(a) * r, Math.sin(a) * Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r]; }, color, { ...matt, flip: true });
const oberlid = (fein: boolean) => (g: Geo): void => {
  const n = fein ? 14 : 8, r = APFEL + 0.05, rand = (q: number, k = 1): V3 => { const a = (q + 1) * Math.PI / 2; return [-Math.cos(a) * r * k, Math.sin(a) * Math.sin(KANTE) * r * k, Math.sin(a) * Math.cos(KANTE) * r * k]; };
  kappe(g, r, KANTE, n, T.gesicht);
  strand(g, [-0.86, -0.45, 0, 0.45, 0.86].map((q) => rand(q)), 0.075, T.lid, { ...matt, n: 8, seg: 5 });
  if (fein) for (const q of [-0.6, 0, 0.6]) { const [x, y, z] = rand(q, 1.02); g.beam([x, y, z], [x * 1.18, y - 0.24, z + 0.12], 0.034, T.lid, matt); }
};
const unterlid = (fein: boolean) => (g: Geo): void => kappe(g, APFEL + 0.035, KANTE - Math.PI, fein ? 14 : 8, T.gesicht);
/** Runder Fleck auf dem Augapfel, `w` halbe Öffnung im Bogenmaß, um den Punkt (a quer, e hoch) */
const fleck = (g: Geo, r: number, w: number, a: number, e: number, color: number, n: number, glow = 0): void => {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-e, a, 0, 'YXZ')), p = new THREE.Vector3();
  // Groß gerechnet und verkleinert: Für so kleine Felder findet `surface` sonst keine Normale.
  g.at(0, 0, 0, 0, () => surface(g, n, 4, (u, v) => { const q = u * TAU, t = v * w + 1e-3; p.set(Math.cos(q) * Math.sin(t), Math.sin(q) * Math.sin(t), Math.cos(t)).multiplyScalar(r * 50).applyMatrix4(m); return [p.x, p.y, p.z]; }, color, { snow: 0, glow, flip: true }), 1 / 50);
};
const pupille = (fein: boolean) => (g: Geo): void => {
  const n = fein ? 22 : 10;
  fleck(g, APFEL + 0.008, 0.76, 0, 0, 0x15110f, n);
  fleck(g, APFEL + 0.018, 0.2, -0.3, 0.34, 0xffffff, fein ? 14 : 8, 0.5);
  if (fein) fleck(g, APFEL + 0.018, 0.09, 0.32, -0.26, 0xffffff, 10, 0.3);
};

/** Das zweite Auge ganz, Apfel und Pupille. Es ist nur im Film offen zu sehen. */
const auge = (fein: boolean) => (g: Geo): void => { g.ball(APFEL, 0, 0, 0, 0xfbf7ec, matt, fein ? 12 : 8); pupille(fein)(g); };

/* --------------------------------------------------------- Schnauze */
/** Mitte und Halbachsen. Das Maul teilt sie an der Lächellinie, geschlossen sieht man keine Naht. */
const S = { y: -0.65, z: 3.55, rx: 1.53, ry: 1.2, rz: 1.35 } as const;
/** Gelenk des Unterkiefers */
export const GELENK: V3 = [0, -0.72, 2.6];
const MUND = 0.52;
/** Höhe der Lächellinie über der Schnauzenmitte, `a` = Richtung, 0 vorn */
const linie = (a: number): number => { const k = Math.min(1, Math.abs(a) / MUND); return -0.4 + 0.36 * k * k; };
const schnauze = (a: number, t: number): V3 => [Math.sin(a) * Math.sin(t) * S.rx, S.y + Math.cos(t) * S.ry, S.z + Math.cos(a) * Math.sin(t) * S.rz];
const schnitt = (a: number): number => Math.acos(linie(a) / S.ry);
const rundum = (u: number): number => (u - 0.5) * TAU;
/** Innenseite vom Rand zur Mitte bei (0, y, z) */
const innen = (y: number, z: number) => (u: number, v: number): V3 => { const a = rundum(u), [px, py, pz] = schnauze(a, schnitt(a)), k = 1 - v, w = Math.sin(v * Math.PI / 2); return [px * k * 0.995, py + (y - py) * w, z + (pz - z) * k]; };
const RACHEN = 0x8c3444, ZUNGE = 0xe08a92;
const kiefer = (fein: boolean) => (g: Geo): void => {
  const n = fein ? 34 : 20, um = (f: (u: number, v: number) => V3) => (u: number, v: number): V3 => { const [x, y, z] = f(u, v); return [x - GELENK[0], y - GELENK[1], z - GELENK[2]]; };
  surface(g, n, fein ? 7 : 5, um((u, v) => { const a = rundum(u), t = schnitt(a); return schnauze(a, t + v * (Math.PI - t - 0.001)); }), T.schnauze, { ...matt, flip: true });
  surface(g, n, 4, um(innen(-1.5, 3.4)), RACHEN, { ...matt, both: true });
  g.ball(0.62, -GELENK[0], -1.27 - GELENK[1], 3.95 - GELENK[2], ZUNGE, { ...matt, sx: 0.9, sy: 0.32, sz: 1.05 }, fein ? 14 : 8);
};

/** Schädel als langes Ei. Hinter dem Maul ist er ausgehöhlt, sonst sähe man ihn, sobald es aufgeht. */
const stirn = (u: number, v: number): V3 => { const a = rundum(u), t = 0.001 + v * (Math.PI - 0.002), y = Math.cos(t) * 2.06, z = Math.cos(a) * Math.sin(t) * 2.52; return [Math.sin(a) * Math.sin(t) * 2, y * 0.993 - z * 0.12, 1.5 + z * 0.993 + y * 0.12]; };
const höhle = (x: number, y: number): number => {
  const q = (x / S.rx) ** 2 + ((y - S.y) / S.ry) ** 2;
  // Bis an die Rückseite der Schnauze und nicht weiter, sonst klaffte daneben ein Spalt.
  return q < 1 ? Math.max(2.5, S.z - S.rz * Math.sqrt(1 - q) + 0.1) + 2 * Math.min(1, Math.max(0, (y + 0.55) / 0.45)) : Infinity;
};
/** Ursprung am Hals auf Höhe der Vorderbeine */
const kopf = (fein: boolean) => (g: Geo): void => {
  const n = fein ? 15 : 10, m = fein ? 34 : 20;
  surface(g, m, n, (u, v) => { const [x, y, z] = stirn(u, v); return [x, y, Math.min(z, höhle(x, y))]; }, T.gesicht, { ...matt, flip: true, tint: (i, j) => { const [x, y, z] = stirn((i + 0.5) / m, (j + 0.5) / n); return y < -0.25 && y > -1.6 && (x / S.rx) ** 2 + ((y - S.y) / S.ry) ** 2 + ((z - S.z) / S.rz) ** 2 < 0.85 ? RACHEN : T.gesicht; } });
  surface(g, m, fein ? 9 : 6, (u, v) => { const a = rundum(u); return schnauze(a, 0.001 + v * (schnitt(a) - 0.001)); }, T.schnauze, { ...matt, flip: true });
  surface(g, m, 4, innen(-0.35, 3.3), RACHEN, { ...matt, both: true });
  // Die Lächellinie sitzt an der Oberlippe
  strand(g, [-1, -0.5, 0, 0.5, 1].map((q): V3 => { const a = q * MUND, [x, y, z] = schnauze(a, schnitt(a)); return [x, y, z + 0.01]; }), 0.05, T.huf, { ...matt, n: 12, seg: 4 });
  for (const s of [-1, 1]) {
    g.ball(1.35, s * 2.75, 0.05, 1.05, T.gesicht, { ...matt, sx: 1.1, sy: 0.3, sz: 0.58, rz: s * -0.62, ry: s * 0.2 }, fein ? 10 : 7);
    g.ball(1.05, s * 2.8, 0.13, 1.22, T.ohr, { ...matt, sx: 1.05, sy: 0.24, sz: 0.5, rz: s * -0.62, ry: s * 0.2 }, fein ? 8 : 6);
    g.ball(0.13, s * 0.42, -0.3, 4.84, T.huf, matt, 6);
  }
  g.at(-AUGE.x, AUGE.y, AUGE.z, -AUGE.ry, () => g.ball(APFEL, 0, 0, 0, 0xfbf7ec, matt, fein ? 18 : 10));
};
/** Vorderbeine unter dem Kinn, Hufe nach vorn. Sie bleiben liegen, wenn sich der Kopf hebt. */
const beine = (fein: boolean) => (g: Geo): void => {
  for (const m of [-1, 1]) {
    g.beam([m * 1.5, -1.85, -5], [m * 1.05, -2.15, 4.1], 0.68, T.gesicht, matt);
    g.ball(0.74, m * 1.03, -2.13, 4.5, T.huf, { ...matt, sz: 1.25 }, fein ? 12 : 7);
  }
};
const schlafmütze = (fein: boolean) => (g: Geo): void => {
  knit(g, fein ? 22 : 14, fein ? 14 : 12, mütze, ringel, 'grund', { snow: 0.25 });
  if (fein) knit(g, 22, 14, mütze, ringel, 'maschen', { snow: 0.25 });
};
/**
 * Die Mütze rutscht, `k` von 0 bis 1: Sie kippt um einen Punkt hinter dem linken Ohr und dehnt sich dabei nach vorn.
 * Punkt, Winkel und Dehnung sind gesucht, nicht geschätzt: Weder Schädel noch Ohr stechen durch, der Zipfel hängt vor der Wolle, die Bommel
 * liegt nicht tiefer darin als in Ruhe, und nur das linke Auge verschwindet. Wer einen Wert ändert, sieht von vorn und von der Seite nach.
 */
const RAND = new THREE.Vector3(2.79, 1, -1.26), DEHNT = new THREE.Vector3(1, 1.01, 1.18), EINS = new THREE.Vector3(1, 1, 1);
export function rutscht(mütze: THREE.Object3D, bommel: THREE.Object3D, k: number): void {
  mütze.rotation.set(0.28 * k, 0.24 * k, -0.47 * k, 'ZXY');
  mütze.scale.lerpVectors(EINS, DEHNT, Math.min(1, k * 2.2));
  mütze.position.copy(RAND).negate().multiply(mütze.scale).applyEuler(mütze.rotation).add(RAND);
  // Rund bleibt die Bommel auch an der gedehnten Mütze.
  bommel.position.set(...BOMMEL);
  bommel.scale.set(1, 1, 1).divide(mütze.scale);
}
const WOLLIG = { snow: 0.2, glow: SCHIMMER, rand: 0.96, neigt: 0.22 } as const;
export const KÖRPER: readonly Step[] = [{ draw: (g) => { körper(58, 32)(g); büschel(g, aufDerHaut(850, 0.6), WOLLIG); }, until: 95 }, { draw: (g) => { körper(36, 18)(g); büschel(g, aufDerHaut(150, 1.1), WOLLIG); }, until: Infinity }];
const stufen = (d: (fein: boolean) => (g: Geo) => void): readonly Step[] => [{ draw: d(true), until: 95 }, { draw: d(false), until: Infinity }];
export const KOPF = { schädel: stufen(kopf), beine: stufen(beine), mütze: stufen(schlafmütze), bommel: stufen(bommel), kiefer: stufen(kiefer), oberlid: stufen(oberlid), unterlid: stufen(unterlid), pupille: stufen(pupille), auge: stufen(auge) } as const;
