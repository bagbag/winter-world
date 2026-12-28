import type { Geo } from '../../../view/geo.ts';
import { makeRng } from '../../../core/math.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { buch, polster, zweig } from '../../einrichtung.ts';
import { crate, pencil, sack } from '../clutter.ts';
import { HUE, digits, dot, hoop, line, match, patch, seat, sheet, signAt, turn, type SignSpot, type V3 } from '../kit.ts';
import { hungRope, mug, oilLamp, oilskin, matchboxBed, pendant, planks, pot, spool, stroke, thimbleStove, wall, type Hole } from '../raum.ts';

/*
 * Innenräume im Kaischuppen, lokal zum Schuppen (SHED): vorn das Lager, dahinter die Kojen der Kranleute, rechts angebaut die Schreibstube des Hafenmeisters.
 */

/* --------------------------------------------------------- Schreibstube */
/** Mitte der Stube, Boden, Decke, lichte halbe Maße */
export const OFFICE = { x: 5.4, z: -0.7, floor: 0.12, top: 2.3, w: 1.04, d: 1.4 } as const;
/** Öffnungen, von der Mitte der Stube aus: Scheibe in der Tür, Fenster nach vorn; an der Schmalseite das breite zum Hafen */
export const OFFICE_FRONT: readonly Hole[] = [[-0.72, -0.18, 1.08, 1.68], [0.12, 1.02, 0.98, 1.95]];
export const OFFICE_SIDE: Hole = [-0.88, 0.88, 0.95, 1.92];
const { floor: F, top: TOP, w: OW, d: OD } = OFFICE;
const OFFICE_LAMP: V3 = [-0.12, 1.86, 0.1], OFFICE_FLAME: V3 = [0.84, 0.77, -0.36], STOVE = [0.68, -0.98] as const;

/* ---------------------------------------------------------------- Lager */
const LX = 4.1, LZ = 2.3, LF = 0.18, LT = 2.75;
/** Tor und Fenster nach vorn */
export const STORE_FRONT: readonly Hole[] = [[-3.36, -2.52, 1.25, 2.15], [-1.4, 1.4, LF, 2.3]];
const GATE_LAMP: V3 = [0, 2.2, 0.8], CARD_LAMP: V3 = [0.05, 1.9, -0.95], CARD_FLAME: V3 = [0.2, 0.86, -1.14];

/** Wer daheim und wach ist, sitzt hier, lokal zum Schuppen, Blickrichtung zuletzt: Poller am Pult, die Stauer beim Kartenspiel */
export const SEATS: readonly (readonly [name: string, at: V3, heading: number])[] = [
  ['Hafenmeister Poller', [OFFICE.x + 0.26, F + 0.04, OFFICE.z + 0.1], Math.PI / 2],
  ['Stauer Hinnerk', [CARD_LAMP[0] - 0.72, LF + 0.04, CARD_LAMP[2] + 0.1], Math.PI / 2],
  ['Stauer Jannes', [CARD_LAMP[0] + 0.72, LF + 0.04, CARD_LAMP[2] + 0.05], -Math.PI / 2],
];
/** Lager und Stube liegen Wand an Wand und melden sich deshalb zusammen an. `office`, `berths`: Ist dort jemand wach? `gate`: Wie weit steht das Tor offen? */
export const roomPlans = (office: Level, berths: Level, gate: Level): InteriorPlan[] => [
  {
    box: { x0: -LX, x1: LX, y0: LF, y1: LT, z0: -LZ, z1: LZ },
    lights: [
      { kind: 'fenster', at: [0, 1.24, LZ], size: [2.8, 2.1], ry: Math.PI, on: gate }, { kind: 'fenster', at: [-2.94, 1.7, LZ], size: [0.84, 0.9], ry: Math.PI },
      { kind: 'lampe', at: GATE_LAMP, power: 0.75, on: gate }, { kind: 'lampe', at: CARD_LAMP, power: 1, on: berths }, { kind: 'kerze', at: CARD_FLAME, power: 0.4 },
    ],
  },
  {
    box: { x0: OFFICE.x - OW, x1: OFFICE.x + OW, y0: F, y1: TOP, z0: OFFICE.z - OD, z1: OFFICE.z + OD },
    lights: [
      { kind: 'fenster', at: [OFFICE.x + 0.57, 1.46, OFFICE.z + OD], size: [0.9, 0.97], ry: Math.PI }, { kind: 'fenster', at: [OFFICE.x - 0.45, 1.38, OFFICE.z + OD], size: [0.54, 0.6], ry: Math.PI },
      { kind: 'fenster', at: [OFFICE.x + OW, 1.44, OFFICE.z], size: [1.76, 0.97], ry: -Math.PI / 2 },
      { kind: 'lampe', at: inOffice(OFFICE_LAMP), power: 0.8, on: office }, { kind: 'kerze', at: inOffice(OFFICE_FLAME), power: 0.3 },
      { kind: 'ofen', at: inOffice([STOVE[0], F + 0.28, STOVE[1] + 0.34]), power: 0.4 },
    ],
  },
];
function inOffice([x, y, z]: V3): V3 { return [OFFICE.x + x, y, OFFICE.z + z]; }

/** Haut und Möbel der Stube */
export const officeShell = (g: Geo): void => g.at(OFFICE.x, 0, OFFICE.z, 0, () => {
  const low = 0.88, panel = { stuff: 'latten' } as const, plaster = { stuff: 'putz' } as const, BLUE = 0x3f6f86, WALL = 0xeedcb4;
  const side = (x: number, ry: number, holes: readonly Hole[]) => g.at(x, 0, 0, ry, () => { wall(g, -OD, OD, F, low, -0.02, 0.04, [], BLUE, panel); wall(g, -OD, OD, low, TOP, -0.02, 0.04, holes, WALL, plaster); g.box(OD * 2, 0.035, 0.03, 0, low - 0.02, 0.012, HUE.woodDark, { stuff: 'holz' }); });
  side(-OW, Math.PI / 2, []);
  side(OW, -Math.PI / 2, [OFFICE_SIDE]);
  g.at(0, 0, -OD, 0, () => { wall(g, -OW, OW, F, low, -0.02, 0.04, [], BLUE, panel); wall(g, -OW, OW, low, TOP, -0.02, 0.04, [], WALL, plaster); g.box(OW * 2, 0.035, 0.03, 0, low - 0.02, 0.012, HUE.woodDark, { stuff: 'holz' }); });
  wall(g, -OW, OW, F, low, OD + 0.02, 0.04, [], BLUE, panel);
  wall(g, -OW, OW, low, TOP, OD + 0.02, 0.04, OFFICE_FRONT, WALL, plaster);
  g.box(OW * 2, 0.03, OD * 2, 0, TOP, 0, 0xcfae7c, { stuff: 'bretter' });
  planks(g, -OW, OW, -OD, OD, F + 0.004, 71, (x, z) => (x < 0.15 && z > 0) || Math.hypot(x - 0.2, z) < 0.3);
  thimbleStove(g, STOVE[0], F, STOVE[1], TOP);
  // Koje: eine Schublade. Decke auf den Millimeter eingeschlagen
  matchboxBed(g, 1.26, 0.54, -0.4, F, -1.12, 0.3, HUE.band);
  polster(g, 1.16, 0.12, 0.46, -0.4, F + 0.22, -1.12, HUE.flour);
  polster(g, 0.8, 0.1, 0.5, -0.2, F + 0.27, -1.12, HUE.paper);
  for (const x of [-0.42, -0.2, 0.02]) g.box(0.05, 0.006, 0.4, x, F + 0.37, -1.12, HUE.flour, { stuff: 'stoff' });
  polster(g, 0.22, 0.09, 0.36, -0.86, F + 0.31, -1.12, HUE.cream);
  // Pult: ein Stück Lineal auf drei Buntstiften
  g.box(0.5, 0.04, 1.16, 0.77, F + 0.52, 0.1, HUE.rule, { stuff: 'holz' });
  for (let i = 0; i < 23; i++) patch(g, i % 5 ? 0.05 : 0.1, 0.008, 0.52 + (i % 5 ? 0.03 : 0.055), F + 0.562, -0.44 + i * 0.049, HUE.ink, { rx: -Math.PI / 2 });
  for (const [x, z, c] of [[0.58, -0.4, HUE.band], [0.58, 0.6, HUE.glass], [0.97, 0.1, HUE.paper]] as const) pencil(g, x, F, z, 0.52, c, false, 0.035);
  spool(g, 0.24, F, 0.1, 0.34, HUE.band);
  // Tafel und Bord
  g.box(0.04, 0.66, 1.02, -OW + 0.02, 1.08, -0.05, HUE.woodDark, { stuff: 'holz' });
  for (const y of [1.18, 1.56]) { g.box(0.92, 0.025, 0.17, -0.5, y, -OD + 0.085, HUE.woodDark, { stuff: 'holz' }); for (const s of [-1, 1]) g.box(0.03, 0.1, 0.12, -0.5 + s * 0.4, y - 0.1, -OD + 0.06, HUE.woodDark, { stuff: 'holz' }); }
});
/** Was Poller den Tag über braucht. Fährfrau Swantje hat hier ihren eigenen Becher. */
export const officeLoose = (g: Geo): void => g.at(OFFICE.x, 0, OFFICE.z, 0, () => {
  const r = makeRng(60), desk = F + 0.56;
  pendant(g, OFFICE_LAMP, TOP, HUE.glass);
  // Hafenbuch: Null, Null, Null, zweimal unterstrichen
  g.at(0.74, desk, 0.12, -Math.PI / 2, () => {
    g.box(0.44, 0.012, 0.29, 0, 0, 0, HUE.paper, { stuff: 'stoff' });
    for (const s of [-1, 1]) {
      g.box(0.205, 0.022, 0.265, s * 0.104, 0.012, 0, 0xe2d6bc);
      patch(g, 0.2, 0.26, s * 0.103, 0.036, 0, 0xfaf3e2, { rx: -Math.PI / 2 });
      for (let i = 0; i < 3; i++) {
        if (s < 0 || i < 2) digits(g, 0, s * 0.103 + 0.05, 0.0375, -0.08 + i * 0.075, 0.05, 0x23415c, 'liegend');
        patch(g, 0.09, 0.006, s * 0.103 - 0.04, 0.0375, -0.075 + i * 0.075, 0x8a7a68, { rx: -Math.PI / 2 });
      }
      for (const z of [0.1, 0.112]) if (s < 0) patch(g, 0.16, 0.004, s * 0.103, 0.0375, z, HUE.band, { rx: -Math.PI / 2 });
    }
    g.cyl(0.006, 0.004, 0.17, 0.13, -0.045, 0.06, HUE.band, { rz: 1.5, ry: 0.5 }, 5);
  });
  // Stempel „Ankunft“ samt Kissen, unbenutzt; Fernrohr am Fenster
  g.box(0.1, 0.02, 0.14, 0.92, desk, 0.42, HUE.ink);
  turn(g, [[0.035, 0], [0.035, 0.03], [0.012, 0.045], [0.022, 0.1], [0, 0.115]], 0.92, desk + 0.02, 0.42, HUE.wood, { seg: 7, soft: true });
  g.beam([0.82, desk + 0.03, 0.62], [0.95, desk + 0.04, 0.5], 0.026, HUE.brass, { stuff: 'metall' });
  g.beam([0.72, desk + 0.03, 0.71], [0.82, desk + 0.03, 0.62], 0.034, HUE.band);
  oilLamp(g, OFFICE_FLAME[0], desk, OFFICE_FLAME[2], HUE.band, 0.95);
  mug(g, 0.62, desk, -0.22, HUE.flour, 2.4);
  // Ihrer steht auf einem Untersetzer aus Tau, ein Kringel davon ist seiner
  hoop(g, 0.045, 0.012, 0.9, desk + 0.008, -0.12, HUE.rope, { seg: 9 });
  mug(g, 0.9, desk + 0.02, -0.12, 0x2f7fa6, 0.6, 0x3b2418);
  // Hafenbücher seit immer, alle gleich dick, alle gleich leer. Eines steht schief, das von diesem Jahr.
  for (let i = 0; i < 9; i++) {
    const x = -0.9 + i * 0.066, o = i === 8 ? { rz: 0.16 } : {};
    g.box(0.058, 0.27, 0.14, x + (i === 8 ? 0.02 : 0), 1.205, -OD + 0.09, i === 8 ? HUE.band : 0x2c5676, { ...o, stuff: 'stoff' });
    patch(g, 0.034, 0.07, x + (i === 8 ? 0.02 : 0), 1.38, -OD + 0.1615, HUE.cream, o);
  }
  // Buddelschiff: Das einzige Schiff, das je hier geblieben ist
  g.at(-0.66, 1.585, -OD + 0.1, 0, () => {
    for (const s of [-1, 1]) g.box(0.02, 0.045, 0.1, s * 0.1, 0, 0, HUE.woodDark);
    turn(g, [[0, -0.17], [0.07, -0.165], [0.075, -0.15], [0.075, 0.08], [0.028, 0.13], [0.028, 0.2]], 0, 0.1, 0, 0x9fd0c8, { rz: -Math.PI / 2, seg: 10, soft: true, stuff: 'metall' });
    g.cyl(0.03, 0.026, 0.05, 0.2, 0.075, 0, HUE.cork, { rz: -Math.PI / 2 }, 7);
    patch(g, 0.16, 0.03, -0.02, 0.09, 0.077, 0x6b4028);
    stroke(g, [[-0.02, 0.1], [-0.02, 0.165]], 0.008, 0.0775, 0x6b4028);
    for (const s of [-1, 1]) patch(g, 0.05, 0.045, -0.02 + s * 0.032, 0.135, 0.0772, HUE.flour);
  });
  buch(g, -0.3, 1.587, -OD + 0.1, HUE.glass, 0.3);
  buch(g, -0.29, 1.627, -OD + 0.1, HUE.rule, -0.1);
  // Glas mit Tannenzweig und einer Kugel, dahinter die Postkarte
  turn(g, [[0.035, 0], [0.04, 0.09], [0.03, 0.1]], -0.12, 1.585, -OD + 0.09, HUE.salt, { seg: 7, soft: true });
  for (let i = 0; i < 6; i++) zweig(g, [-0.12, 1.66, -OD + 0.1], [r.range(-0.7, 0.7), 1, r.range(-0.1, 0.6)], 0.19, r);
  g.ball(0.024, -0.05, 1.74, -OD + 0.17, HUE.band, {}, 7);
  // Bild der Pinzette: der große Kollege, im Urlaub
  g.at(0.24, 1.2, -OD, 0, () => {
    g.box(0.36, 0.44, 0.025, 0, 0, 0.012, HUE.wood, { stuff: 'holz' });
    patch(g, 0.3, 0.38, 0, 0.22, 0.026, 0x9fcbe0);
    patch(g, 0.3, 0.1, 0, 0.08, 0.027, HUE.sand);
    dot(g, 0.04, 0.09, 0.33, 0.0275, HUE.rule);
    for (const s of [-1, 1]) stroke(g, [[-0.03, 0.36], [-0.03 + s * 0.045, 0.24], [-0.03 + s * 0.012, 0.09]], 0.018, 0.028, 0x5f6d76);
  });
  // Tafel: Kreide und Schwamm; Taschenuhr mit einem Zeiger
  g.box(0.06, 0.02, 0.5, -OW + 0.06, 1.075, -0.05, HUE.wood, { stuff: 'holz' });
  g.box(0.045, 0.035, 0.09, -OW + 0.06, 1.095, 0.1, HUE.rule, { stuff: 'stoff' });
  g.box(0.012, 0.012, 0.06, -OW + 0.065, 1.095, -0.15, HUE.flour);
  g.at(-OW, 1.6, 0.62, Math.PI / 2, () => { line(g, [[0, 0.1, 0.02], [0, 0, 0.02]], 0.004, HUE.brass); dot(g, 0.06, 0, -0.05, 0.02, HUE.brass, { stuff: 'metall' }); dot(g, 0.048, 0, -0.05, 0.022, HUE.flour); patch(g, 0.008, 0.045, 0, -0.03, 0.024, HUE.ink); });
  // Ölzeug und der Besen gegen unangemeldeten Schnee
  g.at(-OW, 0, 0.98, Math.PI / 2, () => {
    oilskin(g, 0, 1.45, 0, HUE.rule);
    turn(g, [[0.1, 0], [0.11, 0.05], [0.06, 0.1], [0, 0.11]], 0, 1.52, 0.1, 0x2c5676, { seg: 9, soft: true, stuff: 'stoff' });
    g.box(0.12, 0.012, 0.08, 0, 1.525, 0.2, HUE.ink, { rx: 0.2 });
  });
  g.beam([-0.93, F + 0.12, 1.3], [-0.99, F + 1.15, 1.34], 0.014, HUE.wood);
  g.box(0.22, 0.13, 0.06, -0.92, F, 1.29, 0xc9a04a, { rz: 0.04, stuff: 'stoff' });
  // Teppich aus Tau, nasse Tritte von der Tür zum Pult, Kessel auf dem Ofen
  for (let i = 0; i < 3; i++) hoop(g, 0.1 + i * 0.085, 0.04, -0.28, F + 0.012, -0.32, i % 2 ? 0xb58f5c : HUE.rope, { seg: 14, sy: 0.4, stuff: 'stoff' });
  for (let i = 0; i < 6; i++) patch(g, 0.07, 0.15, -0.48 + i * 0.11 + (i % 2 ? 0.05 : -0.05), F + 0.007, 1.12 - i * 0.17, 0x5e3d28, { rx: -Math.PI / 2, rz: -0.4 });
  pot(g, STOVE[0], F + 0.59, STOVE[1] + 0.06, HUE.brass);
  // Holz: rote Köpfe nach vorn
  for (let i = 0; i < 6; i++) match(g, [0.2 + (i % 3) * 0.07 + (i > 2 ? 0.035 : 0), F + 0.035 + (i > 2 ? 0.06 : 0), -0.74], [0.2 + (i % 3) * 0.07 + (i > 2 ? 0.035 : 0), F + 0.035 + (i > 2 ? 0.06 : 0), -0.48], 0.026);
});

/* ---------------------------------------------------- Lager und Kojen */
const BUNK = { x: -1.72, z: -1.92 } as const;
export const storeShell = (g: Geo): void => {
  const skin = { stuff: 'bretter' } as const, W = 0xc39c68, S = 0xb48c5a;
  planks(g, -LX, LX, -LZ, LZ, LF + 0.004, 72, (x, z) => Math.abs(x) < 0.7 && z > -0.6);
  g.box(LX * 2, LT - LF, 0.03, 0, LF, -LZ - 0.015, W, skin);
  for (const s of [-1, 1]) g.box(0.03, LT - LF, LZ * 2, s * (LX + 0.015), LF, 0, S, skin);
  wall(g, -LX, LX, LF, LT, LZ + 0.015, 0.03, STORE_FRONT, W, skin);
  g.box(LX * 2, 0.03, LZ * 2, 0, LT, 0, 0xa98455, skin);
  // Balken unter der Decke
  for (const z of [-1.35, 0.35, 1.6]) g.box(LX * 2, 0.12, 0.12, 0, LT - 0.12, z, HUE.woodDark, { stuff: 'holz' });
  // Zwei Schachtelschubladen übereinander: unten schläft links, oben rechts
  for (const [y, c] of [[0.34, HUE.glass], [1.2, 0x8a5a9a]] as const) {
    matchboxBed(g, 1.5, 0.66, BUNK.x, y, BUNK.z, 0.24, c);
    polster(g, 1.4, 0.1, 0.56, BUNK.x, y + 0.14, BUNK.z, HUE.flour);
    polster(g, 0.24, 0.1, 0.42, BUNK.x - 0.54, y + 0.23, BUNK.z, HUE.cream, { ry: 0.08 });
    polster(g, y < 1 ? 0.95 : 0.7, 0.11, 0.64, BUNK.x + (y < 1 ? 0.2 : 0.34), y + 0.2, BUNK.z + 0.02, c, { ry: y < 1 ? 0.03 : -0.06 });
  }
  for (const x of [-0.78, 0.78]) for (const z of [-0.36, 0.36]) match(g, [BUNK.x + x, LF, BUNK.z + z], [BUNK.x + x, 1.78, BUNK.z + z], 0.045);
  for (const y of [0.72, 0.96, 1.2]) g.beam([BUNK.x + 0.78, y, BUNK.z - 0.3], [BUNK.x + 0.78, y, BUNK.z + 0.3], 0.02, HUE.wood);
  // Tisch: Korken mit Knopf darauf
  turn(g, [[0.26, 0], [0.3, 0.26], [0.26, 0.5]], CARD_LAMP[0], LF, CARD_LAMP[2], HUE.cork, { seg: 12, soft: true, stuff: 'stein' });
  turn(g, [[0.4, 0.5], [0.46, 0.53], [0.46, 0.56], [0.42, 0.58], [0.38, 0.56], [0, 0.56]], CARD_LAMP[0], LF, CARD_LAMP[2], HUE.paper, { seg: 18 });
  spool(g, CARD_LAMP[0] - 0.72, LF, CARD_LAMP[2] + 0.1, 0.34, HUE.glass);
  spool(g, CARD_LAMP[0] + 0.72, LF, CARD_LAMP[2] + 0.05, 0.34, 0x8a5a9a);
  // Kranich schläft oben, wie sie arbeitet: Hängematte zwischen Buntstift und Balken
  pencil(g, 1.02, LF, -1.9, 2.35, HUE.band, true, 0.07);
  pencil(g, 2.86, LF, -1.9, 2.35, HUE.band, true, 0.07);
  sheet(g, 'hängematte', 12, 4, (u, v) => { const k = Math.sin(u * Math.PI), q = v - 0.5; return [1.12 + u * 1.64, 1.92 - 0.42 * k + Math.abs(q) ** 2 * 1.3 * k, -1.9 + q * 0.62 * (0.12 + 0.88 * k)]; }, 0xe08a3a, { both: true, stuff: 'stoff', tint: (u) => (Math.floor(u * 12.01) % 2 ? 0.78 : 1) });
  // Vorrat, jede Ware in ihrer Farbe
  g.stuff = 'stoff';
  seat(g, sack().base, SACKS);
  g.stuff = 'holz';
  seat(g, crate(HUE.glass).base, CRATES);
  g.stuff = 'lack';
  for (let i = 0; i < 5; i++) g.cyl(0.13, 0.13, 1.5, 3.4 + (i % 3) * 0.28 - (i > 2 ? 0.14 : 0), LF + (i > 2 ? 0.24 : 0) - 0.62, 0.4, HUE.paper, { rx: Math.PI / 2 }, 9);
};
const SACKS = [[-1.72, LF, 1.25, 0.1], [-1.72, LF, 0.6, -0.1], [-1.67, LF + 0.4, 0.95, 0.05], [-2.9, LF, 0.95, 0.2]] as const, CRATES = [[1.7, LF, 0.75, 0.05, 1], [2.72, LF, 0.8, -0.12, 0.95]] as const;
export const storeLoose = (g: Geo): void => {
  const [cx, , cz] = CARD_LAMP, table = LF + 0.562;
  g.stuff = 'stoff';
  seat(g, sack().detail, SACKS);
  g.stuff = 'holz';
  seat(g, crate(HUE.glass).detail, CRATES);
  g.stuff = 'lack';
  // Torlampe unter dem Balken
  pendant(g, GATE_LAMP, LT, HUE.glass, 0.3);
  pendant(g, CARD_LAMP, LT, HUE.band, 0.24);
  // Die Partie: Hinnerk legt offen aus und verliert freiwillig, Jannes sammelt die Streichhölzer
  const card = (x: number, z: number, ry: number, c: number, y = 0) => { patch(g, 0.085, 0.12, cx + x, table + 0.004 + y, cz + z, HUE.flour, { rx: -Math.PI / 2, ry }); patch(g, 0.035, 0.035, cx + x, table + 0.006 + y, cz + z, c, { rx: -Math.PI / 2, ry: ry + 0.78 }); };
  for (let i = 0; i < 5; i++) card(-0.27 + i * 0.014, -0.13 + i * 0.065, 1.9 - i * 0.16, i % 2 ? HUE.ink : HUE.band, i * 0.002);
  for (let i = 0; i < 4; i++) { patch(g, 0.085, 0.12, cx + 0.27, table + 0.006 + i * 0.002, cz - 0.1 + i * 0.02, HUE.band, { rx: -Math.PI / 2, ry: 1.5 + i * 0.12 }); }
  card(-0.02, 0.05, 0.4, HUE.band);
  card(0.04, 0.02, -0.3, HUE.ink, 0.002);
  for (let i = 0; i < 9; i++) match(g, [cx + 0.22 + (i % 3) * 0.03, table + 0.012 + Math.floor(i / 5) * 0.018, cz + 0.12 + i * 0.012], [cx + 0.32 + (i % 2) * 0.03, table + 0.012 + Math.floor(i / 5) * 0.018, cz + 0.14 + i * 0.013], 0.008);
  match(g, [cx - 0.22, table + 0.01, cz + 0.24], [cx - 0.12, table + 0.01, cz + 0.27], 0.008);
  oilLamp(g, CARD_FLAME[0], table, CARD_FLAME[2], HUE.rule, 1.05);
  mug(g, cx - 0.1, table, cz - 0.29, HUE.glass, 2);
  mug(g, cx + 0.36, table, cz + 0.02, 0x8a5a9a, 0.4);
  // Wäscheleine: der linke und der rechte Handschuh, die beide seit Tagen suchen, an einer Klammer
  const L = -1.28, at = (x: number): number => 2.36 - 0.16 * (1 - ((x - 0.1) / 2.5) ** 2);
  line(g, Array.from({ length: 9 }, (_, i): V3 => { const x = -2.4 + i * 0.625; return [x, at(x), L]; }), 0.009, HUE.rope);
  const glove = (x: number, s: number) => { polster(g, 0.12, 0.17, 0.05, x, at(x) - 0.2, L, HUE.band); polster(g, 0.045, 0.09, 0.04, x + s * 0.075, at(x) - 0.14, L, HUE.band, { rz: s * 0.5 }); g.box(0.1, 0.05, 0.045, x, at(x) - 0.05, L, HUE.flour, { stuff: 'stoff' }); };
  glove(0.72, -1);
  glove(0.9, 1);
  g.box(0.025, 0.09, 0.03, 0.81, at(0.81) - 0.05, L, HUE.wood);
  for (const [x, c] of [[-0.75, HUE.rule], [-0.55, HUE.paper], [1.35, 0xe08a3a]] as const) { g.box(0.09, 0.2, 0.04, x, at(x) - 0.2, L, c, { stuff: 'stoff' }); g.box(0.15, 0.08, 0.04, x + 0.03, at(x) - 0.27, L, c, { stuff: 'stoff' }); g.box(0.092, 0.03, 0.042, x, at(x) - 0.05, L, HUE.flour, { stuff: 'stoff' }); }
  // Kissen in der Hängematte; ihr Becher hängt am Haken, sie zieht ihn hoch
  polster(g, 0.3, 0.1, 0.34, 1.5, 1.64, -1.9, HUE.cream, { rz: -0.3 });
  polster(g, 0.7, 0.08, 0.42, 2.12, 1.53, -1.9, HUE.glass, { rz: 0.12 });
  g.box(0.012, 1.0, 0.012, 2.55, 0.92, -1.52, HUE.rope);
  line(g, [[2.55, 0.94, -1.52], [2.6, 0.89, -1.52], [2.56, 0.84, -1.52], [2.52, 0.87, -1.52]], 0.009, HUE.steel);
  mug(g, 2.55, 0.77, -1.5, 0xe08a3a, Math.PI / 2);
  // Rückwand und Fensterecke: Tauwerk, Stiefelpaare, Farbtöpfe
  hungRope(g, 0.35, 1.45, -LZ);
  hungRope(g, -0.55, 1.55, -LZ, 0xb58f5c);
  for (const [x, c] of [[-1.0, HUE.glass], [-0.72, 0x8a5a9a]] as const) for (const s of [-1, 1]) { g.cyl(0.05, 0.045, 0.2, x + s * 0.06, LF, -1.62, c, {}, 7); g.box(0.085, 0.06, 0.15, x + s * 0.06, LF, -1.57, c); }
  g.box(1.3, 0.04, 0.3, -3.3, 1.12, -LZ + 0.16, HUE.woodDark, { stuff: 'holz' });
  for (let i = 0; i < 5; i++) { const c = [HUE.band, HUE.paper, HUE.rule, HUE.glass, HUE.flour][i]!; g.cyl(0.085, 0.085, 0.17, -3.8 + i * 0.24, 1.16, -LZ + 0.17, HUE.steel, { stuff: 'metall' }, 8); g.box(0.03, 0.09, 0.012, -3.8 + i * 0.24, 1.24, -LZ + 0.255, c); dot(g, 0.075, -3.8 + i * 0.24, 1.332, -LZ + 0.17, c, { rx: -Math.PI / 2 }); }
};

export const roomSigns: readonly SignSpot[] = [
  signAt('Ankunft: 0\nAbfahrt: 0\nMacht zusammen: 0', OFFICE.x - OW + 0.045, 1.41, OFFICE.z - 0.05, Math.PI / 2, 0.94, 0.58, { bg: '#22332f', fg: '#f3efe2', border: '', px: 200 }),
  signAt('links', BUNK.x + 0.36, 0.47, BUNK.z + 0.342, 0, 0.32, 0.11, { bg: '#f0e3c6', fg: '#2a2320', px: 300 }),
  signAt('rechts', BUNK.x + 0.36, 1.33, BUNK.z + 0.342, 0, 0.32, 0.11, { bg: '#f0e3c6', fg: '#2a2320', px: 300 }),
];
