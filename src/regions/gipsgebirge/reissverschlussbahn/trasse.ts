import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { matMoving } from '../../../view/material.ts';
import type { LampSpot } from '../../model.ts';
import { C, DRY, klotz, knopf, loft, put, stab, stumpf, type Model, type V3 } from './kit.ts';

/**
 * Die Trasse ist ein Reißverschluss entlang einer beliebigen Raumkurve. Überall geschlossen, nur um einen Wagen herum offen:
 * Die Zähne weichen vor dem Schieber aus und greifen hinter dem letzten Abteil wieder ineinander.
 * In der Ausweiche teilt sich der Verschluss in zwei. Seite 1 liegt links der Bergfahrt, −1 rechts.
 */
export type Seite = 1 | -1;
/** `at` ist die Bogenlänge des Schiebers ab Tal, in Einheiten der Raumkurve. */
export type Fahrt = { readonly at: number; readonly seite: Seite };
export type TrasseOpts = {
  readonly points: readonly V3[];
  /** Ausweiche von … bis, als Bogenlänge. Mindestens 26 lang, möglichst gerade und flach. */
  readonly ausweiche?: readonly [from: number, to: number];
  /** Gelände. Bestimmt, wie tief der Damm hinabreicht. Unter der Trasse (bis 3 beiderseits) muss es mindestens 1 unter der Kurve liegen, sonst füllt es den Spalt. */
  readonly boden?: (x: number, z: number) => number;
};
export type Ort = { readonly x: number; readonly y: number; readonly z: number; /** Richtung bergauf */ readonly ry: number; /** Steigung in rad */ readonly steigung: number };
export type Trasse = {
  readonly len: number;
  readonly steilste: number;
  readonly model: Model;
  readonly zaehne: { readonly count: number; readonly draw: (g: Geo) => void; readonly lage: (i: number, wagen: readonly Fahrt[], out: THREE.Matrix4) => THREE.Matrix4 };
  readonly ort: (at: number, seite?: Seite, quer?: number, hoch?: number) => Ort;
};

/** Halbe Breite der Trasse mit Damm, Zahnoberkante über der Kurve */
export const BREITE = 3, ZAHN_Y = 0.31;
/** Wie weit der offene Bereich vor und hinter den Schieber reicht, und worüber er ausläuft */
export const VORN = 1.5, HINTEN = 9.7, AUSLAUF = 2.4;
const TEILUNG = 1, AUF = 0.64, WEICHE = 2.3, INNEN_KANTE = 1.2, AUSSEN_KANTE = 1.98;
const Y = new THREE.Vector3(0, 1, 0);

type Zahn = { readonly s: number; /** Hälfte: 1 links, −1 rechts der Zahnmitte */ readonly h: Seite; /** Zu welchem Gleis der Ausweiche er gehört */ readonly gleis: Seite; readonly k: number; readonly dy: number };

export function reissverschluss(o: TrasseOpts): Trasse {
  const curve = new THREE.CatmullRomCurve3(o.points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  curve.arcLengthDivisions = 1200;
  const len = curve.getLength(), [w0, w1] = o.ausweiche ?? [Infinity, Infinity];
  // Stützstellen vorab, damit eine Abfrage je Bild nur eine Mischung kostet
  const N = Math.ceil(len / 0.25), step = len / N;
  const P = Array.from({ length: N + 1 }, (_, i) => curve.getPointAt(i / N));
  const T = P.map((_, i) => P[Math.min(N, i + 1)]!.clone().sub(P[Math.max(0, i - 1)]!).normalize());
  const steilste = Math.max(...T.map((t) => Math.atan2(Math.abs(t.y), Math.hypot(t.x, t.z))));
  const mix = (list: readonly THREE.Vector3[], s: number, out: THREE.Vector3) => {
    const f = clamp(s / step, 0, N - 1e-6), i = Math.floor(f);
    return out.lerpVectors(list[i]!, list[i + 1]!, f - i);
  };
  const p = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3();
  const frame = (s: number) => {
    mix(P, s, p);
    mix(T, s, t).normalize();
    n.crossVectors(Y, t).normalize();
    u.crossVectors(t, n);
  };
  /** Abstand der beiden Gleise von der Mitte */
  const spreiz = (s: number): number => WEICHE * smooth(w0, w0 + 9, s) * (1 - smooth(w1 - 9, w1, s));
  const punkt = (s: number, quer: number, hoch: number): V3 => {
    frame(s);
    return [p.x + n.x * quer + u.x * hoch, p.y + n.y * quer + u.y * hoch, p.z + n.z * quer + u.z * hoch];
  };

  const offen = (z: Zahn, s: number, wagen: readonly Fahrt[]): number => {
    let a = 0;
    for (const w of wagen) {
      // An der Gabel macht auch die Hälfte des anderen Gleises Platz, aber nur so weit, wie es ihr Abstand noch verlangt.
      const weit = w.seite === z.gleis ? AUF : Math.max(0, AUF - 2 * spreiz(s)), d = s - w.at;
      a = Math.max(a, weit * smooth(-HINTEN - AUSLAUF, -HINTEN, d) * (1 - smooth(VORN, VORN + AUSLAUF, d)));
    }
    return a;
  };

  const zaehne: Zahn[] = [];
  for (const h of [1, -1] as const) {
    const m = Math.floor((len - 1.2) / TEILUNG);
    for (let i = 0; i < m; i++) zaehne.push({ s: 0.6 + (i + (h > 0 ? 0.25 : 0.75)) * TEILUNG, h, gleis: h, k: 1, dy: (i % 2) * 0.006 });
  }
  // Innere Hälften der Ausweiche: Sie wachsen aus der Gabel heraus und schrumpfen wieder hinein.
  if (o.ausweiche) for (const gleis of [1, -1] as const) {
    const h: Seite = gleis > 0 ? -1 : 1;
    for (let i = 0; i < (len - 1.2) / TEILUNG; i++) {
      const s = 0.6 + (i + (h > 0 ? 0.25 : 0.75)) * TEILUNG, k = spreiz(s) / WEICHE;
      if (k > 0.45) zaehne.push({ s, h, gleis, k, dy: (i % 2) * 0.006 });
    }
  }
  const bx = new THREE.Vector3(), bz = new THREE.Vector3(), by = new THREE.Vector3();
  const lage: Trasse['zaehne']['lage'] = (i, wagen, out) => {
    const z = zaehne[i]!, quer = (s: number) => z.gleis * spreiz(s) + z.h * offen(z, s, wagen);
    const q = quer(z.s), slope = (quer(z.s + 0.2) - quer(z.s - 0.2)) / 0.4;
    frame(z.s);
    bx.copy(n).multiplyScalar(z.h * z.k);
    bz.copy(t).addScaledVector(n, slope).multiplyScalar(z.h);
    by.copy(u);
    return out.makeBasis(bx, by, bz).setPosition(p.x + n.x * q + u.x * z.dy, p.y + n.y * q + u.y * z.dy, p.z + n.z * q + u.z * z.dy);
  };

  const ort: Trasse['ort'] = (at, seite = 1, quer = 0, hoch = 0) => {
    const q = (s: number) => seite * spreiz(s) + quer, d = (q(at + 0.3) - q(at - 0.3)) / 0.6;
    frame(at);
    const dx = t.x + n.x * d, dz = t.z + n.z * d;
    return { x: p.x + n.x * q(at) + u.x * hoch, y: p.y + u.y * hoch, z: p.z + n.z * q(at) + u.z * hoch, ry: Math.atan2(dx, dz), steigung: Math.asin(clamp(t.y, -1, 1)) };
  };

  /** Streifen gleichen Querschnitts von a bis b; `form` liefert je Stelle die Ecken (quer, hoch). `weg` nennt Seiten, die niemand sieht. */
  const streifen = (g: Geo, a: number, b: number, form: (s: number) => readonly (readonly [number, number])[], color: number, snow: number, weg: readonly number[] = [], every = 1) => {
    const m = Math.max(1, Math.round((b - a) / every));
    put(g, loft(Array.from({ length: m + 1 }, (_, i) => { const s = lerp(a, b, i / m); return form(s).map(([q, h]) => punkt(s, q, h)); }), false, { seiten: weg }), color, { snow });
  };
  const tief = (s: number, quer: number): number => {
    const [x, y, z] = punkt(s, quer, 0);
    return Math.min(-0.9, (o.boden?.(x, z) ?? y - 0.4) - y - 0.7);
  };
  const lampen: LampSpot[] = [];
  const every = Math.max(8, len / 9);
  for (let s = 5, i = 0; s < len - 3; s += every, i++) {
    const h: Seite = i % 2 ? 1 : -1, [x, y, z] = punkt(s, h * (spreiz(s) + 2.55), 1.9);
    lampen.push({ x, y, z, r: 5, color: C.warm, power: 0.6 });
  }

  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0;
  for (const q of P) {
    x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); top = Math.max(top, q.y);
  }
  const rand = BREITE + (o.ausweiche ? WEICHE : 0);

  const model: Model = {
    name: 'Reißverschlussbahn',
    area: { x0: x0 - rand, x1: x1 + rand, z0: z0 - rand, z1: z1 + rand, top: top + 5 },
    base: (g) => {
      // Damm aus zwei Wangen, dazwischen nichts als dunkle Tiefe
      for (const h of [1, -1] as const) {
        streifen(g, 0, len, (s) => { const e = h * (spreiz(s) + 1.95), a = tief(s, h * (spreiz(s) + BREITE)); return [[e, 0.04], [e + h * 0.5, 0.17], [e + h * 0.8, 0.05], [e + h * 1.35, a], [e - h * 0.15, a]]; }, C.gips, 0.7, [3]);
        streifen(g, 0, len, (s) => { const e = h * spreiz(s); return [[e + h * INNEN_KANTE, 0.13], [e + h * AUSSEN_KANTE, 0.13], [e + h * (AUSSEN_KANTE + 0.06), 0], [e + h * (INNEN_KANTE + 0.1), 0.08]]; }, C.bandHell, 0.12);
      }
      streifen(g, 0, len, (s) => { const e = spreiz(s) + 1.96; return [[-e, -0.5], [e, -0.5], [e, -0.8], [-e, -0.8]]; }, C.dunkel, 0, [1, 2, 3]);
      if (o.ausweiche) {
        // Mittelstreifen: hier sind die beiden inneren Bänder aufeinandergenäht
        const [a, b] = mitte();
        streifen(g, a, b, (s) => { const e = (spreiz(s) * (WEICHE - INNEN_KANTE)) / WEICHE; return [[-e, 0.13], [0, 0.2], [e, 0.13], [e * 0.9, 0.07], [-e * 0.9, 0.07]]; }, C.bandHell, 0.12);
      }
      // Stecknadeln halten das Band am Berg und tragen das Licht
      for (const l of lampen) {
        g.cyl(0.05, 0.05, 1.9, l.x, l.y - 1.9, l.z, C.stahl, DRY, 6);
        g.ball(0.27, l.x, l.y, l.z, C.warm, { snow: 0, glow: 1.9 }, 9);
      }
      for (const s of [0.35, len - 0.35]) for (const h of [1, -1]) { const [x, y, z] = punkt(s, h * 0.55, 0.05); g.box(0.75, 0.4, 0.7, x, y, z, C.messing, { snow: 0.1, glow: 0.06, ry: ort(s).ry }); }
    },
    detail: (g) => {
      // Drahtgitter im Spalt: Wer hineinschaut, sieht, dass der Berg hohl ist. Es spricht nur niemand darüber.
      const gleise = (s: number) => (spreiz(s) > 0.6 ? [1, -1] : [1]);
      for (const q of [-0.45, 0.45]) for (let s = 0.6; s < len - 2; s += 1.6) for (const h of gleise(s)) stab(g, punkt(s, h * spreiz(s) + q, -0.36), punkt(s + 1.6, h * spreiz(s + 1.6) + q, -0.36), 0.05, C.stahl, { snow: 0, glow: 0.12 }, 'enden');
      for (let s = 0.8; s < len; s += 1) for (const h of gleise(s)) stab(g, punkt(s, h * spreiz(s) - 0.95, -0.4), punkt(s, h * spreiz(s) + 0.95, -0.4), 0.05, C.stahl, { snow: 0, glow: 0.12 }, 'enden');
      // Steppnähte
      for (const h of [1, -1]) for (let s = 0.7; s < len - 0.7; s += 1.1) stab(g, punkt(s - 0.17, h * (spreiz(s - 0.17) + 1.62), 0.14), punkt(s + 0.17, h * (spreiz(s + 0.17) + 1.62), 0.14), 0.08, C.garn, DRY, 'unten');
      if (o.ausweiche) {
        const [a, b] = mitte();
        for (let s = a + 1; s < b - 1; s += 0.8) stab(g, punkt(s - 0.1, 0.16, 0.19), punkt(s + 0.12, -0.16, 0.19), 0.08, C.garn);
      }
      // Jede zweite Nadel hält auch noch von Hand
      for (let s = 2.4, i = 0; s < len - 2; s += 3.1, i++) {
        const h = i % 2 ? 1 : -1, e = h * (spreiz(s) + 2.25);
        const a = punkt(s, e, 0.05), b = punkt(s + 0.25, e + h * 0.12, 0.55);
        stab(g, a, b, 0.04, C.stahl, DRY, 'enden');
        knopf(g, 0.1, ...b, [C.rost, C.garn, C.papier, 0x4fa382][i % 4]!, { snow: 0.2 });
      }
      // Tropfen am Damm
      for (let s = 1.5, i = 0; s < len - 1; s += 3.3, i++) {
        const h = i % 2 ? 1 : -1, [x, y, z] = punkt(s, h * (spreiz(s) + 2.75), -0.02);
        g.ball(0.26 + (i % 3) * 0.09, x, y - 0.1, z, i % 4 ? C.gips : C.gipsWarm, { snow: 0.8, sy: 0.6 }, 7);
      }
    },
    parts: [], pose: () => ({}), lamps: lampen, windows: [], signs: [], smokes: [],
  };
  function mitte(): [number, number] {
    let a = w0, b = w1;
    while (spreiz(a) < 0.35) a += 0.1;
    while (spreiz(b) < 0.35) b -= 0.1;
    return [a, b];
  }

  return { len, steilste, model, zaehne: { count: zaehne.length, draw: zahn, lage }, ort };
}

/** Ein Zahn mit seinem Stück Band. Zahnmitte im Ursprung, Band nach +x. */
function zahn(g: Geo): void {
  const brass = { snow: 0, glow: 0.07 };
  // Messing liegt auf dem Band; ohne Unterseiten spart das bei jedem der bald dreihundert Zähne
  klotz(g, 0.78, 0.2, 0.4, 0.42, 0.08, 0, C.messing, brass);
  stumpf(g, 0.21, 0.23, 0.24, -0.02, 0.07, 0, 0xe8b659, brass);
  g.box(1.32, 0.05, TEILUNG * 1.2, 0.72, 0.03, 0, C.band, DRY);
}

/** Bewegliche Zähne als ein einziger Zeichenaufruf. Steht alles still, kostet `set` nichts. */
export function zahnreihe(t: Trasse, draw: Geo): { mesh: THREE.InstancedMesh; set(wagen: readonly Fahrt[]): void } {
  t.zaehne.draw(draw);
  const mesh = new THREE.InstancedMesh(draw.build(), matMoving, t.zaehne.count), m = new THREE.Matrix4();
  mesh.castShadow = mesh.receiveShadow = true;
  let last: string | null = null;
  const set = (wagen: readonly Fahrt[]) => {
    const key = wagen.map((w) => `${w.at.toFixed(3)}/${w.seite}`).join();
    if (key === last) return;
    last = key;
    for (let i = 0; i < t.zaehne.count; i++) mesh.setMatrixAt(i, t.zaehne.lage(i, wagen, m));
    mesh.instanceMatrix.needsUpdate = true;
  };
  set([]);
  mesh.computeBoundingSphere();
  return { mesh, set };
}
