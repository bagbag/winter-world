import * as THREE from 'three';
import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { girlande, kerze, schleife, zweig } from '../../einrichtung.ts';
import { C, FLOOR, LEDER, arc, draht, fleck, globe, kassette, kuppe, laterne, dreh, mark, patch, plate, rect, stab, streifen, suitcase, vorn } from './kit.ts';

/** Schalterhalle, lokal zum Empfangsgebäude: x −3,2 bis 3,2, z −1,46 bis 1,61. Die Mitte bleibt für den Durchgang frei. */
const F = FLOOR, DESK = -0.62, TOP = F + 0.93, THEKE = 0x7d4a30, STEMPEL = 0xc8302a;
const DIAMOND = new THREE.OctahedronGeometry(1);
/** Höhe des Gewölbes über x */
const AT = (x: number): number => 2.9 + Math.sqrt(3.2 ** 2 - x * x);
/** Tafel über den Schaltern, von der Bahnsteigseite durch Fächer und Glasdach zu lesen */
export const HALL_BOARD = { at: [0, 3.36, DESK - 0.06] as const, w: 4.3, h: 1.08, rows: 3, cols: 22 };
/** Laterne auf dem offenen, Kerze auf dem geschlossenen Schalter: Sie übernehmen bei Stromausfall. */
export const HALL_FLAMES = [[-1.14, TOP, -0.52], [2.82, TOP, -0.52]] as const;

/** Schalterwand und Tafelkasten: groß genug, um schon von weitem zu zählen */
export function board(g: Geo): void {
  const { at: [x, y, z], w, h } = HALL_BOARD;
  g.box(w + 0.26, h + 0.26, 0.2, x, y - h / 2 - 0.13, z - 0.115, C.holzDunkel, { stuff: 'holz' });
  for (const s of [-1, 1]) {
    // Schalterhäuschen: Tresen, Rahmen, Bogen
    const cx = s * 2.02;
    g.box(2.1, 0.86, 0.1, cx, F, DESK, THEKE, { stuff: 'holz' });
    g.box(2.2, 0.07, 0.36, cx, F + 0.86, DESK + 0.03, C.holzHell, { stuff: 'holz' });
  }
}

/** Offener Schalter: Gitter, Fahrkartenschrank in den Warenfarben, Lampe, Hocker */
function offen(g: Geo, cx: number): void {
  for (let i = -4; i <= 4; i++) {
    const x = cx + i * 0.135, top = 0.45 + Math.sqrt(0.62 ** 2 - (i * 0.135) ** 2);
    stab(g, [x, TOP + 0.42, DESK], [x, TOP + top, DESK], 0.012, C.messing, { stuff: 'metall' });
  }
  g.box(1.22, 0.035, 0.05, cx, TOP + 0.42, DESK, C.messing, { stuff: 'metall' });
  vorn(g, 0.9, 1.0, 0.12, cx - 0.62, F + 0.95, -1.38, 0x3a2418, { stuff: 'holz' });
  for (let r = 0; r < 7; r++) vorn(g, 0.9, 0.022, 0.09, cx - 0.62, F + 0.95 + r * 0.157, -1.28, C.holz, { stuff: 'holz' });
  for (const q of [-0.45, 0.45]) g.box(0.03, 1.03, 0.16, cx - 0.62 + q, F + 0.94, -1.32, C.holz, { stuff: 'holz' });
  const q = makeRng(7);
  // Kartenstapel, verschieden weit verkauft
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const h = q.range(0.05, 0.12); mark(g, 0.105, h, cx - 0.96 + c * 0.137, F + 0.974 + r * 0.157 + h / 2, -1.265 + (c % 2) * 0.006, [0xf0b93a, 0x3f78b8, 0xf4efe4, 0xef9fb0, 0x3f9a62, STEMPEL][(r + c) % 6]!); }
  // Stempelkissen, Stempel, eine Rolle Fahrkarten, die sich davonmacht
  vorn(g, 0.3, 0.05, 0.22, cx + 0.42, TOP, DESK - 0.2, 0xd8cdb8);
  dreh(g, [[0.045, 0], [0.045, 0.02], [0.014, 0.035], [0.016, 0.07], [0.026, 0.09], [0, 0.112]], cx + 0.68, TOP, DESK - 0.16, C.holzDunkel, 7, { stuff: 'holz' });
  g.cyl(0.055, 0.055, 0.045, cx + 0.3, TOP + 0.03, DESK + 0.12, 0xe8c878, { rz: Math.PI / 2 }, 10);
  g.cyl(0.02, 0.02, 0.05, cx + 0.3, TOP + 0.028, DESK + 0.12, C.holzDunkel, { rz: Math.PI / 2 }, 6);
  streifen(g, [[cx + 0.3, TOP + 0.02, DESK + 0.17], [cx + 0.3, TOP + 0.006, DESK + 0.215], [cx + 0.3, TOP - 0.02, DESK + 0.25], [cx + 0.3, TOP - 0.17, DESK + 0.253], [cx + 0.3, TOP - 0.29, DESK + 0.262], [cx + 0.3, TOP - 0.33, DESK + 0.29]], 0.044, 0xe8c878);
  // Tischlampe
  dreh(g, [[0.07, 0], [0.066, 0.015], [0.016, 0.034]], cx + 0.42, TOP, -0.98, C.messing, 9, { stuff: 'metall' });
  stab(g, [cx + 0.42, TOP + 0.02, -0.98], [cx + 0.42, TOP + 0.27, -0.94], 0.012, C.messing, { stuff: 'metall' });
  dreh(g, [[0.105, 0], [0.098, 0.03], [0.07, 0.07], [0.03, 0.092], [0, 0.096]], cx + 0.42, TOP + 0.24, -0.92, C.tanne, 10, { glow: 1.4 });
  // Hocker des Schalterbeamten, stark durchgesessen
  dreh(g, [[0.15, 0.29], [0.185, 0.31], [0.18, 0.355], [0.1, 0.35], [0, 0.335]], cx + 0.1, F, -1.0, 0xb23a34, 11, { stuff: 'stoff' });
  g.cyl(0.03, 0.12, 0.3, cx + 0.1, F, -1.0, C.eisenDunkel, { stuff: 'metall' }, 7);
}
/** Geschlossener Schalter: seit Jahren gleich wieder da */
function geschlossen(g: Geo, cx: number): void {
  const zu = DESK + 0.005;
  for (let i = 0; i < 9; i++) vorn(g, 1.2 - Math.max(0, i - 4) * 0.13, 0.092, 0.02 + (i % 2) * 0.008, cx, TOP + 0.11 + i * 0.1, zu, i % 3 ? 0xc9b98f : 0xbfae82, { stuff: 'holz' });
  vorn(g, 0.62, 0.24, 0.012, cx + 0.02, TOP + 0.36, zu + 0.025, C.papier, { rz: -0.06 });
  g.cyl(0.05, 0.043, 0.12, cx - 0.1, TOP + 0.4, zu + 0.04, STEMPEL, { rz: -0.06, sz: 0.3 }, 8);
  for (const q of [0, 1, 2]) mark(g, 0.01, 0.06, cx - 0.16 + q * 0.045, TOP + 0.565, zu + 0.034, 0x8a8a8a, { rz: 0.3 });
  mark(g, 0.16, 0.05, cx + 0.17, TOP + 0.475, zu + 0.034, C.eisen, { rz: -0.06 });
  // Dahinter wohnt eine Topfpflanze. Sie hat den Platz verdient.
  dreh(g, [[0.09, 0], [0.12, 0.16], [0.14, 0.165], [0.143, 0.205], [0.12, 0.205], [0.11, 0.18], [0, 0.18]], cx + 0.5, F + 0.9, -1.0, 0xa24a2c, 10, { stuff: 'putz' });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, h = F + 1.38 + (i % 3) * 0.12, x = cx + 0.5 + Math.cos(a) * 0.23, z = -1 + Math.sin(a) * 0.17;
    stab(g, [cx + 0.5, F + 1.08, -1], [x, h, z], 0.01, 0x5f8a4d);
    kuppe(g, 0.085, x, h + 0.012, z, i === 4 ? 0xb89a3c : i % 2 ? 0x3f7a4d : 0x4f8f5a, { sy: 0.25, sz: 0.5, ry: -a, rz: 0.4 });
  }
}
/** Streckenkarte an der Ostwand. Für die neuen Gegenden wurde Papier angeklebt. */
function karte(g: Geo): void {
  g.at(3.19, 0, 0.35, -Math.PI / 2, () => {
    g.box(1.5, 1.1, 0.03, 0, 1.15, 0.0, 0x4a2e1e, { stuff: 'holz' });
    for (const s of [-1, 1]) { g.box(0.05, 1.14, 0.05, s * 0.75, 1.13, 0.01, C.holz, { stuff: 'holz' }); g.box(1.55, 0.05, 0.052, 0, 1.675 + s * 0.55, 0.01, C.holz, { stuff: 'holz' }); }
    mark(g, 1.0, 0.8, 0, 1.7, 0.026, 0xe9dcb4, { stuff: 'putz' });
    for (const [x, y, w, h, r, c] of [[-0.58, 1.34, 0.26, 0.5, 0.06, 0xf0d9c4], [0.6, 1.42, 0.3, 0.42, -0.08, 0xd6e4ea], [0.06, 1.17, 0.7, 0.2, 0.03, 0xf4efe4], [-0.05, 2.02, 0.8, 0.2, -0.03, 0xdcead6]] as const) {
      vorn(g, w, h, 0.01, x, y, 0.036, c, { rz: r, stuff: 'putz' });
      for (const q of [-0.35, 0.35]) mark(g, 0.07, 0.035, x + w * q, y + h * 0.5, 0.047, 0xd9c37a, { rz: 0.5 });
    }
    const line = (p: readonly (readonly [number, number])[], c: number, z: number) => {
      for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!; mark(g, Math.hypot(bx - ax, by - ay) + 0.012, 0.02, (ax + bx) / 2, (ay + by) / 2, z, c, { rz: Math.atan2(by - ay, bx - ax) }); }
      for (const [x, y] of p.slice(1)) { fleck(g, 0.022, x, y, z + 0.002, 0x2a2220); mark(g, 0.018, 0.018, x, y, z + 0.004, 0xf4efe4); }
    };
    line([[-0.36, 1.52], [-0.62, 1.44], [-0.6, 1.76], [-0.3, 2.08], [0.2, 2.1], [0.62, 1.8], [0.64, 1.5], [0.3, 1.26], [-0.2, 1.24], [-0.62, 1.44]], 0x3f78b8, 0.05);
    line([[-0.36, 1.52], [0, 1.46], [0.34, 1.55], [0.3, 1.86], [-0.05, 1.95], [-0.34, 1.82], [-0.36, 1.52]], STEMPEL, 0.053);
    // Du bist hier. Vermutlich.
    g.cone(0.035, -0.09, 0, 1.6, 0.07, STEMPEL, {}, 7);
    g.ball(0.032, 0, 1.6, 0.07, STEMPEL, {}, 7);
  });
}
/** Gepäckwaage, darauf ein Koffer und ein Zeiger mit Meinung */
function waage(g: Geo): void {
  g.at(-2.62, F, 0.98, 0.35, () => {
    vorn(g, 0.72, 0.07, 0.56, 0, 0, 0, C.eisen, { stuff: 'metall' });
    vorn(g, 0.66, 0.03, 0.5, 0, 0.07, 0, C.eisenDunkel, { stuff: 'metall' });
    vorn(g, 0.62, 0.03, 0.46, 0, 0.1, 0, C.stahl, { stuff: 'metall' });
    dreh(g, [[0.09, 0], [0.09, 0.05], [0.055, 0.09], [0.045, 0.5], [0.045, 0.86]], 0, 0.1, -0.24, C.eisen, 9, { stuff: 'metall' });
    // Gehäuse mit Wulst in einem Drehkörper, das Blatt liegt vertieft
    dreh(g, [[0, -0.05], [0.15, -0.045], [0.205, 0], [0.225, 0.045], [0.205, 0.066], [0.185, 0.05]], 0, 1.16, -0.24, C.messing, 16, { rx: Math.PI / 2, stuff: 'metall' });
    g.add(new THREE.CircleGeometry(0.19, 16).toNonIndexed(), 0, 1.16, -0.19, 1, 1, 1, C.papier);
    for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55; mark(g, i % 4 ? 0.01 : 0.018, 0.04, Math.sin(a) * 0.155, 1.16 + Math.cos(a) * 0.155, -0.187, C.dunkel, { rz: -a }); }
    mark(g, 0.02, 0.17, 0.06, 1.185, -0.182, STEMPEL, { rz: -1.1 });
    fleck(g, 0.02, 0, 1.16, -0.18, C.dunkel);
    g.stuff = 'stoff';
    suitcase(g, 0.5, 0.36, 0.2, 0, 0.13, 0.06, 1, 0.12);
    g.stuff = 'lack';
  });
}

export function hall(g: Geo): void {
  // Fliesen, auf Kante gelegt; auf dem Weg durch die Mitte rot
  for (let i = -7; i <= 7; i++) for (let k = -3; k <= 3; k++) if ((i + k) % 2 === 0) patch(g, 0.4, 0.4, i * 0.425, F + 0.021, 0.08 + k * 0.425, Math.abs(i) < 2 ? 0xb5674a : (i * k) % 3 ? 0x5f7f78 : 0x688a80, { stuff: 'stein' });
  for (const s of [-1, 1]) {
    const cx = s * 2.02;
    g.at(cx, TOP, DESK, 0, () => {
      plate(g, rect(-1.05, 0, 1.05, 1.3), [[[-0.62, 0.1], [0.62, 0.1], ...arc(0.62, 0, 0.45, 0, Math.PI, 12)]], -0.03, 0.06, THEKE, { stuff: 'holz' });
      plate(g, [...arc(0.7, 0, 0.45, 0, Math.PI, 12), ...arc(0.62, 0, 0.45, Math.PI, 0, 12)], [], 0.03, 0.03, C.messing, { stuff: 'metall' });
      for (const q of [-1, 1]) g.box(0.09, 1.3, 0.1, q * 0.98, 0, 0, C.holzDunkel, { stuff: 'holz' });
      g.box(2.2, 0.09, 0.2, 0, 1.3, 0.02, C.holzDunkel, { stuff: 'holz' });
      g.box(2.12, 0.04, 0.15, 0, 1.26, 0.02, C.holz, { stuff: 'holz' });
      // Runde Vorderkante des Tresens, von Ellbogen poliert
      stab(g, [-1.1, -0.035, 0.21], [1.1, -0.035, 0.21], 0.036, 0xc9985e);
    });
    for (const q of [-0.7, 0, 0.7]) kassette(g, 0.6, 0.6, cx + q, F + 0.47, DESK + 0.05, 0x9c6240, {}, 0.03);
    vorn(g, 2.12, 0.1, 0.05, cx, F, DESK + 0.06, C.holzDunkel, { stuff: 'holz' });
    // Zahlteller, in der Mitte blank; ein paar Münzen liegen noch
    dreh(g, [[0.07, 0.004], [0.122, 0.024], [0.11, 0.024], [0.06, 0.009], [0, 0.01]], cx - 0.1, TOP, DESK + 0.12, C.messing, 11, { stuff: 'metall' });
    if (s < 0) for (const [a, b, c] of [[-0.03, 0.01, C.stahl], [0.02, -0.02, 0xc98a4a], [0.035, 0.02, C.stahl]] as const) fleck(g, 0.015, cx - 0.1 + a, TOP + 0.014 + b * 0.1, DESK + 0.12 + b, c, { rx: -Math.PI / 2, stuff: 'metall' });
    if (s < 0) offen(g, cx); else geschlossen(g, cx);
  }
  laterne(g, ...HALL_FLAMES[0], C.eisen, 1.15);
  dreh(g, [[0.055, 0], [0.06, 0.012], [0.03, 0.016]], ...HALL_FLAMES[1], C.messing, 8, { stuff: 'metall' });
  kerze(g, HALL_FLAMES[1][0], TOP + 0.012, HALL_FLAMES[1][2], 0.13, { r: 0.028 });
  // Tannengrün: Über dem offenen Schalter hängt es, am geschlossenen hat jemand nach zwei Nägeln Pause gemacht
  const oben = TOP + 1.36, vor = DESK + 0.14;
  girlande(g, Array.from({ length: 9 }, (_, i) => [-3.02 + i * 0.25, oben - Math.sin((i / 8) * Math.PI) * 0.12, vor] as const), 0.12, { seed: 71, kugel: 0.4 });
  schleife(g, 0.2, -3.0, oben, vor + 0.08, 0xa8231d);
  schleife(g, 0.2, -1.04, oben, vor + 0.08, 0xa8231d);
  const r = makeRng(72);
  for (let i = 0; i < 9; i++) zweig(g, [1.05 + (i < 5 ? i * 0.1 : 0.45 + (i - 5) * 0.015), oben - (i < 5 ? Math.sin((i / 5) * Math.PI) * 0.05 : (i - 5) * 0.1), vor], i < 5 ? [1, -0.1, r.range(-0.2, 0.3)] : [r.range(-0.2, 0.2), -1, 0.2], 0.19, r);
  // Tafelkasten: Messingkante, Ketten zum Gewölbe, Lampenreihe
  const { at: [bx, by, bz], w, h } = HALL_BOARD;
  g.stuff = 'metall';
  for (const q of [-1, 1]) {
    g.box(w + 0.16, 0.05, 0.05, bx, by + q * (h / 2 + 0.06) - 0.025, bz, C.messing);
    g.box(0.05, h + 0.12, 0.05, bx + q * (w / 2 + 0.06), by - h / 2 - 0.06, bz, C.messing);
    stab(g, [q * 1.5, by + h / 2 + 0.1, bz - 0.1], [q * 1.5, 5.75, bz - 0.1], 0.02, C.eisenDunkel);
  }
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.95, y = by + h / 2;
    stab(g, [x, y + 0.12, bz - 0.05], [x, y + 0.24, bz + 0.2], 0.014, C.messing);
    dreh(g, [[0.09, 0], [0.075, 0.045], [0.03, 0.085], [0, 0.095]], x, y + 0.17, bz + 0.22, C.tanne, 8, { stuff: 'lack' });
    g.ball(0.04, x, y + 0.17, bz + 0.22, C.birne, { glow: 4 }, 6);
  }
  g.stuff = 'lack';
  // Große Leuchten
  for (const [x, y] of [[-1.7, 4.0], [0, 4.55], [1.7, 4.0]] as const) globe(g, x, y, 0.55, AT(x), 0.19, 1.9);
  karte(g);
  waage(g);
  // Wartende Koffer, ein Hutkoffer mit Riemen
  g.stuff = 'stoff';
  suitcase(g, 0.52, 0.4, 0.2, 2.62, F, 1.28, 2, -0.2);
  suitcase(g, 0.4, 0.3, 0.17, 2.32, F, 1.02, 4, -0.5);
  suitcase(g, 0.46, 0.34, 0.19, 2.66, F + 0.47, 1.28, 0, -0.32, true);
  dreh(g, [[0.2, 0], [0.2, 0.165], [0.212, 0.168], [0.212, 0.22], [0.19, 0.236], [0, 0.24]], 2.86, F, 0.92, LEDER[5]!, 14);
  dreh(g, [[0.203, 0.05], [0.203, 0.085]], 2.86, F, 0.92, 0xd9b87c, 14);
  g.stuff = 'lack';
  draht(g, [[2.78, F + 0.235, 0.92], [2.81, F + 0.29, 0.92], [2.91, F + 0.29, 0.92], [2.94, F + 0.235, 0.92]], 0.01, 0xd9b87c, 5);
  // Papierkorb. Einer hat danebengeworfen.
  dreh(g, [[0.1, 0], [0.13, 0.33], [0.137, 0.345], [0.12, 0.34], [0.1, 0.22]], -1.12, F, 1.34, C.eisen, 10, { stuff: 'latten' });
  for (const [x, y, z, k] of [[-1.12, 0.3, 1.34, 0.085], [-1.3, 0.05, 1.2, 0.034]] as const) g.ball(k, x, F + y, z, C.papier, { sy: 0.7, stuff: 'stoff' }, 5);
  // Nasse Tritte von der Stadt zum Schalter, ein Fahrschein ist liegen geblieben
  for (let i = 0; i < 8; i++) fleck(g, 0.042, -0.3 - i * 0.2, F + 0.0225, -0.98 + Math.min(i, 5) * 0.2 + (i % 2) * 0.1, 0x8a7a66, { rx: -Math.PI / 2, sy: 1.8, ry: 0.8, stuff: 'stein' });
  patch(g, 0.1, 0.055, 1.05, F + 0.023, 0.42, 0xf0b93a, { ry: 0.7 });
  // Papiersterne im Gewölbe
  for (const [x, y, z, q] of [[-0.95, 4.85, -0.5, 0.17], [0.95, 5.05, -0.7, 0.2], [0.1, 5.35, 0.9, 0.15]] as const) {
    stab(g, [x, y + q, z], [x, AT(x), z], 0.006, C.dunkel);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.add(DIAMOND, x + Math.cos(a) * q * 0.55, y + Math.sin(a) * q * 0.55, z, q * 0.3, q * 0.62, q * 0.3, i % 2 ? 0xf4efe4 : 0xf0b93a, { rz: a - Math.PI / 2, glow: 1.2 });
    }
  }
}
