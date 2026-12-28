import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { GLUTSAUM } from '../../../world/table/index.ts';
import type { Scene } from '../../contract.ts';
import { grid, steps } from '../../flaechen.ts';
import { place } from '../../place.ts';
import { laterne, tafel } from '../../streichholzwald/land/weg.ts';
import { figur } from '../figur.ts';
import { auslauf, neben, profil, züge, type Punkt, type Rand } from '../kante.ts';
import { HELFER, KIND, LATERNE, MANN, TAFEL } from './lage.ts';

const SCHNEE = 0xf2f6fb, WEICH = 0xd5e2ee, NASS = 0x9fb7c8, WASSER = 0x27333c, KOHLE = 0x1b1512, TROCKEN = { snow: 0 } as const;
/** Abgetauter Rand: oben rund, unten von der Wärme unterhöhlt. Links liegt die Asche. */
const LIPPE: readonly Rand[] = [
  { raus: -2.7, hoch: -0.08, farbe: SCHNEE }, { raus: -1.9, hoch: 0.2, farbe: SCHNEE }, { raus: -1, hoch: 0.45, farbe: SCHNEE }, { raus: -0.35, hoch: 0.42, farbe: WEICH }, { raus: 0.12, hoch: 0.28, farbe: NASS }, { raus: 0.3, hoch: 0.1, farbe: NASS }, { raus: 0.05, hoch: -0.1, farbe: NASS },
];
/** Schmelzwasser vor dem Schnee, mal breit, mal nur ein Strich. Davor stehen einzelne Pfützen. */
function schmelze(g: Geo, l: readonly Punkt[]): void {
  const breit = ({ p }: Punkt): number => (0.55 + 0.5 * Math.sin(p[0] * 0.9 + p[2] * 0.7) + 0.25 * Math.sin(p[0] * 1.3 - p[2] * 1.1)) * auslauf(p[0], p[2]);
  grid(g, steps(l.length - 1), [0, 1], (i, v) => neben(l[i]!, 0.05 + v * Math.max(0.12, 0.35 + breit(l[i]!)), 0, 0.05), WASSER, { snow: 0, stuff: 'metall' });
}
/** Aus der Nähe: Tropfen hängen am Rand, einige sind schon unterwegs. */
const tropfen = (l: readonly Punkt[]) => (g: Geo): void => l.forEach((q, i) => {
  if (auslauf(q.p[0], q.p[2]) < 1) return;
  for (const k of [0.1, 0.65]) {
    const n = Math.abs(Math.sin(i * 7.3 + k * 31 + q.p[0]) * 91.7) % 1;
    if (n < 0.5) g.ball(0.04 + n * 0.05, ...neben(q, 0.26, k, 0.08 + n * 0.08), 0xa9cbdd, { snow: 0, sy: 1.5, stuff: 'metall' }, 5);
    if (n > 0.72) g.cyl(1, 1, 0.02, ...neben(q, 1.1 + n * 0.9, k, 0.03), WASSER, { snow: 0, sx: 0.12 + n * 0.16, sz: 0.1 + n * 0.12, stuff: 'metall' }, 8);
  }
});
/** Wie viel vom Schneemann steht, 0 bis 1: Bei Tag sackt er zusammen, am Abend bauen ihn die Kinder wieder auf. */
export const standhaft = (h: number): number => (h < 8 ? 1 : h < 17 ? 1 - smooth(8, 17, h) : smooth(17, 20, h));

const kugel = (r: number) => (g: Geo): void => void g.ball(r, 0, r, 0, SCHNEE, { stuff: 'schnee', snow: 0.4 }, 18);
/** Sieht nach +z. Fuß ist der Hals. */
const kopf = (g: Geo): void => {
  g.ball(0.42, 0, 0.36, 0, SCHNEE, { stuff: 'schnee', snow: 0.4 }, 16).torus(0.38, 0.1, 0, 0.04, 0, 0xb5342f, { rx: Math.PI / 2, ...TROCKEN });
  g.box(0.17, 0.62, 0.08, 0.26, -0.6, 0.44, 0xb5342f, { rx: -0.15, ...TROCKEN });
  g.cone(0.08, 0.52, 0, 0.1, 0.62, 0xe07a2a, { rx: Math.PI / 2, ...TROCKEN }, 8);
  for (const k of [-1, 1]) g.ball(0.055, k * 0.15, 0.48, 0.37, KOHLE, TROCKEN, 7);
  // Sonnenbrille? Nein, Ohrenschützer. Man friert ja sonst.
  for (const k of [-1, 1]) g.ball(0.16, k * 0.42, 0.36, 0, 0x2f6e72, { sx: 0.6, ...TROCKEN }, 10);
  g.torus(0.43, 0.035, 0, 0.38, 0, 0x2f6e72, TROCKEN);
};
/** Beide Arme nach vorn, die Hände zur Wärme */
const arme = (g: Geo): void => {
  for (const k of [-1, 1]) {
    g.beam([k * 0.42, 0, 0.1], [k * 0.5, 0.12, 1.15], 0.045, 0x4a3426, TROCKEN);
    for (const f of [-0.14, 0, 0.14]) g.beam([k * 0.5, 0.12, 1.12], [k * 0.5 + f, 0.3 - Math.abs(f) * 0.5, 1.4], 0.028, 0x4a3426, TROCKEN);
  }
};
const pfütze = (g: Geo): void => void g.cyl(1, 1, 0.03, 0, 0, 0, 0x5f8296, { snow: 0, sz: 0.8, stuff: 'metall' }, 22);

/** Der Glutwinkel ist warm. Der Schnee ringsum taut in Zungen ab, und mancher kommt gerade deshalb her. */
export const glut: Scene = {
  build: (site) => {
    const { g } = site, boden = heightAt;
    for (const l of züge(GLUTSAUM, 1.25)) {
      const m = l[l.length >> 1]!.p;
      schmelze(g, l);
      site.near(m[0], m[2], tropfen(l), { until: 70 });
      profil(g, l, LIPPE, { stuff: 'schnee', snow: 0.7, höhe: auslauf });
    }
    place(site, tafel('Nur kurz aufwärmen.'), [TAFEL.x, boden(TAFEL.x, TAFEL.z), TAFEL.z], TAFEL.ry);
    place(site, laterne, [LATERNE.x, boden(LATERNE.x, LATERNE.z), LATERNE.z], LATERNE.ry);
    const unten = site.part(kugel(0.85)), mitte = site.part(kugel(0.62)), haupt = site.part(kopf), greift = site.part(arme), lache = site.part(pfütze);
    const kind = figur('Schneemannbauerin', 0.08, 0.55, 0.74, 'schaufel'), helfer = figur('Schneemannhelfer', 0.6, 0.14, 0.74), fuß = boden(MANN.x, MANN.z) + 0.3;
    for (const o of [unten, mitte, haupt, greift]) o.rotation.y = Math.PI / 2;
    return {
      figures: [kind, helfer],
      update: (w, dt) => {
        const h = w.hour, s = standhaft(h), a = lerp(0.42, 1, s), b = lerp(0.5, 1, s), breit = lerp(1.22, 1, s), wach = smooth(7.5, 8, h) * (1 - smooth(20.5, 21, h)), baut = h >= 17 && h < 20;
        // Es sackt zusammen: flacher und breiter, der Kopf kippt ein wenig nach vorn.
        const y1 = fuß - 0.2, y2 = y1 + 1.5 * a, y3 = y2 + 1.12 * b;
        unten.position.set(MANN.x, y1, MANN.z), unten.scale.set(breit, a, breit);
        mitte.position.set(MANN.x + 0.12 * (1 - s), y2, MANN.z), mitte.scale.set(breit, b, breit);
        haupt.position.set(MANN.x + 0.3 * (1 - s), y3, MANN.z), haupt.rotation.set(0.4 * (1 - s), Math.PI / 2, 0.12 * (1 - s), 'YXZ');
        greift.position.set(MANN.x, y2 + 0.75 * b, MANN.z), greift.rotation.set(0.35 * (1 - s), Math.PI / 2, 0, 'YXZ');
        const nass = clamp(1 - s) * 1.5;
        lache.visible = nass > 0.1;
        lache.position.set(MANN.x + 1.7, boden(MANN.x + 1.9, MANN.z) + 0.07, MANN.z), lache.scale.set(nass, 1, nass);
        const ruck = baut ? (Math.sin(w.time * 1.4) + 1) * 0.12 : 0;
        kind.x = KIND.x + ruck, kind.z = KIND.z, kind.heading = Math.atan2(MANN.x - KIND.x, MANN.z - KIND.z), kind.pose = baut ? 'arbeit' : 'schau';
        helfer.x = HELFER.x, helfer.z = HELFER.z, helfer.heading = Math.atan2(MANN.x - HELFER.x, MANN.z - HELFER.z), helfer.pose = baut ? 'arbeit' : s < 0.5 ? 'frier' : 'schau';
        for (const p of [kind, helfer]) p.y = boden(p.x, p.z), p.alpha = wach, p.phase += dt * (baut ? 1 : 0.4);
      },
    };
  },
};
