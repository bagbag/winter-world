import { HUE, area, digits, line, match, moving, nothing, sheet, turn, type Shape, type V3 } from './kit.ts';

/* Arbeitsboote: Sardinendosen, 3,4 lang. Bug nach +z, Wasserlinie bei y = 0. */
const LANG = 1.7, HALB = 0.92, RAND = 0.58;
/** Boden, auf dem man steht */
export const DOSENBODEN = 0.12;
/** Rundum u, vom Boden zum Rand v: ein Rechteck mit runden Ecken */
const dose = (u: number, v: number, innen = 0): V3 => {
  const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (0.93 + 0.07 * v) * (1 - innen);
  return [Math.sign(c) * Math.abs(c) ** 0.5 * HALB * k, innen ? DOSENBODEN + (RAND - DOSENBODEN) * v : -0.4 + (RAND + 0.4) * v, Math.sign(s) * Math.abs(s) ** 0.42 * LANG * k];
};
const rumpf = (farbe: number, nummer: number, extra: Shape): Shape => ({
  base: (g) => {
    sheet(g, 'dose', 40, 3, (u, v) => dose(1 - u, v), farbe, { both: true, snow: 0 });
    sheet(g, 'doseninnen', 40, 2, (u, v) => dose(u, v, 0.05), HUE.steel, { both: true, snow: 0 });
    sheet(g, 'dosenrand', 40, 1, (u, v) => { const [x, , z] = dose(u, 1, v ? 0.07 : -0.02); return [x, RAND + 0.03, z]; }, HUE.steel, { both: true, snow: 0.2 });
    sheet(g, 'dosenboden', 40, 1, (u, v) => { const [x, , z] = dose(u, 0, 0.05); return [x * v, DOSENBODEN, z * v]; }, HUE.steel, { both: true, snow: 0 });
    // Der Deckel ist am Heck aufgerollt
    g.cyl(0.19, 0.19, HALB * 1.6, 0, RAND + 0.17 - HALB * 0.8, -LANG + 0.12, farbe, { rz: Math.PI / 2, snow: 0.3 }, 14);
    g.box(1.6, 0.09, 0.34, 0, 0.42, -0.35, HUE.wood, { snow: 0 });
    extra.base(g);
  },
  detail: (g) => {
    g.cyl(0.05, 0.05, HALB * 1.66, 0, RAND + 0.17 - HALB * 0.83, -LANG + 0.12, HUE.iron, { rz: Math.PI / 2, snow: 0 }, 7);
    for (const s of [-1, 1] as const) g.at(s * (HALB + 0.015), 0.27, 0.75, (s * Math.PI) / 2, () => digits(g, nummer, 0, 0, 0.02, 0.4, HUE.flour));
    extra.detail(g);
  },
});
/** Nummer 3, Fischerin: Rute, Eimer, der Fang des Tages */
const angeln: Shape = {
  base: (g) => {
    line(g, [[-0.62, 0.45, 0.2], [-1.4, 1.35, 0.55], [-2.3, 1.95, 0.9], [-2.75, 2.0, 1.05]], 0.035, HUE.wood, { snow: 0 });
    line(g, [[-2.75, 2.0, 1.05], [-2.78, 0.9, 1.06], [-2.78, -0.1, 1.06]], 0.012, HUE.flour, { snow: 0 });
    g.ball(0.11, -2.78, 0.02, 1.06, HUE.band, { snow: 0 }, 10);
    turn(g, [[0.2, 0.12], [0.26, 0.55], [0.23, 0.55], [0.18, 0.2], [0, 0.2]], 0.42, 0, 0.75, HUE.glass, { seg: 14, snow: 0 });
  },
  // Im Eimer: ein Knopf, ein Fingerhut und ein sehr kleiner Stiefel
  detail: (g) => {
    g.cyl(0.13, 0.13, 0.035, 0.38, 0.44, 0.7, HUE.band, { rx: 0.9, snow: 0 }, 12);
    turn(g, [[0.08, 0], [0.065, 0.14], [0, 0.16]], 0.5, 0.42, 0.82, HUE.steel, { seg: 9, snow: 0 });
    g.torus(0.27, 0.016, 0.42, 0.6, 0.75, HUE.iron, { rx: 0.5, snow: 0 });
  },
};
/** Nummer 4, Eisschieber: vorn ein Lineal quer als Schild */
const schieben: Shape = {
  base: (g) => {
    g.box(2.5, 0.62, 0.09, 0, -0.14, LANG + 0.38, HUE.rule, { rx: -0.2, snow: 0.2 });
    for (const s of [-1, 1]) g.beam([s * 0.55, 0.4, LANG - 0.15], [s * 0.7, 0.2, LANG + 0.38], 0.06, HUE.iron, { snow: 0 });
    match(g, [0.6, DOSENBODEN - 0.01, 0.75], [0.6, 1.9, 0.75], 0.055);
  },
  detail: (g) => {
    for (let i = 0; i < 12; i++) g.box(0.022, i % 5 ? 0.14 : 0.26, 0.012, -1.15 + i * 0.21, 0.3 - (i % 5 ? 0.14 : 0.26) + 0.12, LANG + 0.44, HUE.ink, { rx: -0.2, snow: 0 });
    sheet(g, 'eiswimpel', 4, 1, (u, v) => [0.6 + Math.sin(u * 5) * 0.05, 1.8 - v * 0.3 * (1 - u) - u * 0.12, 0.7 - u * 0.75], HUE.rule, { both: true, snow: 0 });
  },
};
/** Ganz bewegt: Auch der Rumpf ist ein Teil. */
const boot = (name: string, farbe: number, nummer: number, extra: Shape) => {
  const r = rumpf(farbe, nummer, extra);
  return moving<null>({ name, area: area(-1, 1, -2, 2, 2), base: nothing, detail: nothing, parts: [{ name: 'rumpf', at: [0, 0, 0], ...r }], pose: () => ({}) });
};
export const anglerboot = boot('Anglerboot', HUE.glass, 3, angeln);
export const eisboot = boot('Eisschieber', HUE.band, 4, schieben);
