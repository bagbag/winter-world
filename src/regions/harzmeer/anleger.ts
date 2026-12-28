import { HUE, area, hoop, lampAt, match, signAt, slat, still } from './kit.ts';
import { ANLEGER } from './masse.ts';

/* Anleger der Leuchtturminsel, gebaut wie der Eisstielsteg. Läuft vom Wasser entlang +z zum Strand, Oberkante der Bretter bei y = 0. */
const L = ANLEGER.length, HALF = ANLEGER.width / 2, STEP = 0.44, LATERNE = [HALF + 0.12, 1.5, 0.35] as const;
export const inselanleger = still({
  name: 'Inselanleger', area: area(-1.3, 1.3, -0.2, L, 1.9),
  base: (g) => {
    for (const s of [-1, 1]) g.box(0.12, 0.14, L, s * 0.65, -0.21, L / 2, HUE.woodDark, { snow: 0 });
    for (let i = 0; i < Math.floor(L / STEP); i++) slat(g, ANLEGER.width + ((i * 5) % 3) * 0.04, 0.38, 0.07, ((i * 7) % 5) * 0.012 - 0.024, -0.035, (i + 0.5) * STEP, i % 2 ? 0xc79a62 : 0xd2a870, { rx: Math.PI / 2, rz: ((i * 37) % 10) * 0.008 - 0.036, snow: 0.35 });
    for (const z of [0.35, 2.9, 5.5]) for (const s of [-1, 1]) match(g, [s * (HALF + 0.12), -2.4, z], [s * (HALF + 0.12), s > 0 && z < 1 ? 1.3 : 0.55, z], 0.095);
    g.ball(0.15, ...LATERNE, 0xffd08a, { glow: 3.4, snow: 0 }, 8);
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) hoop(g, 0.13, 0.03, s * (HALF + 0.12), 0.12 + i * 0.06, 0.35, HUE.rope, { seg: 8, snow: 0 });
    g.box(0.07, 1.25, 0.07, -HALF - 0.12, 0, 3.6, HUE.woodDark, { snow: 0.3 });
  },
  lamps: [lampAt(...LATERNE, 5, 0.5)],
  signs: [signAt('Heute kommt morgen.', -HALF - 0.12, 1.1, 3.68, 0, 1.1, 0.34, { bg: '#23415c', fg: '#ffe08a', px: 180 })],
});
