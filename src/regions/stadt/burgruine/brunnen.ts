import { TAU, clamp, smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Part, Pose, V3 } from '../../model.ts';
import { DRY, F, mauer, wurf } from './kit.ts';
import { HINEIN, PLATSCH, QUAKT, SPRUNG, antwort, brunnen as stand } from './zisterne.ts';

/** Zisterne vor dem Tor, so tief, dass man ihr Wasser nicht sieht. Was sie auf einen Tipp tut, steht in `zisterne.ts`. */
export const ZISTERNE = { x: -1.7, z: 3.1, ry: 0.3 } as const;
/** Lage im Brunnen: Welle der Kurbel, Eimer auf dem Rand, Oberkante des Schachts */
const WELLE = 1.34, EIMER: V3 = [0.02, 0.84, 0.68], HOCH = 0.25, HENKEL = 0.17;
const SEIL = 0xcdb084, TROPFEN = 0xcfeaf8;

const grund = (g: Geo): void => {
  const R = 0.82;
  mauer(g, { at: (u, v, s, p = 0) => { const r = s > 0.5 ? R + p : R - 0.24 - p + (s === 0.5 ? 0.12 : 0); return [Math.sin(u) * r, v, Math.cos(u) * r]; }, u0: 0, u1: TAU, krone: () => 0.75, fuss: () => -0.3, stein: TAU / 11, keim: 19, rund: true });
  // Schwarze Tiefe. Was hineinfällt, verschwindet hier.
  g.cyl(0.62, 0.62, 0.04, 0, 0.16, 0, 0x05070b, DRY, 16);
  for (const s of [-1, 1]) { g.box(0.12, 1.65, 0.14, s * 0.72, 0.05, 0, F.brettDunkel, { snow: 0.2 }); g.beam([s * 0.72, 0.8, 0.05], [s * 0.72, 1.5, 0], 0.04, F.brettDunkel); }
  g.beam([-0.86, WELLE, 0], [0.95, WELLE, 0], 0.05, F.brett, { snow: 0.3 });
  g.roof(1.85, 0.42, 1.15, 0, 1.68, 0, 0x6d5440); g.roof(1.78, 0.42, 1.08, 0, 1.76, 0, F.schnee);
};
const nah = (g: Geo): void => {
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.cone(0.022, -(0.1 + wurf(i, s + 7) * 0.2), -0.7 + i * 0.44, 1.72, s * 0.55, 0xcfe6f2, DRY, 5);
};

/* ---------------------------------------------------------------- Bewegtes */
const kurbel = (g: Geo): void => {
  for (let i = 0; i < 7; i++) g.torus(0.06, 0.014, -0.16 + i * 0.045, 0, 0, SEIL, { ry: Math.PI / 2, snow: 0 });
  g.beam([0.95, 0, 0], [0.95, -0.24, 0.12], 0.02, F.eisen, DRY); g.beam([0.93, -0.24, 0.12], [1.12, -0.24, 0.12], 0.028, F.brettHell, DRY);
};
const eimer = (g: Geo): void => {
  g.cyl(0.18, 0.14, HOCH, 0, 0, 0, F.brettHell, DRY, 12); for (const y of [0.04, 0.18]) g.cyl(y > 0.1 ? 0.181 : 0.158, y > 0.1 ? 0.174 : 0.151, 0.03, 0, y, 0, F.eisen, DRY, 12);
  g.cyl(0.155, 0.155, 0.01, 0, HOCH - 0.012, 0, 0x2c4a60, DRY, 12);
};
const henkel = (g: Geo): void => void g.torus(HENKEL, 0.012, 0, 0, 0, F.eisen, DRY);
/** Einheitslänge nach unten, wird auf Maß gestreckt */
const seil = (g: Geo): void => void g.box(0.022, 1, 0.022, 0, -1, 0, SEIL, DRY);
const schnee = (g: Geo): void => void g.ball(0.14, 0, 0, 0, 0xf4f8ff, DRY, 10);
const tropfen = (g: Geo): void => void g.ball(0.021, 0, 0, 0, TROPFEN, { snow: 0, glow: 0.22 }, 4);

const GRÜN = 0x63a83c, BAUCH = 0xcfe08a;
/** Eine Spur Eigenlicht, sonst ist er abends nicht zu erkennen. */
const HELL = { snow: 0, glow: 0.07 } as const;
/** Ein Frosch, zu groß für seinen Eimer. Ursprung unter dem Bauch, er schaut nach +z. */
const frosch = (g: Geo): void => {
  g.ball(0.21, 0, 0.17, 0, GRÜN, { ...HELL, sy: 0.88 }, 12);
  g.ball(0.17, 0, 0.13, 0.065, BAUCH, { ...HELL, sy: 0.8 }, 10);
  // Breites Lächeln
  const lippe = [[-0.15, 0.245, 0.135], [-0.09, 0.212, 0.185], [0, 0.2, 0.212], [0.09, 0.212, 0.185], [0.15, 0.245, 0.135]] as const;
  for (let i = 0; i < 4; i++) g.beam(lippe[i]!, lippe[i + 1]!, 0.012, 0x2c4a1c, DRY);
  for (const s of [-1, 1]) {
    g.ball(0.085, s * 0.11, 0.335, 0.03, GRÜN, HELL, 10);
    // Vorderfüße über dem Eimerrand
    g.ball(0.055, s * 0.15, 0.04, 0.17, GRÜN, { ...HELL, sy: 0.55 }, 8);
  }
};
const augen = (g: Geo): void => {
  for (const s of [-1, 1]) { g.ball(0.07, s * 0.11, 0, 0.055, 0xfffdf4, { snow: 0, glow: 0.1 }, 10); g.ball(0.038, s * 0.105, 0.002, 0.108, 0x15180f, DRY, 8); }
};
const kehle = (g: Geo): void => void g.ball(0.1, 0, 0, 0, 0xe6efae, HELL, 10);
const mütze = (g: Geo): void => { g.ball(0.13, 0, 0.05, 0, 0xf4f8ff, { snow: 0, sy: 0.8 }, 10); g.ball(0.05, 0.02, 0.16, 0, 0xf4f8ff, DRY, 7); };

/** Bälle und Spritzer liegen auf Vorrat: So fliegt bei schnellem Tippen alles zu Ende. */
const BÄLLE = 4, SÄTZE = 2, JE_SATZ = 56;
const teile: Part[] = [
  { name: 'kurbel', at: [0, WELLE, 0], draw: kurbel }, { name: 'eimer', at: EIMER, draw: eimer }, { name: 'henkel', parent: 'eimer', at: [0, HOCH, 0], draw: henkel }, { name: 'seil', at: [0, WELLE, 0], draw: seil },
  ...Array.from({ length: BÄLLE }, (_, i): Part => ({ name: `ball${i}`, at: [0, 0, 0], draw: schnee })),
  ...Array.from({ length: SÄTZE * JE_SATZ }, (_, i): Part => ({ name: `tropfen${i}`, at: [0, 0, 0], draw: tropfen })),
  { name: 'frosch', at: [0, 0, 0], draw: frosch }, { name: 'augen', parent: 'frosch', at: [0, 0.355, 0.03], draw: augen },
  { name: 'kehle', parent: 'frosch', at: [0, 0.13, 0.13], draw: kehle }, { name: 'mütze', parent: 'frosch', at: [0, 0.39, -0.02], draw: mütze },
];

/** Tipps, Weltzeit und die Richtung, aus der jemand zuschaut, im Rahmen des Brunnens */
export type Blick = { readonly tipps: readonly Tipp[]; readonly t: number; readonly von: V3; readonly ruhig: boolean };
export const STILL: Blick = { tipps: [], t: 0, von: [0, 0.4, 1], ruhig: false };

/** Der Ball kommt vom Zuschauer, unter der Traufe hindurch, und fällt in den Schacht. Er beginnt nah am Brunnen: Weiter vorn verdeckte er ihn für den nächsten schnellen Tipp (`DAVOR` in view/picking.ts). */
function ball(s: number, von: V3, ruhig: boolean): Pose {
  if (s < 0 || s > HINEIN + 0.35) return { show: false };
  const flach = Math.hypot(von[0], von[2]) || 1, h: V3 = [(von[0] / flach) * 0.5, 1.16, (von[2] / flach) * 0.5], steil = Math.min(0.8, von[1] / flach), weit = ruhig ? 0.5 : 2.2, u = s / HINEIN;
  if (u < 1) return { x: h[0] * (1 + 2 * weit * (1 - u)), y: h[1] + steil * weit * (1 - u) + (ruhig ? 0 : 0.5 * Math.sin(u * Math.PI)), z: h[2] * (1 + 2 * weit * (1 - u)) };
  const f = (s - HINEIN) / 0.35;
  return { x: h[0] * (1 - f), y: h[1] - 1.3 * f * f - 0.1 * f, z: h[2] * (1 - f) };
}
/** Spritzer Nummer `i`, `s` Sekunden nach dem Platsch. `stark` macht aus dem Schwall ein Echo. */
function spritzt(i: number, s: number, stark: number, ruhig: boolean): Pose {
  // Aus der Mitte nach oben, der eine höher, der andere weiter. Nach gut einer halben Sekunde ist alles vorbei.
  const a = wurf(i, 201) * TAU, q = wurf(i, 202), hoch = (3.9 + q * 1.7) * Math.sqrt(stark) * (ruhig ? 0.6 : 1), t = s - wurf(i, 203) * 0.14, y = 0.35 + hoch * t - 6.6 * t * t, rest = 1 - smooth(0.5, 0.78, t);
  if (t < 0 || rest <= 0 || y < 0.2 || stark <= 0) return { show: false };
  const r = 0.06 + wurf(i, 204) * 0.16 + (0.35 + (1 - q) * 0.75) * t, k = (0.6 + wurf(i, 205) * 0.7) * (0.6 + 0.4 * stark) * rest;
  return { x: Math.sin(a) * r, y, z: Math.cos(a) * r, sx: k, sy: k * (1 + 0.16 * Math.abs(hoch - 13.2 * t)), sz: k };
}
/** Das Echo sieht man auch: Es spritzt noch zweimal, jedes Mal kleiner. */
const ECHO = [[0, 1], [0.95, 0.45], [1.75, 0.2]] as const;

const stellung = ({ tipps, t, von, ruhig }: Blick): Record<string, Pose> => {
  const { tief, nr, oben, springt } = stand(tipps, t), out: Record<string, Pose> = {};
  // Zuerst rutscht der Eimer vom Rand, dann geht es senkrecht hinunter.
  const rein = smooth(0, 0.12, tief), y = EIMER[1] + 0.12 * Math.sin(rein * Math.PI) - Math.max(0, tief - 0.08) * 9, x = EIMER[0] * (1 - rein), z = EIMER[2] * (1 - rein), sichtbar = y > -0.5;
  // Ist er oben, wackelt er noch kurz.
  const ruckt = oben > 0 && oben < 0.7 ? Math.sin(oben * 26) * 0.12 * (1 - oben / 0.7) * (ruhig ? 0.3 : 1) : 0;
  out.eimer = { x: x - EIMER[0], y: y - EIMER[1], z: z - EIMER[2], rz: ruckt, show: sichtbar };
  out.kurbel = { rx: tief * TAU * 6 };
  for (let i = 0; i < BÄLLE; i++) { const q = tipps.findLast((p) => p.nr % BÄLLE === i); out[`ball${i}`] = ball(q ? t - q.zeit : -1, von, ruhig); }
  for (let k = 0; k < SÄTZE; k++) {
    const q = tipps.findLast((p) => p.nr % SÄTZE === k && p.zeit + PLATSCH <= t), s = q ? t - q.zeit - PLATSCH : -1, [ab, stark] = (q && antwort(q.nr) === 'echo' ? ECHO.findLast(([e]) => s >= e) : undefined) ?? ECHO[0];
    for (let i = 0; i < JE_SATZ; i++) out[`tropfen${k * JE_SATZ + i}`] = spritzt(i, s - ab, ruhig && i % 2 ? 0 : stark, ruhig);
  }
  const art = nr ? antwort(nr) : 'echo', sprung = clamp(springt / SPRUNG), scheu = art === 'augen';
  const da = art !== 'echo' && springt < SPRUNG && (sichtbar || springt >= 0), quak = QUAKT.reduce((m, q) => Math.max(m, oben > q ? Math.sin(clamp((oben - q) / 0.42) * Math.PI) : 0), 0);
  // Neben dem großen Frosch hat der Henkel keinen Platz, er liegt nach hinten.
  const legt = da && art === 'frosch' && springt < 0 ? 1.25 : 0, endeY = sichtbar ? y + HOCH + HENKEL * Math.cos(legt) : 0.1, endeZ = sichtbar ? z - HENKEL * Math.sin(legt) : 0;
  out.henkel = { rx: -legt };
  out.seil = { rx: -Math.atan2(endeZ, WELLE - endeY), sy: Math.hypot(WELLE - endeY, endeZ) };
  // Der Scheue schaut nur über den Rand, seine Füße bleiben im Eimer.
  const g = scheu ? 0.7 : 1, sitz = HOCH - (scheu ? 0.15 : 0.02), auf = ruhig ? 0 : 0.16 * Math.sin(sprung * Math.PI);
  out.frosch = {
    x, y: (sprung ? EIMER[1] + sitz + auf - 1.5 * sprung * sprung : y + sitz), z: sprung ? EIMER[2] * (1 - (ruhig ? 0 : Math.min(1, sprung * 1.25))) : z,
    ry: Math.atan2(von[0], von[2]), sx: g * (1 + quak * 0.05), sy: g * (1 - quak * 0.06), sz: g * (1 + quak * 0.05), show: da,
  };
  // Er zwinkert beim Ankommen und bevor er springt.
  out.augen = { sy: Math.max(0.1, 1 - [1.55, 2.75].reduce((m, b) => m + smooth(b - 0.09, b, oben) * (1 - smooth(b + 0.05, b + 0.14, oben)), 0)) };
  const k = 0.35 + (scheu ? 0.35 : 1.05) * quak;
  out.kehle = { sx: k * 1.15, sy: k, sz: k };
  out['mütze'] = { show: art === 'frosch', rz: 0.12 };
  return out;
};
export const zisterne: Model<Blick> = {
  name: 'zisterne', area: { x0: -0.95, x1: 1.12, z0: -0.85, z1: 0.88, top: 2.2 },
  base: grund, detail: nah, parts: teile, pose: stellung, lamps: [], windows: [], signs: [], smokes: [],
};
