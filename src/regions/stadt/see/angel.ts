import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE, type Part, type Pose, type V3 } from '../../model.ts';
import { HEIM, HERAUS, HÜPFER, JE, LOS, STEHT, ZURÜCK, fang, heim, platscht, rute, type Rute } from './fang.ts';
import { DRY, HUE, line } from './kit.ts';
import { HOLE, STOOL } from './masse.ts';

/* Ansgars Angel und was daran hängt. Achsen und Ursprung wie der Angelplatz: der Hocker. */
export type AngelState = { readonly tipps: readonly Tipp[]; readonly time: number; readonly here: boolean; readonly bite: number; readonly ruhig: boolean };

const LOCH = { x: HOLE.x - STOOL.x, z: HOLE.z - STOOL.z } as const;
/** Griff der Rute in seinen Händen, Richtung und Steigung in Ruhe, Länge bis zur Biegung und ab da */
const GRIFF: V3 = [0.2, 0.54, 0.18], DREH = 0.844, STEIGT = 0.542, L1 = 0.56, L2 = 0.564;
/** Hier stehen die Stiefel in der Reihe, der linke und der rechte Neue zuletzt. */
const REIHE = { z: -0.62, alt: [0.5, 0.72], neu: { links: 0.97, rechts: 1.19 } } as const;
const STIEFEL = 0x3f8f6a, FISCH = 0xf08a3c;

/** Gummistiefel, Spitze nach +z, 0,3 hoch. Oben die Schlaufe, an der er hing. */
function stiefel(g: Geo, c: number, x: number, z: number, ry: number, rz = 0): void {
  g.at(x, 0, z, ry, () => {
    g.cyl(0.072, 0.062, 0.2, rz * 0.1, 0.1, -0.03, c, DRY, 10); g.cyl(0.08, 0.08, 0.03, rz * 0.1, 0.28, -0.03, HUE.creme, DRY, 10); g.cyl(0.062, 0.062, 0.006, rz * 0.1, 0.308, -0.03, HUE.dunkel, DRY, 10);
    g.ball(0.075, 0, 0.07, 0.06, c, { snow: 0, sz: 1.5, sy: 0.85 }, 10); g.box(0.13, 0.03, 0.25, 0, 0, 0.03, HUE.dunkel, DRY);
  });
}
/** Seine Sammlung, zwei einzelne */
export const sammlung = (g: Geo): void => { stiefel(g, WARE.holz, REIHE.alt[0], REIHE.z, 0.12); stiefel(g, 0x8a4a3a, REIHE.alt[1], REIHE.z - 0.03, -0.1); };

/** Hängt an der Schnur, Maul oben. Breitseite nach ±z. */
function fisch(g: Geo): void {
  g.ball(0.115, 0, -0.2, 0, FISCH, { snow: 0, sy: 1.75, sz: 0.55 }, 12);
  g.ball(0.1, 0.03, -0.2, 0, 0xffe2b0, { snow: 0, sy: 1.6, sz: 0.6 }, 10);
  g.torus(0.03, 0.012, 0, -0.012, 0, 0xffb9a0, { snow: 0, rx: Math.PI / 2 });
  for (const s of [-1, 1]) {
    g.ball(0.042, -0.035, -0.1, s * 0.05, 0xfffaf0, DRY, 9); g.ball(0.022, -0.035, -0.092, s * 0.083, 0x120e0c, DRY, 7);
    g.cone(0.05, 0.12, 0.02, -0.28, s * 0.07, 0xd96a28, { snow: 0, rx: s * 2.4, sx: 0.7, sz: 0.3 }, 6);
    for (const y of [-0.24, -0.31]) g.box(0.13, 0.022, 0.01, -0.01, y, s * 0.062, 0xfff1d8, DRY);
  }
  g.cone(0.07, 0.2, -0.1, -0.28, 0, 0xd96a28, { snow: 0, rz: 0.5, sz: 0.25 }, 6);
}
const flosse = (g: Geo): void => { for (const s of [-1, 1]) g.cone(0.07, 0.19, s * 0.055, -0.17, 0, 0xd96a28, { snow: 0, rz: -s * 0.45, sz: 0.25 }, 7); };

const SÄTZE = 3, JE_SATZ = 14;
export const angelTeile: readonly Part[] = [
  { name: 'angel', at: GRIFF, draw: () => {} },
  { name: 'rute', parent: 'angel', at: [0, 0, 0], draw: (g) => {
    g.beam([0, 0, -0.04], [0, 0, L1], 0.018, HUE.brettHell, DRY); g.beam([0, 0, -0.05], [0, 0, 0.24], 0.028, HUE.leine, DRY);
    g.cyl(0.045, 0.045, 0.05, 0.03, -0.045, 0.3, HUE.messing, { rz: Math.PI / 2, snow: 0 }, 10);
  } },
  { name: 'spitze', parent: 'rute', at: [0, 0, L1], draw: (g) => { g.beam([0, 0, -0.01], [0, 0, L2], 0.013, HUE.brettHell, DRY); g.ball(0.02, 0, 0, L2, HUE.messing, DRY, 6); } },
  { name: 'schnur', at: [0, 0, 0], draw: (g) => line(g, [[0, 0, 0], [0, -1, 0]], 0.006, HUE.creme) },
  { name: 'schwimmer', at: [0, 0, 0], draw: (g) => { g.ball(0.042, 0, 0, 0, WARE.band, DRY, 8); g.ball(0.036, 0, -0.022, 0, HUE.creme, DRY, 8); } },
  { name: 'links', at: [0, 0, 0], draw: (g) => stiefel(g, STIEFEL, 0, 0, 0) }, { name: 'rechts', at: [0, 0, 0], draw: (g) => stiefel(g, STIEFEL, 0, 0, 0) },
  { name: 'fisch', at: [0, 0, 0], draw: fisch }, { name: 'flosse', parent: 'fisch', at: [0, -0.37, 0], draw: flosse },
  ...Array.from({ length: SÄTZE * JE_SATZ }, (_, i): Part => ({ name: `spritzer${i}`, at: [0, 0, 0], draw: (g) => void g.ball(0.026, 0, 0, 0, 0xcfeaf8, { snow: 0, glow: 0.22 }, 4) })),
];

/** Rutenspitze */
function spitze({ dreh, heb, bieg }: { dreh: number; heb: number; bieg: number }): V3 {
  const a = DREH + dreh, e = STEIGT + heb, f = e - bieg, r = L1 * Math.cos(e) + L2 * Math.cos(f);
  return [GRIFF[0] + Math.sin(a) * r, GRIFF[1] + L1 * Math.sin(e) + L2 * Math.sin(f), GRIFF[2] + Math.cos(a) * r];
}
/** Ende der Schnur zur Zeit `t`. Was daran hängt, schwingt nach. */
function haken(tipps: readonly Tipp[], t: number, ruhig: boolean, zupft = 0): { r: Rute; sp: V3; h: V3 } {
  const r0 = rute(tipps, t, ruhig), r = { ...r0, heb: r0.heb + Math.sin(t * 0.7) * 0.012, bieg: r0.bieg + 0.12 * zupft }, sp = spitze(r);
  const pendel = ruhig ? 0 : tipps.reduce((p, { zeit }) => { const s = t - zeit; return s < 0 ? p : p * (1 - smooth(0, 0.3, s)) + 0.1 * smooth(HERAUS, 1, s) * (1 - smooth(2.2, 2.9, s)) * Math.sin(s * 6.5); }, 0);
  return { r, sp, h: [sp[0] + pendel, sp[1] - r.lang, sp[2] + pendel * 0.6] };
}
/** Der Stiefel aus Tipp `i` */
function steht(tipps: readonly Tipp[], i: number, t: number, x: number, hier: V3, ruhig: boolean): Pose & { x: number; y: number; z: number } {
  const { zeit } = tipps[i]!, s = t - zeit, h = t - heim(tipps, i), danach = tipps[i + 1];
  // Kommt der nächste Tipp, bevor er in der Reihe steht, fliegt er das letzte Stück allein.
  const los = clamp((danach?.zeit ?? Infinity) - zeit, HERAUS - 0.1, LOS), eilt = los < LOS, dauer = eilt ? 0.6 : STEHT - LOS;
  if (s < HERAUS - 0.1 || h > HEIM) return { x: hier[0], y: hier[1] - 0.31, z: hier[2], show: false };
  if (s < los) return { x: hier[0], y: hier[1] - 0.31, z: hier[2], rx: ruhig ? 0 : 0.25 * Math.sin(s * 9), show: true };
  if (h < 0) {
    // Fallen gelassen, federt einmal nach
    const f = clamp((s - los) / dauer), q = s - los - dauer, platt = q > 0 ? 0.25 * Math.sin(q * 16) * Math.max(0, 1 - q / 0.5) * (ruhig ? 0.3 : 1) : 0;
    const [ax, ay, az] = f < 1 ? haken(tipps, zeit + los, ruhig).h : hier, fällt = eilt ? f : f * f;
    // Bevor er losgeht, zuckt er kurz.
    const will = !ruhig && h > -0.45 ? 0.09 * Math.sin(h * 40) : 0;
    return { x: lerp(ax, x, f), y: lerp(ay - 0.31, 0, fällt) + (eilt ? 0.7 * Math.sin(f * Math.PI) : 0), z: lerp(az, REIHE.z, f), rz: will, sy: 1 - platt, sx: 1 + platt * 0.5, sz: 1 + platt * 0.5, show: true };
  }
  const n = h / JE, u = n % 1, rein = n > HÜPFER - 1 ? u : 0, weit = (Math.min(HÜPFER, Math.floor(n) + smooth(0.1, 0.9, u))) / HÜPFER;
  return { x: lerp(x, LOCH.x + (x > 1.05 ? 0.16 : -0.1), weit), y: (ruhig ? 0.14 : 0.3) * Math.sin(u * Math.PI) - 0.55 * rein * rein, z: lerp(REIHE.z, LOCH.z - 0.05, weit), rx: ruhig ? 0 : -0.35 * Math.cos(u * Math.PI), show: true };
}

export function angelPose({ tipps, time: t, here, bite, ruhig }: AngelState): Record<string, Pose> {
  const { r, sp, h: ende } = haken(tipps, t, ruhig, bite * (0.5 + 0.5 * Math.sin(t * 17)));
  const dx = ende[0] - sp[0], dy = ende[1] - sp[1], dz = ende[2] - sp[2], lang = Math.hypot(dx, dy, dz), k = Math.min(0.12 / lang, 1);
  const out: Record<string, Pose> = {
    angel: { ry: DREH + r.dreh, show: here }, rute: { rx: -(STEIGT + r.heb) }, spitze: { rx: r.bieg },
    schnur: { x: sp[0], y: sp[1], z: sp[2], rx: Math.atan2(-dz, -dy), rz: Math.asin(dx / lang), sy: lang, show: here },
    schwimmer: { x: ende[0] - dx * k, y: ende[1] - dy * k, z: ende[2] - dz * k, show: here },
  };
  for (const was of ['links', 'rechts'] as const) {
    const i = tipps.findLastIndex((q) => fang(q.nr) === was);
    if (i < 0) { out[was] = { show: false }; continue; }
    const x = REIHE.neu[was], neu = steht(tipps, i, t, x, ende, ruhig);
    // Wer trommelt, fischt den nächsten, bevor der alte im Wasser ist: Dann rutscht der alte das letzte Stück schnell hinein.
    const vor = i >= 3 ? steht(tipps, i - 3, t, x, ende, ruhig) : null, w = smooth(0.2, HERAUS, t - tipps[i]!.zeit);
    out[was] = vor?.show && w < 1 ? { ...vor, x: lerp(vor.x, neu.x, w), y: lerp(vor.y, neu.y, w), z: lerp(vor.z, neu.z, w) } : neu;
  }
  const fi = tipps.findLastIndex((q) => fang(q.nr) === 'fisch'), f = tipps[fi], s = f ? t - f.zeit : -1, zappelt = ruhig ? 0.15 : 1;
  // Er hängt nur kurz da und schaut. Kommt schon der nächste Tipp, plumpst er gleich zurück.
  const los = f ? Math.min(ZURÜCK, (tipps[fi + 1]?.zeit ?? Infinity) - f.zeit) : 0, frei = Math.max(0, s - los), [fx, fy, fz] = f && frei ? haken(tipps, f.zeit + los, ruhig).h : ende, rein = smooth(0, 0.35, frei);
  out.fisch = { x: lerp(fx, LOCH.x, rein), y: fy - 4.5 * frei * frei - 0.8 * frei, z: lerp(fz, LOCH.z, rein), ry: 0.35, rz: zappelt * 0.16 * Math.sin(s * 11), show: s > HERAUS - 0.1 && los > HERAUS - 0.1 && frei < 0.55 };
  out.flosse = { rz: zappelt * 0.55 * Math.sin(s * 22 - 0.8) };
  const wann = platscht(tipps).filter((q) => q <= t);
  for (let k = 0; k < SÄTZE; k++) {
    const n = wann.length - 1 - ((wann.length - 1 - k + SÄTZE) % SÄTZE), h = n >= 0 ? t - wann[n]! : -1;
    for (let i = 0; i < JE_SATZ; i++) {
      const q = (i * 0.618) % 1, a = i * 2.4, u = h - ((i * 0.382) % 1) * 0.1, y = -0.2 + (3 + q * 1.4) * (ruhig ? 0.7 : 1) * u - 6.6 * u * u, g = (0.6 + q * 0.7) * (1 - smooth(0.45, 0.7, u)), rad = 0.05 + (0.3 + (1 - q) * 0.5) * u;
      out[`spritzer${k * JE_SATZ + i}`] = u < 0 || u > 0.7 || h < 0 || y < -0.24 ? { show: false } : { x: LOCH.x - 0.06 + Math.sin(a) * rad, y, z: LOCH.z - 0.06 + Math.cos(a) * rad, sx: g, sy: g, sz: g };
    }
  }
  return out;
}
