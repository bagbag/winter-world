import * as THREE from 'three';
import { clamp, lerp, makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Part, Pose } from '../../model.ts';
import { HÜPFER } from './masse.ts';
import { C, DRY, TAU, dot, fell, model, pompon, turn, ring, yarn, type Yarnhue } from './kit.ts';

/*
 * Zwirns Herde. Jedes Schaf ist ein Bommel mit vier Beinen, jedes hat sein Garn, seine Größe und ein Merkmal.
 * Die Mützen am Ständer lesen dieselbe Liste: Garn und Muster gehören zusammen.
 */
export type Muster = 'uni' | 'halb' | 'ringel' | 'streusel' | 'schopf' | 'meliert';
export type Merkmal = 'glocke' | 'brille' | 'schal' | 'faden' | 'knopfauge' | 'schleife' | 'zahnlücke' | 'keins';
export type Schaf = { readonly name: string; readonly r: number; readonly garn: readonly [number, ...number[]]; readonly muster: Muster; readonly gesicht: number; readonly bein: number; readonly merkmal: Merkmal; readonly eigenart: string };
const DARK = 0x3b322e, PALE = 0xeadfca, BROWN = 0x7a5a44;
export const HERDE: readonly Schaf[] = [
  { name: 'Rosine', r: 0.45, garn: [0x8a2446], muster: 'uni', gesicht: DARK, bein: DARK, merkmal: 'glocke', eigenart: 'Leittier, geht vor und weiß nicht wohin' },
  { name: 'Flocke', r: 0.42, garn: [0xf4efe4], muster: 'uni', gesicht: DARK, bein: DARK, merkmal: 'keins', eigenart: 'bei Schnee nicht zu finden' },
  { name: 'Pflaume', r: 0.4, garn: [0x6a3f9a], muster: 'uni', gesicht: PALE, bein: BROWN, merkmal: 'schleife', eigenart: 'steht gern neben dem Spiegel' },
  { name: 'Senf', r: 0.43, garn: [0xe0a41c], muster: 'uni', gesicht: DARK, bein: DARK, merkmal: 'zahnlücke', eigenart: 'gibt zu allem etwas dazu' },
  { name: 'Himbeere', r: 0.36, garn: [0xe8588c], muster: 'uni', gesicht: PALE, bein: PALE, merkmal: 'keins', eigenart: 'hüpft am höchsten' },
  { name: 'Halbundhalb', r: 0.44, garn: [0x2d6f88, 0xf0e4c8], muster: 'halb', gesicht: BROWN, bein: BROWN, merkmal: 'keins', eigenart: 'kann sich nicht entscheiden' },
  { name: 'Ringel', r: 0.43, garn: [0x3a62ae, 0xf2ece0], muster: 'ringel', gesicht: DARK, bein: DARK, merkmal: 'keins', eigenart: 'läuft im Kreis' },
  { name: 'Streusel', r: 0.41, garn: [0xf4ead6, 0xe8588c, 0x3aa39c, 0xe0a41c, 0x6a3f9a], muster: 'streusel', gesicht: BROWN, bein: DARK, merkmal: 'keins', eigenart: 'gestrickt aus lauter Resten' },
  { name: 'Opa', r: 0.46, garn: [0x9aa1a8, 0xc3c8cc], muster: 'meliert', gesicht: DARK, bein: DARK, merkmal: 'brille', eigenart: 'schläft im Stehen, behauptet das Gegenteil' },
  { name: 'Pfütze', r: 0.39, garn: [0x35b0a8], muster: 'uni', gesicht: DARK, bein: DARK, merkmal: 'knopfauge', eigenart: 'steht immer an der Tränke' },
  { name: 'Kohle', r: 0.43, garn: [0x2b2a33], muster: 'uni', gesicht: PALE, bein: DARK, merkmal: 'keins', eigenart: 'nachts nur zwei Augen' },
  { name: 'Möhre', r: 0.4, garn: [0xef7d22, 0x5fa345], muster: 'schopf', gesicht: PALE, bein: BROWN, merkmal: 'keins', eigenart: 'wird vom Schneemann beobachtet' },
  { name: 'Kloß', r: 0.68, garn: [0xcdb48c, 0xd6c09b], muster: 'meliert', gesicht: BROWN, bein: BROWN, merkmal: 'schal', eigenart: 'gehört auf die große Mütze und will nicht zurück' },
  { name: 'Krümel', r: 0.25, garn: [0xf6e27a], muster: 'uni', gesicht: DARK, bein: DARK, merkmal: 'faden', eigenart: 'passt unter jedem Gatter durch' },
];
/** Garnfarbe in Richtung (x, y, z) vom Mittelpunkt, z zeigt zum Kopf */
export const garnfarbe = (s: Pick<Schaf, 'garn' | 'muster'>, seed: number): Yarnhue => {
  const rnd = makeRng(seed * 101 + 5), pick = Array.from({ length: 64 }, () => rnd()), [a, b = a] = s.garn;
  switch (s.muster) {
    case 'uni': return () => a;
    case 'halb': return (x) => (x > 0 ? a : b);
    case 'ringel': return (_x, _y, z) => (Math.floor((z + 1) * 2.75) % 2 ? a : b);
    case 'schopf': return (_x, y) => (y > 0.72 ? b : a);
    case 'meliert': return (_x, _y, _z, i) => (pick[(i * 7) % 64]! > 0.55 ? b : a);
    case 'streusel': return (_x, _y, _z, i) => { const p = pick[(i * 11) % 64]!; return p < 0.52 ? a : s.garn[1 + Math.floor(pick[(i * 5 + 3) % 64]! * (s.garn.length - 1))]!; };
  }
};

/* ------------------------------------------------------------- Bauplan */
/** 0 fern (ein Teil), 1 mittel, 2 nah */
export type Stufe = 0 | 1 | 2;
const frame = (s: Schaf) => { const k = s.r / 0.42, leg = 0.3 * Math.sqrt(k); return { k, leg, cy: leg + s.r * 0.9 }; };
const LEGS = [['beinVL', 1, 1], ['beinVR', -1, 1], ['beinHL', 1, -1], ['beinHR', -1, -1]] as const;

/** Mitte des Mauls unter und vor dem Hals */
const MAUL = [0.105, 0.335] as const;

function head(g: Geo, s: Schaf, i: number, stufe: Stufe): void {
  const { k } = frame(s), fine = stufe === 2 ? 9 : 6, light = s.gesicht === PALE;
  // Ursprung am Hals, Blick nach +z
  g.ball(0.165 * k, 0, 0, 0.13 * k, s.gesicht, { sx: 0.88, sy: 1.05, sz: 1.12, rx: 0.45 }, fine);
  g.ball(0.115 * k, 0, -0.085 * k, 0.26 * k, s.gesicht, { sx: 0.95, sy: 0.8 }, fine - 1);
  for (const m of [-1, 1]) g.ball(0.1 * k, m * 0.205 * k, 0.03 * k, 0.07 * k, s.gesicht, { sx: 1.25, sy: 0.32, sz: 0.62, rz: m * -0.5, ry: m * 0.25 }, fine - 2);
  if (stufe < 2) return;
  for (const m of [-1, 1]) {
    g.ball(0.055 * k, m * 0.225 * k, 0.012 * k, 0.095 * k, 0xd99a92, { sx: 1.2, sy: 0.25, sz: 0.6, rz: m * -0.5, ry: m * 0.25 }, 5);
    dot(g, 0.013 * k, m * 0.035 * k, -0.06 * k, 0.366 * k, light ? 0x8a5a50 : 0x14100f, { n: 5 });
  }
  yarn(g, [[-0.05 * k, -0.115 * k, 0.353 * k], [0, -0.132 * k, 0.358 * k], [0.05 * k, -0.115 * k, 0.353 * k]], 0.008 * k, light ? 0x8a5a50 : 0x9a7f74, { n: 4, sides: 3 });
  fell(g, 0.105 * k, 9, garnfarbe(s, i), i + 40, { y: 0.165 * k, z: 0.03 * k, flat: 0.8 });
  if (s.merkmal === 'glocke') {
    turn(g, [[0.02, 0.09], [0.05, 0.08], [0.062, 0.03], [0.085, 0], [0, 0.005]].reverse() as [number, number][], 0, -0.335 * k, 0.2 * k, C.gold, { seg: 10 });
    g.ball(0.022, 0, -0.34 * k, 0.2 * k, C.dunkel, DRY, 5);
    ring(g, 0.15 * k, 0.022 * k, 0, -0.17 * k, 0.06 * k, C.petrol, { snow: 0, rx: 1.95 });
  }
  if (s.merkmal === 'schal') {
    ring(g, 0.2 * k, 0.05 * k, 0, -0.17 * k, 0.05 * k, C.petrol, { snow: 0, rx: 1.9 });
    g.box(0.1 * k, 0.26 * k, 0.03, 0.1 * k, -0.5 * k, 0.24 * k, C.petrol, { snow: 0, rz: 0.15 });
    for (let n = 0; n < 3; n++) g.box(0.1 * k, 0.025 * k, 0.034, (0.09 + n * 0.008) * k, (-0.46 + n * 0.07) * k, 0.24 * k, C.creme, { snow: 0, rz: 0.15 });
  }
  if (s.merkmal === 'schleife') for (const m of [-1, 1]) g.cone(0.05, 0.12, 0.1 * k + m * 0.055, 0.18 * k, 0.12 * k, C.senf, { snow: 0, rz: m * 1.57, sz: 0.5 }, 5);
  if (s.merkmal === 'zahnlücke') for (const m of [-1, 1]) g.box(0.022 * k, 0.035 * k, 0.012, m * 0.022 * k, -0.155 * k, 0.36 * k, 0xfaf6ea, DRY);
}
/** Offenes Maul vor der Schnauze. Man sieht es nur beim Gähnen. */
function mouth(g: Geo, s: Schaf, stufe: Stufe): void {
  const { k } = frame(s);
  g.ball(0.085 * k, 0, 0, 0, 0x9c2c42, { snow: 0, sy: 1.1, sz: 0.42 }, stufe === 2 ? 7 : 5);
  if (stufe === 2) g.ball(0.05 * k, 0, -0.045 * k, 0.017 * k, 0xffa8b0, { snow: 0, sy: 0.6, sz: 0.5 }, 5);
}
/** Eigenes Teil, damit die Augen blinzeln und zufallen können */
function eyes(g: Geo, s: Schaf, stufe: Stufe): void {
  const { k } = frame(s);
  for (const m of [-1, 1]) {
    const odd = s.merkmal === 'knopfauge' && m > 0, x = m * 0.068 * k;
    g.ball((odd ? 0.056 : 0.044) * k, x, 0, 0, odd ? C.senf : 0xfbf7ec, { snow: 0, sz: 0.6 }, stufe === 2 ? 7 : 5);
    if (stufe < 2) continue;
    if (odd) for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]] as const) dot(g, 0.01 * k, x + a * 0.015 * k, b * 0.015 * k, 0.034 * k, C.dunkel, { n: 5 });
    else dot(g, 0.021 * k, x - m * 0.006 * k, 0, 0.0275 * k, 0x15110f, { n: 7 });
    if (s.merkmal === 'brille') ring(g, 0.062 * k, 0.009 * k, m * 0.07 * k, 0, 0.035 * k, C.messing, DRY);
  }
  if (stufe === 2 && s.merkmal === 'brille') g.beam([-0.02 * k, 0.01, 0.04 * k], [0.02 * k, 0.01, 0.04 * k], 0.008 * k, C.messing, DRY);
}
function parts(i: number, stufe: Stufe): Part[] {
  const s = HERDE[i]!, { k, leg, cy } = frame(s), hue = garnfarbe(s, i);
  if (stufe === 0) return [{ name: 'körper', at: [0, cy, 0], draw: (g) => {
    pompon(g, s.r, 0, hue, i, { fine: 7 });
    g.ball(0.17 * k, 0, 0.08 * k, s.r + 0.04 * k, s.gesicht, { sz: 1.2 }, 5);
    for (const m of [-1, 1]) g.box(0.36 * k, leg + s.r * 0.3, 0.09 * k, 0, -cy, m * 0.17 * k, s.bein, DRY);
  } }];
  return [
    { name: 'körper', at: [0, cy, 0], draw: (g) => {
      fell(g, s.r, stufe === 2 ? Math.round(24 * Math.min(1.35, Math.max(0.85, k))) : 15, hue, i);
      if (stufe === 2) fell(g, 0.1 * k, 8, hue, i + 20, { y: s.r * 0.2, z: -s.r * 1.02 });
      if (stufe === 2 && s.merkmal === 'faden') yarn(g, [[0, 0, -s.r * 0.9], [0.05, -s.r * 0.6, -s.r * 1.5], [-0.12, -cy + 0.03, -s.r * 2.1], [0.1, -cy + 0.03, -s.r * 3.2]], 0.016, s.garn[0], { n: 10, sides: 4 });
    } },
    { name: 'kopf', at: [0, cy + s.r * 0.22, s.r * 0.78], draw: (g) => head(g, s, i, stufe) },
    { name: 'augen', at: [0, cy + s.r * 0.22 + 0.065 * k, s.r * 0.78 + 0.275 * k], draw: (g) => eyes(g, s, stufe) },
    { name: 'maul', at: [0, cy + s.r * 0.22 - MAUL[0] * k, s.r * 0.78 + MAUL[1] * k], draw: (g) => mouth(g, s, stufe) },
    ...LEGS.map(([name, x, z]): Part => ({ name, at: [x * s.r * 0.42, leg * 1.15, z * s.r * 0.42], draw: (g) => {
      const n = stufe === 2 ? 6 : 5;
      g.cyl(0.042 * k, 0.046 * k, leg * 0.95, 0, -leg * 0.95, 0, s.bein, DRY, n);
      g.cyl(0.055 * k, 0.066 * k, leg * 0.24, 0, -leg * 1.15, 0.008, C.dunkel, DRY, n);
    } })),
  ];
}

/* ------------------------------------------------------------ Haltung */
export type Haltung = 'schauen' | 'grasen' | 'schlafen' | 'hüpfen' | 'kuscheln' | 'gehen' | 'schleicht' | 'sitzt' | 'baumelt';
/**
 * t in Sekunden, treibt Kauen, Atmen, Sprünge und Schritte; jedes Schaf bekommt seinen eigenen Versatz.
 * `von` und `anteil` (0…1) blenden aus einer anderen Haltung herüber. `seite` 1 lehnt sich nach +x, −1 nach −x.
 */
export type SchafState = { readonly haltung: Haltung; readonly t: number; readonly seite?: 1 | -1; readonly von?: Haltung; readonly anteil?: number; /** Zeit der Haltung `von`, wenn sie eine eigene hat */ readonly vonT?: number; /** 0…1: Es gähnt, was es auch gerade tut. */ readonly gähnt?: number };
export { HÜPFER };
/** Schrittlänge je voller Beinschwingung bei Größe 1; das Verhalten liest sie, damit nichts rutscht. */
export const SCHRITT = { länge: 0.62, dauer: 0.7 } as const;
type Raw = Record<'y' | 'z' | 'rx' | 'ry' | 'rz' | 'sy' | 'hy' | 'hz' | 'hrx' | 'hry' | 'hrz' | 'auge' | 'vl' | 'vr' | 'hl' | 'hr' | 'fuß' | 'hüfte', number>;
const REST: Raw = { y: 0, z: 0, rx: 0, ry: 0, rz: 0, sy: 1, hy: 0, hz: 0, hrx: 0, hry: 0, hrz: 0, auge: 1, vl: 0, vr: 0, hl: 0, hr: 0, fuß: 0, hüfte: 0 };

function raw(i: number, h: Haltung, time: number, side: number): Raw {
  const s = HERDE[i]!, { k, leg, cy } = frame(s), t = time + i * 1.37, sit = -(cy - s.r * 0.86);
  const blink = 1 - 0.92 * smooth(0.93, 0.97, (t * 0.27) % 1) * (1 - smooth(0.97, 1, (t * 0.27) % 1)), breath = 1 + 0.018 * Math.sin(t * 1.6);
  switch (h) {
    case 'schauen': return { ...REST, sy: breath, hry: 0.55 * Math.sin(t * 0.37) * smooth(0, 0.5, Math.abs(Math.sin(t * 0.37))), hrx: -0.12, hrz: 0.12 * Math.sin(t * 0.21), auge: blink };
    case 'grasen': {
      const bite = Math.sin(t * 5.2) * smooth(-0.2, 0.3, Math.sin(t * 0.8)), down = cy + s.r * 0.22 - 0.25 * k;
      return { ...REST, sy: breath, rx: 0.13, y: -0.02 * k, hy: -down * 0.86, hz: s.r * 0.2, hrx: 0.55 + 0.07 * bite, hry: 0.3 * Math.sin(t * 0.45), auge: blink * 0.7 };
    }
    case 'schlafen': return { ...REST, y: sit, sy: 0.95 * (1 + 0.025 * Math.sin(t * 1.1)), rx: 0.05, hy: -s.r * 0.42 + 0.01 * Math.sin(t * 1.1), hz: s.r * 0.1, hrx: 0.2, hrz: 0.22 * side, hry: 0.25 * side, auge: 0.1, vl: -1.45, vr: -1.45, hl: 1.45, hr: 1.45, fuß: 1 };
    case 'kuscheln': return { ...REST, y: sit, sy: 0.97 * breath, rz: -0.13 * side, hy: -s.r * 0.2, hry: 0.55 * side, hrz: -0.4 * side, hrx: 0.05, auge: 0.42 * (0.4 + 0.6 * blink), vl: -1.45, vr: -1.45, hl: 1.45, hr: 1.45, fuß: 1 };
    // Auf dem Bauch, die Beine von sich gestreckt, hellwach: So rutscht es.
    case 'sitzt': return { ...REST, y: sit, sy: breath, hy: s.r * 0.08, hrx: -0.1, hry: 0.3 * Math.sin(t * 0.9), hrz: 0.1 * Math.sin(t * 0.6), auge: 1.15 * blink, vl: -1.3, vr: -1.3, hl: 1.3, hr: 1.3, fuß: 1 };
    // Auf dem Arm: an die Brust gedrückt, die Beine angezogen, sie wippen. Hängende Beine sähen von vorn aus, als stünde es daneben.
    case 'baumelt': { const w = 0.16 * Math.sin(t * 2.3); return { ...REST, y: sit, sy: breath, hy: s.r * 0.06, hrx: -0.08, hry: 0.28 * Math.sin(t * 0.9), hrz: 0.1 * Math.sin(t * 0.6), auge: blink, vl: -0.9 + w, vr: -0.9 - w, hl: 0.9 - w, hr: 0.9 + w, hüfte: leg * 0.5 }; }
    case 'hüpfen': {
      const p = (t / HÜPFER) % 1, q = clamp((p - 0.2) / 0.62), air = 4 * q * (1 - q), crouch = Math.max(smooth(0, 0.12, p) * (1 - smooth(0.12, 0.24, p)), smooth(0.8, 0.86, p) * (1 - smooth(0.86, 1, p)));
      return { ...REST, y: air * 0.62 * Math.sqrt(k) - crouch * leg * 0.4, sy: 1 - 0.14 * crouch + 0.05 * air, rx: 0.32 * Math.sin((q - 0.5) * Math.PI) * (air > 0 ? 1 : 0), hrx: -0.2 * air, auge: 1, vl: -0.75 * air, vr: -0.6 * air, hl: 0.75 * air, hr: 0.6 * air, fuß: -crouch * 0.4 };
    }
    case 'schleicht': {
      // Geduckt und mit schnellen kleinen Schritten, damit der Rücken unter das Gatter passt
      const a = (time / (SCHRITT.dauer * 0.6)) * TAU, w = 0.4;
      return { ...REST, y: -leg * 0.42, sy: 0.84, rz: 0.05 * Math.sin(a), hy: -s.r * 0.35, hz: s.r * 0.15, hrx: 0.12, auge: 1, vl: w * Math.sin(a), hr: w * Math.sin(a), vr: -w * Math.sin(a), hl: -w * Math.sin(a), fuß: -0.4 };
    }
    case 'gehen': {
      const a = (time / SCHRITT.dauer) * TAU, w = 0.5;
      return { ...REST, y: 0.022 * k * Math.cos(a * 2) - 0.01 * k, rz: 0.04 * Math.sin(a), hrx: 0.06 * Math.sin(a * 2), hry: 0.08 * Math.sin(t * 0.6), auge: blink, vl: w * Math.sin(a), hr: w * Math.sin(a), vr: -w * Math.sin(a), hl: -w * Math.sin(a) };
    }
  }
}
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), HM = new THREE.Matrix4(), KM = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);

/** Kopf, Augen und Beine folgen dem Körper. */
export function schafPose(i: number, st: SchafState): Record<string, Pose> {
  const s = HERDE[i]!, { k, leg, cy } = frame(s), side = st.seite ?? 1, r = raw(i, st.haltung, st.t, side);
  if (st.von && st.von !== st.haltung && (st.anteil ?? 1) < 1) {
    const o = raw(i, st.von, st.vonT ?? st.t, side), a = smooth(0, 1, st.anteil ?? 1);
    for (const n of Object.keys(r) as (keyof Raw)[]) r[n] = lerp(o[n], r[n], a);
  }
  const g = st.gähnt ?? 0;
  // Kopf hoch und zurück, Augen zu. Auch wer grast oder döst, hebt dafür den Kopf.
  if (g) Object.assign(r, { hrx: lerp(r.hrx, -0.45, g), hry: r.hry * (1 - g), hrz: r.hrz * (1 - g), hy: lerp(r.hy, s.r * 0.26, g), hz: lerp(r.hz, s.r * 0.1, g), auge: lerp(r.auge, 0.08, g), sy: r.sy + 0.08 * g });
  R.compose(P.set(0, cy + r.y, r.z), Q.setFromEuler(E.set(r.rx, r.ry, r.rz)), ONE);
  const out: Record<string, Pose> = { körper: { y: r.y, z: r.z, rx: r.rx, ry: r.ry, rz: r.rz, sy: r.sy, sx: 2 - r.sy > 1 ? 1 + (1 - r.sy) * 0.5 : 1, sz: 1 + Math.max(0, 1 - r.sy) * 0.5 } };
  const place = (name: string, m: THREE.Matrix4, at: readonly [number, number, number], sy = 1) => {
    m.decompose(P, Q, S);
    E.setFromQuaternion(Q);
    out[name] = { x: P.x - at[0], y: P.y - at[1], z: P.z - at[2], rx: E.x, ry: E.y, rz: E.z, sy, sz: sy < 1 ? 0.35 + 0.65 * sy : 1 };
  };
  const neck: readonly [number, number, number] = [0, cy + s.r * 0.22, s.r * 0.78], eye: readonly [number, number, number] = [0, neck[1] + 0.065 * k, neck[2] + 0.275 * k];
  M.compose(P.set(0, s.r * 0.22 + r.hy, s.r * 0.78 + r.hz), Q.setFromEuler(E.set(r.hrx, r.hry, r.hrz)), ONE);
  HM.multiplyMatrices(R, M);
  place('kopf', HM, neck);
  const mund: readonly [number, number, number] = [0, neck[1] - MAUL[0] * k, neck[2] + MAUL[1] * k];
  KM.multiplyMatrices(HM, M.makeTranslation(0, mund[1] - neck[1], mund[2] - neck[2]));
  place('maul', KM, mund);
  out.maul = { ...out.maul, sx: 0.5 + 0.6 * g, sy: 1.35 * g, sz: 1, show: g > 0.03 };
  HM.multiply(M.makeTranslation(0, eye[1] - neck[1], eye[2] - neck[2]));
  place('augen', HM, eye, r.auge);
  const swing = { beinVL: r.vl, beinVR: r.vr, beinHL: r.hl, beinHR: r.hr };
  for (const [name, x, z] of LEGS) {
    const at: readonly [number, number, number] = [x * s.r * 0.42, leg * 1.15, z * s.r * 0.42];
    // Hüfte wandert mit dem Körper, beim Liegen ragen nur die Hufe heraus
    P.set(at[0], at[1] - cy + r.hüfte, at[2]).applyMatrix4(R);
    const lying = Math.max(0, r.fuß), y = lerp(P.y, 0.066 * k, lying ** 4), out1 = lying ** 4 * s.r * 0.25 * z;
    out[name] = { x: P.x - at[0], y: Math.max(y, 0.06 * k) - at[1], z: P.z + out1 - at[2], rx: swing[name] };
  }
  return out;
}
/** Ein Schaf als Bauwerk, Fuß im Ursprung, Kopf nach +z. Die ganze Herde zeichnet besser `Herde`. */
export const schaf = (i: number, stufe: Stufe = 2): Model<SchafState> => {
  const s = HERDE[i]!, e = s.r * 1.9;
  return model<SchafState>({ name: `schaf-${s.name.toLowerCase()}`, area: { x0: -e, x1: e, z0: -e, z1: e, top: s.r * 3.4 + 0.6 }, base: () => {}, parts: parts(i, stufe), pose: (st) => schafPose(i, st) });
};
