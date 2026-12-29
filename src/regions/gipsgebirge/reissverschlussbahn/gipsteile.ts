import type { Object3D } from 'three';
import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Draw, Eye, Site } from '../../contract.ts';
import { BRUNNEN, SCHÜTTELN, WURF, bankplatz, besetzt, gips, ladung, type Spritzer, type Ziel } from './gips.ts';
import { griff } from '../../../sim/griffe.ts';
import { C } from './kit.ts';
import { BAENKE, LAGE } from './masse.ts';

const [X, Y, Z] = LAGE.quirlbrunnen, NASS = { snow: 0, glow: 0.06 }, WEISS = 0xfbf8f0, SITZ = 0.46;
/** Haube auf Mütze, Hut oder Glatze, mit drei Nasen am Rand. Ursprung am unteren Rand. */
const haube: Draw = (g) => {
  g.ball(0.235, 0, 0.05, 0, WEISS, { ...NASS, sy: 0.82 }, 12).ball(0.15, 0.03, 0.2, -0.01, WEISS, { ...NASS, sy: 0.8 }, 10).ball(0.07, 0.07, 0.32, 0, WEISS, NASS, 7);
  for (const [a, l] of [[0.5, 0.12], [2.3, 0.07], [4.1, 0.1], [5.4, 0.05]] as const) g.ball(0.055, Math.sin(a) * 0.205, 0.02 - l * 0.5, Math.cos(a) * 0.205, WEISS, { ...NASS, sy: 1 + l * 9 }, 6);
};
const spritzer: Draw = (g) => { g.ball(0.13, 0, 0, 0, WEISS, NASS, 7).ball(0.075, 0.02, 0.02, -0.15, WEISS, NASS, 6); };
/* Männchen aus drei Ladungen, Ursprung jeweils unten; es schaut nach +z. */
const po: Draw = (g) => { g.ball(0.4, 0, 0.27, 0, WEISS, { ...NASS, sy: 0.72 }, 12); for (const x of [-0.19, 0.19]) g.ball(0.13, x, 0.12, 0.36, WEISS, { ...NASS, sz: 1.5 }, 8); };
const bauch: Draw = (g) => { g.ball(0.3, 0, 0.24, 0, WEISS, NASS, 12); for (const x of [-1, 1]) g.ball(0.085, x * 0.31, 0.2, 0.1, WEISS, { ...NASS, sy: 1.9 }, 7); for (const y of [0.18, 0.31]) g.ball(0.032, 0, y, 0.292, C.eisen, { snow: 0 }, 6); };
const kopf: Draw = (g) => {
  g.ball(0.235, 0, 0.2, 0, WEISS, NASS, 12);
  for (const x of [-0.085, 0.085]) g.ball(0.034, x, 0.255, 0.212, 0x22201f, { snow: 0 }, 7);
  // Die Nase ist ein Lämpchen vom Quirl.
  g.ball(0.055, 0, 0.185, 0.25, C.warm, { snow: 0, glow: 1.4 }, 8);
  for (const x of [-2, -1, 0, 1, 2]) g.ball(0.016, x * 0.034, 0.105 + Math.abs(x) * 0.012, 0.217 - Math.abs(x) * 0.006, 0x22201f, { snow: 0 }, 5);
};
const JE_WURF = 10, BROCKEN = 5;

/** Bewegte Teile des Brunnens. `gips.ts` weiß, wer etwas abbekommt, hier steht nur, wie es aussieht. */
export function gipsbild(site: Site): (w: World, eye: Eye) => number {
  const part = (d: Draw): Object3D => { const o = site.part(d); o.visible = false; return o; };
  const hauben = Array.from({ length: 6 + BAENKE.length }, () => part(haube)), flug = [0, 1].map(() => Array.from({ length: JE_WURF }, () => part(spritzer))), brocken = Array.from({ length: BROCKEN }, () => part(spritzer));
  const leute = BAENKE.map(() => [part(po), part(bauch), part(kopf)] as const);
  let gepufft = -Infinity;

  return (w, eye) => {
    const { tipps } = griff(w, BRUNNEN), t = w.time;
    for (const o of [...hauben, ...flug.flat(), ...brocken, ...leute.flat()]) o.visible = false;
    if (!tipps.length) return 0;
    const { wer, spritzer: würfe, fest } = gips(w), ruhig = eye.calm;
    const wackelt = (z: Ziel): number => {
      const s = würfe.findLast((q) => q.schüttelt?.wer === z), d = s ? t - s.zeit : 0;
      return s ? Math.sin(d * 26) * smooth(SCHÜTTELN.ab, SCHÜTTELN.ab + 0.2, d) * smooth(SCHÜTTELN.aus, SCHÜTTELN.los + 0.2, d) * (ruhig ? 0.25 : 1) : 0;
    };
    /** Unterer Rand der Haube */
    const scheitel = (z: Ziel): { x: number; y: number; z: number; ry: number; k: number } => {
      if (typeof z === 'number') { const b = bankplatz(z); return { ...b, y: Y + SITZ + 1.24, k: 0.95 }; }
      const kind = z.kind === 'kind', hoch = (z.pose === 'sitz' ? 1.055 : 1.175) + (kind ? 0.05 : 0), vor = z.pose === 'sitz' ? 0 : 0.01;
      return { x: z.x + Math.sin(z.heading) * vor, y: z.y + hoch * z.size, z: z.z + Math.cos(z.heading) * vor, ry: z.heading, k: z.size * (kind ? 1.16 : 1) };
    };
    let h = 0;
    for (const e of wer) {
      const { ziel } = e, n = ladung(e, t), an = typeof ziel === 'number', rüttel = wackelt(ziel);
      if (an) {
        // Setzt sich doch jemand hin, macht es Platz.
        if (besetzt(w, ziel)) continue;
        const { x, z, ry } = bankplatz(ziel);
        leute[ziel]!.forEach((o, i) => {
          const k = clamp(n - i) * fest, unter = [0, 0.44, 0.84][i]!;
          o.visible = k > 0.01;
          // Beim Landen quillt es erst breit, am Ende sackt es wieder zusammen.
          const breit = (1 + 0.35 * Math.sin(k * Math.PI)) * smooth(0, 0.25, k);
          o.position.set(x + Math.cos(ry) * rüttel * 0.07 * i, Y + SITZ + unter * lerp(0.35, 1, fest), z - Math.sin(ry) * rüttel * 0.07 * i);
          // Fertig schaut es dem Quirl zu, über die eigene Schulter.
          o.rotation.set(0, ry + rüttel * 0.35 * i + (i === 2 && !ruhig ? Math.sin(t * 1.7 + ziel) * 0.35 : 0), rüttel * 0.1 * i);
          o.scale.set(breit, k, breit);
        });
      } else if (!ziel.visible) continue;
      const m = an ? n - 3 : n, o = hauben[h];
      if (m <= 0.01 || !o) continue;
      h++;
      const { x, y, z, ry, k } = scheitel(ziel), groß = k * (m < 1 ? 1 : 1 + Math.min(m - 1, 3) * 0.06), auf = Math.min(1, m);
      o.visible = fest > 0.01;
      o.position.set(x + Math.cos(ry) * rüttel * 0.05, y, z - Math.sin(ry) * rüttel * 0.05);
      o.rotation.set(0, ry + rüttel * 0.6, rüttel * 0.22);
      o.scale.set(groß * smooth(0, 0.4, auf) * (1 + (1 - fest) * 0.2), groß * auf * fest * (m < 1 ? 1 : 1 + Math.min(m - 1, 3) * 0.24), groß * smooth(0, 0.4, auf) * (1 + (1 - fest) * 0.2));
    }
    if (!ruhig) {
      const fliegt = (o: Object3D, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, q: number, hoch: number, größe: number): void => {
        o.visible = q > 0 && q < 1;
        o.position.set(lerp(a.x, b.x, q), lerp(a.y, b.y, q) + 4 * q * (1 - q) * hoch, lerp(a.z, b.z, q));
        o.rotation.set(q * 5, Math.atan2(b.x - a.x, b.z - a.z), 0);
        o.scale.setScalar(größe);
      };
      würfe.slice(-2).forEach((s: Spritzer, j) => s.auf.forEach((ziel, i) => {
        const o = flug[j]![i], b = typeof ziel === 'number' ? { ...bankplatz(ziel), y: Y + SITZ + 0.3 } : scheitel(ziel), a = Math.atan2(b.x - X, b.z - Z);
        if (o) fliegt(o, { x: X + Math.sin(a) * 1.2, y: Y + 1.7, z: Z + Math.cos(a) * 1.2 }, b, (t - s.zeit - WURF.ab - i * 0.05) / WURF.flug, 1.5, 1.5);
      }));
      const s = würfe.findLast((q) => q.schüttelt?.nachbar != null)?.schüttelt, zeit = würfe.findLast((q) => q.schüttelt?.nachbar != null)?.zeit ?? 0;
      if (s && s.nachbar !== null) brocken.forEach((o, i) => fliegt(o, scheitel(s.wer), scheitel(s.nachbar!), (t - zeit - SCHÜTTELN.los - i * 0.05) / (SCHÜTTELN.an - SCHÜTTELN.los), 0.6 + (i % 3) * 0.3, 1));
      const { zeit: neu } = tipps.at(-1)!;
      if (neu > gepufft) {
        gepufft = neu;
        if (t - neu < 0.5) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; site.puff(X + Math.sin(a) * 1.3, Y + 1.8, Z + Math.cos(a) * 1.3, 0.3, 1.15, 0.9, 1.6, Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0.4); }
      }
    }
    // Ganze Umdrehungen, damit er danach weiterrührt, als wäre nichts gewesen.
    return tipps.reduce((sum, q) => sum + TAU * (ruhig ? 1 : 4) * (1 - (1 - smooth(0, 1, Math.min(1, (t - q.zeit) / 5))) ** 2), 0);
  };
}
