import { TAU, clamp, lerp, smooth } from '../../core/math.ts';
import { FARBE, kurve, mische, regung, welle, type Blatt, type Figurbild, type P, type Stift } from './stift.ts';

/*
 * Die Katze gähnt, streckt sich, hascht nach einer Sternschnuppe und setzt sich zufrieden wieder hin.
 * Haltungen haben dieselben Punkte in derselben Reihenfolge und gehen deshalb weich ineinander über.
 */
type Haltung = { readonly rand: readonly P[]; readonly schwanz: readonly P[] };
/** Von der Seite, Gesicht zu uns: Ohr, Ohr, Wange, Brust, Vorderpfote, Bauch, Hinterpfote, Rücken, Nacken */
const SITZT: Haltung = {
  rand: [[-0.06, 0.86], [0.06, 0.64], [0.24, 0.64], [0.38, 0.86], [0.46, 0.54], [0.44, 0.34], [0.28, 0.2], [0.36, -0.04], [0.36, -0.42], [0.5, -0.7], [0.26, -0.76], [0.14, -0.5], [0.06, -0.56], [0.08, -0.74], [-0.4, -0.76], [-0.56, -0.44], [-0.42, -0.02], [-0.2, 0.22], [-0.12, 0.36], [-0.12, 0.54]],
  schwanz: [[-0.5, -0.64], [-0.78, -0.68], [-1, -0.42], [-1.02, -0.06], [-0.9, 0.18]],
};
const STRECKT: Haltung = {
  rand: [[0.3, 0.16], [0.4, -0.04], [0.56, -0.04], [0.7, 0.14], [0.76, -0.14], [0.74, -0.34], [0.58, -0.46], [0.56, -0.54], [0.7, -0.58], [0.86, -0.68], [0.66, -0.76], [0.24, -0.68], [-0.12, -0.26], [-0.26, -0.72], [-0.6, -0.76], [-0.68, -0.2], [-0.54, 0.26], [-0.12, 0.02], [0.18, -0.22], [0.24, -0.1]],
  schwanz: [[-0.62, 0.12], [-0.8, 0.34], [-0.78, 0.62], [-0.6, 0.8], [-0.44, 0.7]],
};
const HASCHT: Haltung = {
  rand: [[-0.08, 0.9], [0.06, 0.7], [0.22, 0.72], [0.34, 0.95], [0.44, 0.64], [0.44, 0.44], [0.3, 0.28], [0.44, 0.16], [0.62, 0.34], [0.78, 0.62], [0.84, 0.4], [0.6, 0.04], [0.36, -0.3], [0.26, -0.74], [-0.3, -0.76], [-0.5, -0.46], [-0.4, 0], [-0.24, 0.28], [-0.14, 0.42], [-0.13, 0.58]],
  schwanz: [[-0.44, -0.66], [-0.72, -0.62], [-0.9, -0.36], [-0.96, -0.04], [-0.84, 0.16]],
};
const SPITZ = new Set([0, 3]);
/** Welche Stützpunkte man antippt; der letzte Stern ist die Schwanzspitze. */
const TIPP = [0, 3, 9, 14, 16] as const, SPITZE = TIPP.length;
/** Zeiten des Auftritts: strecken von bis, die Sternschnuppe kommt, der Hieb, wieder Ruhe */
const AKT = { streckt: [0.9, 3.4], kommt: 4, hieb: 5.1, ruht: 6.8, ende: 9 } as const;
const netz = { eck: null as readonly number[][] | null };

const blinzelt = (zeit: number): number => regung(zeit, 9.3, 0.36, 0), zuckt = (zeit: number): number => regung(zeit, 13.7, 1.7, 5);

function male(s: Stift, b: Blatt): readonly P[] {
  const { lebt: t, zeit, calm, wach } = b, oben = t === Infinity;
  const st = oben ? 0 : welle(t, AKT.streckt[0], AKT.streckt[0] + 0.9, AKT.streckt[1] - 0.7, AKT.streckt[1]), h = oben ? 0 : welle(t, AKT.hieb - 0.35, AKT.hieb, AKT.ruht - 0.8, AKT.ruht);
  const rand = mische(mische(SITZT.rand, STRECKT.rand, st), HASCHT.rand, h);
  // Im Fernrohr wedelt der Schwanz, am Himmel zuckt nur ab und zu seine Spitze.
  const z = oben ? (calm ? -1 : zuckt(zeit)) : -1, wedel = oben ? (z < 0 ? 0 : Math.sin((z / 1.7) * Math.PI) * 2.6) : (calm ? 0.35 : 1) * smooth(0, 1, t), w = oben ? Math.max(0, z) * 7.4 : zeit * 1.7;
  const schwanz = mische(mische(SITZT.schwanz, STRECKT.schwanz, st), HASCHT.schwanz, h).map(([x, y], i): P => [x + Math.sin(w - i * 0.6) * 0.028 * i * wedel, y + Math.cos(w - i * 0.6) * 0.012 * i * wedel]);
  const auf = oben ? blinzelt(zeit) : regung(zeit, 4.7, 0.24, 0), lid = Math.max(st, auf < 0 ? 0 : Math.sin((auf / (oben ? 0.36 : 0.24)) * Math.PI), oben ? 0 : welle(t, AKT.ruht, AKT.ruht + 0.4, AKT.ende, AKT.ende + 0.6));

  const fein = kurve(rand, true, SPITZ);
  s.fläche(fein, wach, st || h ? undefined : netz);
  s.wächst(fein, true, TIPP.map((p, i) => [p, i]), b);
  s.wächst(kurve(schwanz, false), false, [[schwanz.length - 1, SPITZE]], b);
  if (wach) gesicht(s, rand, wach, lid, st);
  if (!oben && t > 0) funken(s, t, calm);
  return [...TIPP.map((i) => rand[i]!), schwanz.at(-1)!];
}
function gesicht(s: Stift, p: readonly P[], hell: number, lid: number, streckt: number): void {
  const l = p[0]!, r = p[3]!, w = Math.atan2(r[1] - l[1], r[0] - l[0]), kopf = [1, 2, 4, 5, 6, 18, 19].map((i) => p[i]!), x = kopf.reduce((a, q) => a + q[0], 0) / 7, y = kopf.reduce((a, q) => a + q[1], 0) / 7;
  const an = (u: number, v: number): P => [x + u * Math.cos(w) - v * Math.sin(w), y + u * Math.sin(w) + v * Math.cos(w)];
  for (const q of [-1, 1]) {
    s.auge(an(q * 0.12, 0.03), 0.1, lid, hell, [0.9, 2.4, 1.6]);
    for (const v of [-0.03, 0.035]) s.strich(an(q * 0.16, -0.08 + v * 0.4), an(q * 0.36, -0.08 + v * 2), 0.016, hell * 0.7, 0);
    for (let i = 0; i < 4; i++) { const b = (k: number): P => an(q * k * 0.022, -0.1 - Math.sin((k / 4) * Math.PI * 0.8) * (0.035 + 0.05 * streckt)); s.strich(b(i), b(i + 1), 0.018, hell * 0.8, hell * 0.8); }
  }
  s.stern(an(0, -0.07), 0.06, hell, [2.4, 1.1, 0.9]);
}
/** Die Sternschnuppe kommt von rechts oben, wird getroffen und saust nach links davon. */
function funken(s: Stift, t: number, calm: boolean): void {
  const pfote = HASCHT.rand[9]!, k = (t - AKT.kommt) / (AKT.hieb - AKT.kommt), f = (t - AKT.hieb) / 1.1;
  if (!calm && k >= 0 && f <= 1) {
    const flug = k < 1 ? { at: [lerp(1.35, pfote[0] + 0.06, k), lerp(1, pfote[1] + 0.06, k)] as const, hin: [-0.7, -0.5] as const, hell: smooth(0, 0.2, k) } : { at: [pfote[0] - f * 2.1, pfote[1] + Math.sin(f * 2.2) * 0.42] as const, hin: [-0.95, 0.42 * Math.cos(f * 2.2)] as const, hell: 1 - f * f };
    const l = Math.hypot(...flug.hin), at = (q: number): P => [flug.at[0] - (flug.hin[0] / l) * q, flug.at[1] - (flug.hin[1] / l) * q];
    for (let i = 0; i < 6; i++) s.strich(at(i * 0.07), at((i + 1) * 0.07), 0.045 * (1 - i / 7), flug.hell * (1 - i / 6), flug.hell * (1 - (i + 1) / 6), FARBE.stern);
    s.stern(flug.at, 0.2, flug.hell * 1.3);
  }
  s.schwung(pfote, [0, 1], 0.46, TAU, 16, clamp((t - AKT.hieb) / 1.5), 0.9);
}

export const katze: Figurbild = {
  sterne: [...TIPP.map((i) => SITZT.rand[i]!), SITZT.schwanz.at(-1)!], male,
  regt: (zeit, calm) => blinzelt(zeit) >= 0 || (!calm && zuckt(zeit) >= 0),
};
