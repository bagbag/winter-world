import { clamp, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { augapfel, pupille } from '../../augen.ts';
import type { Part, Pose, V3 } from '../../model.ts';
import { DISH, PIVOT } from './gang.ts';
import { DRY, F, WARE, flake, tube } from './kit.ts';
import type { Blase } from './pusten.ts';

/** Gesicht auf der Kugel, der Pinsel, der es malt, und die Flocken, die beim Plopp herauskommen. Gezeichnet um eine Kugel mit Halbmesser 1, Blick nach +z. */
const FLOCKEN = 14, FALL = 1.7, SCHWARZ = 0x241a16;
/** Punkt auf der Kugel, etwas davor */
const auf = (x: number, y: number, k = 1): V3 => [x * k, y * k, Math.sqrt(1 - x * x - y * y) * k];
const AUGE = [auf(-0.34, 0.24), auf(0.34, 0.24)] as const, MUND = auf(0, -0.3);
/** Pinselglas auf dem Malertisch */
const GLAS: V3 = [DISH[0] + 0.66, 1.15, DISH[2] + 0.25];
const flocke = (g: Geo): void => flake(g, 1, 0, 0, 0, 0xf4faff, DRY);

export const gesicht: readonly Part[] = [
  { name: 'gesicht', at: PIVOT, draw: (g) => { for (const x of [-0.6, 0.6]) { const [a, b, c] = auf(x, -0.08); g.ball(0.13, a, b, c, WARE.salz, { snow: 0, sz: 0.35, ry: Math.asin(x) }, 10); } } },
  ...AUGE.map((at, i): Part => ({ name: `auge${i}`, parent: 'gesicht', at, draw: augapfel })),
  ...AUGE.map((_, i): Part => ({ name: `pupille${i}`, parent: `auge${i}`, at: [0, 0, 0.1], draw: pupille })),
  { name: 'lacht', parent: 'gesicht', at: MUND, draw: (g) => {
    // Heller Rand und eigenes Leuchten: Hinter dem Glas ist die Werkstatt dunkel und rot.
    const bogen = (k: number, z: number): V3[] => [-1, -0.5, 0, 0.5, 1].map((u) => { const x = u * 0.38 * k, y = -0.43 + u * u * 0.22, p = auf(x, y, 1.02); return [p[0], y * 1.02 - MUND[1], p[2] - MUND[2] + z]; });
    tube(g, bogen(1.06, -0.05), 0.105, WARE.salz, { snow: 0, glow: -0.35 }, 14, 6);
    tube(g, bogen(1, 0.04), 0.075, 0xff4a34, { snow: 0, glow: -0.6 }, 14, 6);
  } },
  { name: 'oh', parent: 'gesicht', at: MUND, draw: (g) => { g.ball(0.15, 0, -0.06, 0, F.rot, { snow: 0, sz: 0.4 }, 12); g.ball(0.105, 0, -0.06, 0.03, SCHWARZ, { snow: 0, sz: 0.4 }, 12); } },
  {
    name: 'pinsel', at: [0, 0, 0],
    draw: (g) => {
      g.ball(0.1, 0, 0.09, 0, F.rot, { snow: 0, sy: 1.5 }, 10);
      g.cyl(0.075, 0.075, 0.16, 0, 0.18, 0, F.messing, DRY, 10);
      g.cyl(0.03, 0.065, 0.95, 0, 0.34, 0, F.holzHell, { snow: 0, stuff: 'holz' }, 10);
    },
  },
  ...Array.from({ length: FLOCKEN }, (_, i): Part => ({ name: `schnee${i}`, at: PIVOT, draw: flocke })),
];
const WEG: Pose = { show: false };
/** Er springt über das Ziel hinaus. */
const springt = (t: number): number => (t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(12 * t));

/** `c` ist die Mitte der Kugel, `knall` war sie beim Plopp, beide vom Drehpunkt der Pfeife aus. `zu` dreht das Gesicht zur Kamera. */
export function miene(b: Blase, c: V3, knall: V3, groß: number, zu: number, zeit: number, ruhig: boolean): Record<string, Pose> {
  const q = b.geplatzt, fällt = b.gemalt < 0 && q < FALL, r = fällt ? groß : b.r, m = fällt ? 9 : b.gemalt, out: Record<string, Pose> = {};
  if (m >= 0 && r > 0.02) {
    const y = fällt && !ruhig ? -4.6 * Math.max(0, q - 0.95) ** 2 : 0, k = r * (fällt ? 1 - smooth(1.3, FALL, q) : 1), [cx, cy, cz] = fällt ? knall : c;
    const zittern = b.bangt * (ruhig ? 0 : 0.02) * Math.sin(zeit * 47);
    out.gesicht = { x: cx + zittern, y: cy + y, z: cz, ry: zu, rx: -0.12, sx: k, sy: k, sz: k };
    // Beim Plopp zwinkert es einmal, schaut nach unten und versteht.
    const blinzelt = fällt ? Math.abs(q - 0.3) < 0.07 || Math.abs(q - 0.48) < 0.06 : m > 1.6 && m % 1.9 < 0.12, weit = 1 + 0.35 * (fällt ? 1 : b.bangt), unten = fällt ? smooth(0.55, 0.7, q) : 0;
    [0, 1].forEach((i) => {
      const s = springt(ruhig ? m : m - 0.25 - i * 0.25) * weit;
      out[`auge${i}`] = { sx: s, sy: s * (blinzelt ? 0.12 : 1), sz: 1, ry: Math.asin(AUGE[i]![0]) * 0.7, show: s > 0.02 };
      const p = 1 - 0.4 * (fällt ? 1 : b.bangt);
      out[`pupille${i}`] = { sx: p, sy: p, y: -0.09 * unten, x: b.bangt && !ruhig ? 0.03 * Math.sin(zeit * 31) : 0 };
    });
    const mund = springt(ruhig ? m : m - 0.8), oh = fällt || b.bangt > 0.15;
    out.lacht = { sx: mund, sy: mund, show: mund > 0.02 && !oh };
    out.oh = { sx: 0.8 + 0.5 * b.bangt, sy: 0.8 + 0.8 * b.bangt, show: oh };
  } else out.gesicht = WEG;

  // Der Pinsel hüpft aus dem Glas, tupft Auge, Auge, Mund und hüpft zurück.
  if (b.gemalt >= 0 && b.gemalt < 1.75 && !ruhig) {
    const t = b.gemalt, hin = smooth(0, 0.25, t) * (1 - smooth(1.2, 1.7, t)), s = Math.sin(zu), co = Math.cos(zu);
    const [zx, zy] = t < 0.5 ? AUGE[0] : t < 0.75 ? AUGE[1] : [0.34 * Math.sin((t - 0.95) * 9), MUND[1] - 0.05];
    const zz = Math.sqrt(1 - zx * zx - zy * zy) + 0.05, wo: V3 = [PIVOT[0] + c[0] + (zx * co + zz * s) * b.r, PIVOT[1] + c[1] + zy * b.r, PIVOT[2] + c[2] + (zz * co - zx * s) * b.r];
    const bogen = 0.9 * Math.sin(Math.PI * hin);
    out.pinsel = { x: GLAS[0] + (wo[0] - GLAS[0]) * hin, y: GLAS[1] + (wo[1] - GLAS[1]) * hin + bogen, z: GLAS[2] + (wo[2] - GLAS[2]) * hin, rx: 0.7 * hin, rz: -0.75 * hin + 0.2 * Math.sin(t * 34) * hin + (1 - hin) * hin * 8, sx: 0.6 + 0.5 * hin, sy: 0.6 + 0.5 * hin, sz: 0.6 + 0.5 * hin };
  } else out.pinsel = WEG;

  for (let i = 0; i < FLOCKEN; i++) {
    const g = q - i * 0.012;
    if (g < 0 || g > 3.2 || ruhig) { out[`schnee${i}`] = WEG; continue; }
    const h = 0.9 - (1.5 * (i + 0.5)) / FLOCKEN, a = i * 2.39996, w = Math.sqrt(1 - h * h), weit = groß * 0.5 + (1.5 + (i % 3) * 0.35) * (1 - Math.exp(-3.4 * g));
    const y = knall[1] + h * weit - 0.32 * g * g, k = (0.17 + (i % 3) * 0.05) * clamp(g * 12) * (1 - smooth(2.4, 3.2, g));
    // Vorn ist die Werkstatt offen, dorthin fliegen die meisten.
    out[`schnee${i}`] = { x: knall[0] + Math.cos(a) * w * weit + 0.15 * Math.sin(g * 3 + i), y: Math.max(y, 0.12 - PIVOT[1]), z: knall[2] + Math.sin(a) * w * weit * 0.6 + 0.4 * weit, rz: i + g * 1.3, ry: 0.6 * Math.sin(g * 2 + i), sx: k, sy: k, sz: k };
  }
  return out;
}
