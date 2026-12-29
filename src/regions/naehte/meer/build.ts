import { aufSitz } from '../../../sim/sitz.ts';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { WOLLSAUM, ring } from '../../../world/table/index.ts';
import { SEA } from '../../../world/table/shapes.ts';
import type { Scene } from '../../contract.ts';
import { grid, steps } from '../../flaechen.ts';
import type { V3 } from '../../model.ts';
import { place } from '../../place.ts';
import { laterne, tafel } from '../../streichholzwald/land/weg.ts';
import { yarn } from '../../wollweiden/schafweide/kit.ts';
import { figur } from '../figur.ts';
import { neben, züge, type Punkt } from '../kante.ts';
import { maschen } from '../maschen.ts';
import { BACH, LATERNE, LEINE, SITZ, SPITZE, TAFEL } from './lage.ts';

const CREME = 0xeed6b6, WEIN = 0x7d2c39, ROSE = 0xb4585f, SALBEI = 0x71896f, TROCKEN = { snow: 0 } as const;
const BAHNEN = [WEIN, CREME, ROSE, ROSE, CREME, WEIN, WEIN] as const, REIHEN = BAHNEN.length;
/** Nur die Ostkante. Die Nordkante hat ihren Saum aus dem Strickrand. */
const OST: readonly XZ[] = WOLLSAUM.filter(([x, z]) => x > -146 || z > 101);
/** Frei bleiben Gleis, Mehlsteg und Bach. */
const offen = (x: number, z: number): boolean => ring.nearest(x, z).d > 3.4 && ring.nearest(x + 8, z).d > 3 && !(z > 133.5 && z < 147.5) && Math.abs(z - BACH.z) > BACH.halb;
/** So weit hängt die Decke hinab. Ein Zipfel hier, ein Zipfel da. */
const lang = (z: number): number => 8.6 + 0.9 * Math.sin(z * 0.17) + 0.5 * Math.sin(z * 0.41 + 1);
/** Punkt der hängenden Decke: u am Rand entlang, v von der Kante nach unten. Sie liegt auf der Böschung und wirft weiche Falten. */
const hang = (l: readonly Punkt[], u: number, v: number, auf = 0): V3 => {
  const n = l.length - 1, i = Math.max(0, Math.min(n - 1, Math.floor(u))), k = u - i, a = l[i]!, b = l[i + 1]!, z = lerp(a.p[2], b.p[2], k), raus = -0.9 + v * lang(z);
  const p = neben(a, raus), q = neben(b, raus), falte = 0.16 * Math.sin(z * 0.9) * smooth(0.1, 0.8, v);
  return [lerp(p[0], q[0], k), lerp(p[1], q[1], k) + 0.06 + 0.3 * smooth(0, 0.12, v) + falte + auf, z];
};
/** Bündchen: eine feste Wulst um die letzte Reihe, `t` läuft einmal um sie herum. Aus ihr kommen die Fransen. */
const bund = (l: readonly Punkt[], u: number, t: number): V3 => { const w = t * Math.PI * 2, p = hang(l, u, 0.975 + (Math.cos(w) * 0.5) / 9); return [p[0], p[1] + Math.sin(w) * 0.42, p[2]]; };
const farbe = (r: number): number => BAHNEN[Math.min(REIHEN - 1, r)]!;

/** Der Bach geht als Wollsträhnen über die Kante, unten schäumt er in Bommeln. */
function wasserfall(g: Geo): void {
  for (let i = 0; i < 11; i++) {
    const z = BACH.z + (i - 5) * 0.52, w = Math.sin(i * 2.1) * 0.3, pts = Array.from({ length: 9 }, (_, k): V3 => { const x = -140 + k * 2.15 + w, q = z + Math.sin(k * 0.9 + i) * 0.16; return [x, Math.max(SEA.level + 0.05, heightAt(x, q)) + 0.18 + 0.12 * Math.sin(i * 1.7), q]; });
    yarn(g, pts, 0.31, [0xc4e4e6, 0x8cc3d2, 0xe9f4f4, 0x6fb0c6][i % 4]!, { n: 16, sides: 5, snow: 0.1 });
  }
  for (let i = 0; i < 9; i++) g.ball(0.55 + (i % 3) * 0.2, -121.8 + Math.sin(i * 2.4) * 1.1, SEA.level + 0.2, BACH.z + (i - 4) * 0.72, i % 2 ? 0xffffff : 0xdcedf0, { stuff: 'stoff', snow: 0 }, 9);
}
/** Socke, hängt am Bund. Alle für denselben Fuß. */
const socke = (a: number, b: number) => (g: Geo): void => {
  for (let i = 0; i < 4; i++) g.cyl(0.17, 0.17, 0.17, 0, -0.17 * (i + 1), 0, i % 2 ? b : a, { ...TROCKEN, stuff: 'stoff', sx: 0.7 }, 10);
  g.ball(0.18, 0, -0.76, 0.03, b, { ...TROCKEN, stuff: 'stoff', sx: 0.75 }, 10).ball(0.16, 0, -0.8, 0.27, a, { ...TROCKEN, stuff: 'stoff', sx: 0.75, sz: 1.5 }, 10);
};
const SOCKEN = [[0xb4585f, 0xf3e8d0], [0x2f6e72, 0xf0b93a], [0x6d8a4c, 0xf3e8d0], [0x8b79a6, 0x33414a], [0xd79a2b, 0x9a3048]] as const;
const schnur = (g: Geo): void => void g.beam([0, 0, 0], [0, -1, 0], 0.028, 0xf4efe2, TROCKEN);

/** Zeit eines Fangs in Sekunden */
const RUNDE = 32;
/** Wie weit die Schnur eingeholt ist, 0 im Wasser, 1 oben */
const geholt = (t: number): number => smooth(17, 21, t) * (1 - smooth(27, 30, t));

/** Die Decke hängt über die Böschung zum Harzmeer. Am Rand sitzt einer und angelt, was die Wäsche verliert. */
export const meer: Scene = {
  build: (site) => {
    const { g } = site;
    for (const l of züge(OST, 1.9, 14, offen)) {
      const n = l.length - 1, m = l[n >> 1]!.p;
      grid(g, steps(n), steps(REIHEN), (u, v) => hang(l, u, v / REIHEN), 0, { cell: (_, r) => farbe(r), snow: 0.06, stuff: 'stoff' });
      // Gerippt: Hell und dunkel wechseln, deshalb feiner geteilt als die Decke
      grid(g, steps(n * 3, 0, n), steps(6, 0, 1), (u, t) => bund(l, u, t), 0, { cell: (i) => (i % 2 ? CREME : 0xcfb189), flip: true, snow: 0.06, stuff: 'stoff' });
      // Fransen: aus der Ferne je ein Büschel, nah als Fäden
      for (let u = 0.5; u < n; u += 0.62) {
        const a = hang(l, u, 1.02), tief = (d: number, s: number): V3 => { const q = hang(l, u + s, 1 + d / 9); return [q[0], q[1] - 0.14, q[2]]; };
        yarn(g, [a, tief(0.8, 0.02), tief(1.7, 0.05 * Math.sin(u * 7))], 0.13, [CREME, WEIN, CREME, SALBEI][Math.floor(u * 1.7) % 4]!, { n: 2, sides: 3, snow: 0.1 });
      }
      site.near(m[0] + 4, m[2], (d) => maschen(d, Math.round(n * 1.5), REIHEN, (u, v) => hang(l, u * n, v, 0.01), (_, r) => farbe(r), 0.2, [3, 3], { snow: 0.1 }), { until: 85 });
    }
    wasserfall(g);

    const boden = heightAt, y = boden(SITZ.x, SITZ.z);
    place(site, tafel('Hier beißen nur linke Socken.'), [TAFEL.x, boden(TAFEL.x, TAFEL.z), TAFEL.z], TAFEL.ry);
    place(site, laterne, [LATERNE.x, boden(LATERNE.x, LATERNE.z), LATERNE.z], LATERNE.ry);
    // Garnrolle als Hocker
    g.cyl(0.5, 0.5, 0.1, SITZ.x, y - 0.02, SITZ.z, 0xc99656, {}, 14).cyl(0.36, 0.36, 0.36, SITZ.x, y + 0.08, SITZ.z, 0x2f6e72, { stuff: 'stoff', snow: 0 }, 14).cyl(0.5, 0.5, 0.1, SITZ.x, y + 0.44, SITZ.z, 0xc99656, {}, 14);
    // Die Angel steckt in der Decke und lehnt sich weit hinaus.
    const griff: V3 = [SITZ.x + 0.5, y + 0.55, SITZ.z + 0.35], ende: V3 = [SPITZE.x, y + SPITZE.hoch, SITZ.z + 0.35];
    g.beam(griff, ende, 0.11, 0x2f8f9a, { snow: 0.15 }).ball(0.3, ...griff, 0xf0b93a, { snow: 0.1 }, 10);
    // Leine mit dem Fang von gestern
    const mast = (z: number): number => boden(LEINE.x, z), oben = (t: number): V3 => { const z = lerp(LEINE.z0, LEINE.z1, t); return [LEINE.x, lerp(mast(LEINE.z0), mast(LEINE.z1), t) + LEINE.hoch - 0.15 - Math.sin(t * Math.PI) * 0.28, z]; };
    for (const z of [LEINE.z0, LEINE.z1]) g.beam([LEINE.x, mast(z) - 0.3, z], [LEINE.x, mast(z) + LEINE.hoch, z], 0.09, 0xc99656, { snow: 0.3 });
    yarn(g, [0, 0.25, 0.5, 0.75, 1].map(oben), 0.035, CREME, { n: 8, sides: 3, snow: 0 });
    SOCKEN.forEach(([a, b], i) => { const p = oben((i + 0.7) / 5.4); g.at(p[0], p[1], p[2], Math.PI / 2, () => socke(a, b)(g), 1.8); });

    const angler = figur('Sockenangler', 0.34, 0.04), leine = site.part(schnur), fang = SOCKEN.map(([a, b]) => site.part(socke(a, b)));
    angler.x = SITZ.x + 0.3, angler.y = aufSitz(y + 0.54, angler.size), angler.z = SITZ.z, angler.heading = Math.PI / 2, angler.pose = 'sitz';
    return {
      figures: [angler],
      update: (w, dt) => {
        const da = smooth(6.8, 7, w.hour) * (1 - smooth(21.5, 21.8, w.hour)), t = w.time % RUNDE, nr = Math.floor(w.time / RUNDE), hoch = da < 1 ? 0 : geholt(t), zuckt = da === 1 && t > 14 && t < 17 ? Math.sin(w.time * 11) * 0.12 : 0;
        const länge = lerp(ende[1] - SEA.level + 0.5, 3.4, hoch) + zuckt, beißt = da === 1 && t > 16.8 && t < 28.6;
        leine.position.set(...ende), leine.scale.set(1, länge, 1);
        fang.forEach((o, i) => {
          o.visible = beißt && i === nr % fang.length;
          o.position.set(ende[0], ende[1] - länge, ende[2]), o.scale.setScalar(1.9), o.rotation.set(0, w.time * 0.7, 0);
        });
        angler.alpha = da, angler.phase += dt * clamp(da);
      },
    };
  },
};
