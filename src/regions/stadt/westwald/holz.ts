import { WARE } from '../../model.ts';
import { DRY, F, modell, scheibe } from './kit.ts';

const LANG = 2.6, R = 0.245;
/** Lagen des Stoßes, von unten nach oben */
const STAEMME = [5, 4, 3, 2].flatMap((n, j) => Array.from({ length: n }, (_, i) => {
  const k = i * 7 + j * 13;
  return { x: (i - (n - 1) / 2) * R * 2.04, y: R + j * R * 1.76, r: R * (0.9 + (k % 5) * 0.022), vor: ((k % 7) - 3) * 0.028 };
}));
/** Einer davon ist kein Baum: Lage in der Liste oben */
const BLEISTIFT = 6;

/** Holzstoß, Stirnseiten zur Straße. In der zweiten Lage liegt ein roter Bleistift. */
export const stoss = modell('Holzstoß', { x0: -1.45, x1: 1.45, z0: -1.42, z1: 1.42, top: 1.75 }, (g) => {
  STAEMME.forEach((s, i) => {
    const stift = i === BLEISTIFT;
    g.cyl(s.r, s.r, LANG, s.x, s.y - LANG / 2, s.vor, stift ? F.rot : i % 3 ? F.rinde : F.rindeHell, { rx: Math.PI / 2, snow: 0.7, stuff: stift ? 'lack' : 'holz' }, stift ? 6 : 9);
    for (const e of [0, Math.PI]) scheibe(g, s.r * 0.93, s.x, s.y, s.vor + (e ? -1 : 1) * (LANG / 2 + 0.004), F.schnitt, { ry: e }, stift);
  });
  for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) g.beam([x * 1.36, -0.15, z], [x * 1.42, 0.95, z], 0.05, F.rindeHell, { stuff: 'holz' });
  // Schneehaube auf den obersten Stämmen
  for (const s of STAEMME.slice(-2)) g.ball(0.2, s.x, s.y + 0.16, 0, F.schnee, { sz: 6, sy: 0.7, stuff: 'schnee' }, 10);
}, (g) => {
  STAEMME.forEach((s, i) => {
    const z = s.vor + LANG / 2;
    if (i === BLEISTIFT) {
      // Mine und Prägung
      scheibe(g, 0.075, s.x, s.y, z + 0.009, 0x2b2b2e);
      return;
    }
    // Jahresringe als Scheiben übereinander, jede eine Stufe weiter vorn
    for (const [j, [k, c]] of ([[0.74, F.ring], [0.66, F.schnitt], [0.46, F.ring], [0.38, F.schnitt], [0.14, F.ring]] as const).entries()) scheibe(g, s.r * k, s.x + 0.01 * (1 - k), s.y, z + 0.008 + j * 0.0037, c);
    // Trockenriss
    const a = i * 2.4;
    g.box(s.r * 0.75, 0.012, 0.004, s.x + Math.cos(a) * s.r * 0.4, s.y + Math.sin(a) * s.r * 0.4 - 0.006, z + 0.027, F.brettDunkel, { ...DRY, rz: a });
  });
});

/** Hackklotz mit Axt und Spänen */
export const klotz = modell('Hackklotz', { x0: -0.7, x1: 0.7, z0: -0.6, z1: 0.7, top: 1.15 }, (g) => {
  g.cyl(0.3, 0.35, 0.6, 0, -0.1, 0, F.rinde, { stuff: 'holz' }, 11);
  g.cyl(0.285, 0.285, 0.01, 0, 0.5, 0, F.schnitt, { snow: 0.3 }, 11);
}, (g) => {
  g.beam([0.05, 0.6, 0], [0.55, 1.05, 0.12], 0.026, F.schnitt, { snow: 0.2 });
  g.box(0.3, 0.05, 0.12, 0.02, 0.52, 0, F.eisen, { ...DRY, stuff: 'metall', rz: 0.9 });
  g.box(0.12, 0.055, 0.13, 0.08, 0.6, 0.01, F.rot, { ...DRY, rz: 0.9 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.42 + (i % 4) * 0.08;
    g.box(0.14, 0.02, 0.05, Math.cos(a) * r, 0.005, Math.sin(a) * r, i % 2 ? F.schnitt : WARE.holz, { ...DRY, ry: a * 1.7, rz: 0.15 });
  }
});
