import { HUE, area, lampAt, line, match, sag, slat, still, type V3 } from './kit.ts';
import { FOOTBRIDGE } from './masse.ts';

/* Steg aus Eisstielen auf Streichhölzern. Läuft entlang +z ab z = 0, Oberkante der Bretter bei y = 0, Grund bei −2,3. */
const L = FOOTBRIDGE.length, HALF = FOOTBRIDGE.width / 2, STEP = 0.44, FIELD = L / 6;
const posts = Array.from({ length: 7 }, (_, i) => Math.min(L - 0.4, Math.max(0.4, i * FIELD)));
/** An jedem dritten Pfosten hängt eine Glasperle, abwechselnd links und rechts. */
const PEARLS: readonly V3[] = [1, 3, 5].map((i) => [(i % 4 === 1 ? 1 : -1) * (HALF + 0.12), 1.28, posts[i]!]);
export const footbridge = still({
  name: 'Eisstielsteg', area: area(-1.1, 1.1, 0, L, 1.3),
  base: (g) => {
    for (const s of [-1, 1]) g.box(0.12, 0.14, L, s * 0.55, -0.21, L / 2, HUE.woodDark, { snow: 0 });
    for (let i = 0; i < Math.floor(L / STEP); i++) slat(g, HALF * 2 + ((i * 5) % 3) * 0.04, 0.38, 0.07, ((i * 7) % 5) * 0.012 - 0.024, -0.035, (i + 0.5) * STEP, i % 2 ? 0xc79a62 : 0xd2a870, { rx: Math.PI / 2, rz: ((i * 37) % 10) * 0.008 - 0.036, snow: 0.35 });
    for (const z of posts) for (const s of [-1, 1]) match(g, [s * (HALF + 0.12), -2.6, z], [s * (HALF + 0.12), 1.02, z], 0.085);
    for (const z of posts) g.beam([-HALF - 0.12, -0.3, z], [HALF + 0.12, -0.3, z], 0.075, HUE.wood, { snow: 0 });
    for (const [x, y, z] of PEARLS) g.ball(0.13, x, y, z, 0xffd08a, { glow: 3.4, snow: 0 }, 8);
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (let i = 1; i < posts.length; i++) line(g, sag([s * (HALF + 0.12), 0.8, posts[i - 1]!], [s * (HALF + 0.12), 0.8, posts[i]!], 0.16, 7), 0.03, HUE.rope, { snow: 0.3 });
    for (const [x, , z] of PEARLS) g.cyl(0.05, 0.05, 0.1, x, 1.1, z, HUE.brass, { snow: 0 }, 6);
  },
  lamps: PEARLS.map(([x, y, z]) => lampAt(x, y, z, 5, 0.5)),
});
