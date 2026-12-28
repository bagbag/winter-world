import type { Geo } from '../../view/geo.ts';
import { HUE, digits, dot, line, match, nothing, lampAt, patch, slat, still, turn, type Model, area } from './kit.ts';

/*
 * Zollstockbrücke. Gleis entlang x, Oberkante der Fahrbahn bei y = 0, Wasser bei −6, Grund bei −7,2.
 * Ein Glied ist 20 lang, eine Einheit ist ein Zentimeter. Glied i steht mit der Mitte bei x = 20·i, das Bein bei jedem Gelenk x = 20·i + 10.
 * Gerade und ungerade Glieder liegen wie beim echten Zollstock versetzt nebeneinander und laufen am Gelenk aneinander vorbei.
 */
export const LINK = 20;
const LAP = 0.85, H = 1.5, T = 0.26, CY = -0.47;
/** Lichte Breite der Fahrbahn 3; die Bahn ist 1,75 breit. */
const HALF_DECK = 1.5;
const sideZ = (i: number): number => HALF_DECK + (i % 2 ? 0.17 : 0.47);
const SLAT = LINK + 2 * LAP;

/**
 * Schwellen und Schienen von x0 bis x1: Spur ±0,55. Das Ringgleis liegt darüber, deshalb endet der Schienenkopf
 * 4 mm unter seinem (0,27) und die Schwellen sind schmaler als seine.
 */
function track(g: Geo, x0: number, x1: number): void {
  const n = Math.round((x1 - x0) / 0.62), step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) g.box(0.26, 0.12, 1.84, x0 + (i + 0.5) * step, 0.02, 0, 0x4d3a2a, { snow: 0.25 });
  for (const z of [-0.55, 0.55]) g.box(x1 - x0, 0.136, 0.1, (x0 + x1) / 2, 0.13, z, 0x8d8f96, { snow: 0 });
}

const base = (i: number) => (g: Geo): void => {
  const z = sideZ(i), front = z + T / 2;
  g.box(LINK - 0.04, 0.24, HALF_DECK * 2, 0, -0.24, 0, HUE.woodDark, { snow: 0.6 });
  track(g, -LINK / 2, LINK / 2);
  for (const s of [-1, 1] as const) {
    slat(g, SLAT, H, T, 0, CY, s * z, HUE.rule, { snow: 0.85 });
    // Zentimeterstriche und rote Zehner
    for (let k = 0; k <= 20; k++) {
      const x = k - 10;
      if (i % 2 && (k < 2 || k > 18)) continue;
      const five = k % 5 === 0;
      patch(g, five ? 0.09 : 0.06, five ? 0.52 : 0.34, x, CY + H / 2 - (five ? 0.29 : 0.2), s * (front + 0.03), HUE.ink, { ry: s > 0 ? 0 : Math.PI });
    }
    const n = (((i * 20 + 10) % 200) + 200) % 200;
    digits(g, n, 0, CY - 0.24, s * (front + 0.03), 0.66, HUE.band, s);
  }
};
const detail = (i: number) => (g: Geo): void => {
  const front = sideZ(i) + T / 2 + 0.02;
  for (const s of [-1, 1] as const) {
    for (let k = 1 + (i % 2); k < 20 - (i % 2); k++) {
      const n = (((i * 20 + k) % 200) + 200) % 200;
      if (k !== 10) digits(g, n, k - 10, CY - 0.3, s * front, 0.4, k % 10 ? HUE.ink : HUE.band, s);
    }
    for (let k = i % 2 ? 14 : 1; k < (i % 2 ? 187 : 200); k++) if (k % 10) patch(g, 0.022, k % 5 ? 0.13 : 0.22, k / 10 - 10, CY + H / 2 - (k % 5 ? 0.1 : 0.14), s * front, HUE.ink, { ry: s > 0 ? 0 : Math.PI });
    // Maserung als feine Striche unter den Zahlen
    for (let k = 0; k < 9; k++) patch(g, 1.4 + ((k * 7) % 4) * 0.3, 0.018, -8.6 + k * 2.1, CY - 0.6 + ((k * 5) % 3) * 0.035, s * (front - 0.004), 0xc99a24, { ry: s > 0 ? 0 : Math.PI });
  }
  // Fugen der Bohlen, Kopfnägel
  for (let x = -9.5; x < 10; x += 1) {
    g.box(0.05, 0.02, HALF_DECK * 2 - 0.02, x, -0.008, 0, 0x5f3f24, { snow: 0.2 });
    for (const s of [-1, 1]) g.cyl(0.05, 0.05, 0.02, x + 0.5, 0, s * 1.36, HUE.steel, { snow: 0 }, 6);
  }
  for (let x = -7.5; x <= 7.5; x += 5) g.beam([x, -0.42, -HALF_DECK - 0.1], [x, -0.42, HALF_DECK + 0.1], 0.13, HUE.band);
};
/** Glied i der Brücke; i bestimmt Versatz und Zahlen. */
export const bridgeLink = (i: number): Model => still({ name: `Zollstockglied ${i}`, area: area(-10.9, 10.9, -2.1, 2.1, 0.3), base: base(i), detail: detail(i) });

/* Gelenk und Bein: zwei gespreizte Glieder je Seite, Radiergummi als Fuß. Ursprung im Gelenk auf Fahrbahnhöhe. */
const FOOT = 3.3, TOP = -0.45, SOLE = -7.2;
const legLength = Math.hypot(FOOT, SOLE + 1 - TOP) + 1, legTilt = Math.atan2(SOLE + 1 - TOP, FOOT);
const legs = (use: (s: 1 | -1, k: 1 | -1, z: number) => void): void => {
  for (const s of [-1, 1] as const) for (const k of [-1, 1] as const) use(s, k, s * (HALF_DECK + 0.88 + (k > 0 ? 0 : 0.28)));
};
export const bridgePier = still({
  name: 'Brückenbein', area: area(-4.2, 4.2, -3.2, 3.3, 0.8),
  base: (g) => {
    legs((_s, k, z) => slat(g, legLength, 0.95, 0.24, (k * FOOT) / 2, (TOP + SOLE + 1) / 2, z, HUE.rule, { rz: k > 0 ? legTilt : -legTilt, snow: 0.7 }));
    for (const s of [-1, 1]) g.cyl(0.34, 0.34, 1.35, 0, TOP - 0.675, s * (HALF_DECK + 0.62), HUE.brass, { rx: Math.PI / 2, snow: 0.2 }, 16);
    for (const k of [-1, 1]) {
      g.box(1.7, 0.95, 6.4, k * FOOT, SOLE, 0, HUE.paper);
      g.box(1.7, 0.95, 6.4, k * FOOT, SOLE + 0.95, 0, 0xd8604c, { snow: 0.9 });
      match(g, [k * 1.75, -3.5, -3.1], [k * 1.75, -3.5, 3.1], 0.13);
    }
    // Glasperle als Positionslicht: Süden grün, Norden rot
    for (const s of [-1, 1]) g.ball(0.17, 0, 0.62, s * (HALF_DECK + 0.62), s > 0 ? 0x6fe0a4 : 0xff7a5c, { glow: 3.2, snow: 0 }, 8);
    for (const s of [-1, 1]) g.cyl(0.09, 0.13, 0.22, 0, 0.27, s * (HALF_DECK + 0.62), HUE.brass, { snow: 0 }, 8);
  },
  lamps: [lampAt(0, 0.62, 2.1, 5, 0.4)],
  detail: (g) => {
    for (const s of [-1, 1] as const) {
      for (const [r, z, c] of [[0.24, 0.012, 0xf0cf7a], [0.1, 0.02, 0x8c6a2a]] as const) dot(g, r, 0, TOP, s * (HALF_DECK + 0.62 + 0.675 + z), c, { ry: s > 0 ? 0 : Math.PI });
    }
    // Skala auf den Beinen
    legs((s, k, z) => {
      const a = k > 0 ? legTilt : Math.PI - legTilt, dx = Math.cos(a), dy = Math.sin(a), face = z + s * 0.14;
      if (k > 0) return;
      for (let i = 1; i <= 12; i++) {
        const l = 0.55 + i * 0.5, h = i % 2 ? 0.2 : 0.34;
        patch(g, h, 0.04, dx * l + dy * (0.45 - h / 2), TOP + dy * l - dx * (0.45 - h / 2), face, HUE.ink, { ry: s > 0 ? 0 : Math.PI, rz: (s > 0 ? 1 : -1) * (a + Math.PI / 2) });
      }
    });
    // Kanten der Radiergummis, Wasserpegel, Steigleine
    for (const k of [-1, 1]) for (const s of [-1, 1] as const) {
      patch(g, 1.1, 0.5, k * FOOT, SOLE + 1.42, s * 3.215, HUE.flour, { ry: s > 0 ? 0 : Math.PI });
      for (let i = 0; i < 4; i++) patch(g, i % 2 ? 0.3 : 0.5, 0.05, k * FOOT - s * 0.2, SOLE + 1.24 + i * 0.12, s * 3.23, HUE.band, { ry: s > 0 ? 0 : Math.PI });
    }
    for (const s of [-1, 1]) line(g, [[-1.75, -3.5, s * 2.7], [0, -4.1, s * 2.7], [1.75, -3.5, s * 2.7]], 0.045, HUE.band, { snow: 0 });
  },
});
/** Brückenkopf am Damm: ein Mantelknopf auf Hölzern. +x zeigt an Land, das Auflagerbrett deckt den Damm unter dem letzten Stück der Fahrbahn. */
export const bridgeEnd = still({
  name: 'Brückenkopf', area: area(-1.6, 1.2, -3.3, 3.3, 2.4),
  base: (g) => {
    g.box(1.7, 0.09, HALF_DECK * 2 + 0.06, -0.8, -0.05, 0, HUE.woodDark, { snow: 0.4 });
    // Das Ringgleis setzt erst ein Stück hinter dem Brückenende wieder ein.
    track(g, 0, 1.24);
    for (const s of [-1, 1]) {
      g.box(0.5, 1.3, 0.5, 0, 0, s * 2.7, HUE.woodDark);
      turn(g, [[0, -0.08], [0.5, -0.08], [0.55, 0], [0.5, 0.08], [0.36, 0.05], [0, 0.05]], 0, 1.85, s * 2.7, HUE.band, { rz: -Math.PI / 2, seg: 18 });
    }
  },
  detail: nothing,
});
