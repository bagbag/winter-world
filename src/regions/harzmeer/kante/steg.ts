/** Uferweg: ein ausgezogenes Maßband auf Streichhölzern, daran die Lichterkette. */
import { OctahedronGeometry } from 'three';
import type { Draw } from '../../contract.ts';
import { HUE, WARM, digits, line, match, patch, sag, turn } from '../kit.ts';
import { BRETTER, FACE, FLOOR, LANDING, RAIL, REEL, REEL_TOP, RIB, STÜCKE, TAPE } from './masse.ts';

const { x0, x1, z, w } = TAPE, Z0 = z - w / 2, Z1 = z + w / 2, AB = 5, SEIL = FLOOR + 1.28, RAND = Z1 + 0.12;
/** Pfosten der Lichterkette am Wasser */
const posts = Array.from({ length: Math.floor((x1 - x0) / AB) + 1 }, (_, i) => x0 + 0.6 + i * AB).filter((x) => x < x1 - 0.5);
/** Glühbirne einer Lichterkette. Es sind viele, und acht Flächen wirken so klein schon rund. */
export const BIRNE = new OctahedronGeometry(1, 0);
BIRNE.setAttribute('normal', BIRNE.getAttribute('position').clone());
const bögen = posts.slice(1).map((x, i) => sag([posts[i]!, SEIL, RAND], [x, SEIL, RAND], 0.34, 8));

/** Dieselbe Kette an der Wand: vom Steg im Westen hinter dem Kai entlang bis zum Maßband */
export const wandkette: Draw = (g) => {
  for (const { x0: a, x1: b, back } of STÜCKE.slice(1, 3)) for (let x = Math.max(a, BRETTER.x0 + 11.6), i = 0; x < b - 0.4; x += 2.6, i++)
    g.add(BIRNE, x, RAIL.y0 - 0.16, RIB + back - 0.05, 0.11, 0.11, 0.11, [WARM, 0xffd27a, 0xff9f5a][i % 3]!, { glow: 3.2, q: -1, snow: 0 });
};

export const steg: { readonly fern: Draw; readonly nah: Draw } = {
  fern: (g) => {
    g.box(x1 - x0, 0.07, w, (x0 + x1) / 2, FLOOR - 0.07, z, HUE.rule, { snow: 0 });
    // Gewölbt wie ein echtes Band: Beide Ränder stehen etwas hoch.
    for (const e of [Z0, Z1]) g.box(x1 - x0 - 0.01, 0.1, 0.09, (x0 + x1) / 2, FLOOR - 0.05, e, 0xe0ae2c, { snow: 0.5 });
    // Bretter bis an die Wand
    g.box(x1 - x0 - 0.02, 0.044, Z0 - FACE - 0.55, (x0 + x1) / 2, FLOOR - 0.09, (Z0 + FACE + 0.55) / 2, HUE.woodDark, { stuff: 'holz', snow: 0.75 });
    for (const x of posts) {
      match(g, [x, -7.2, RAND], [x, FLOOR + 1.35, RAND], 0.075, 0xe6c78c, false);
      g.box(0.16, 0.12, w + 0.49, x, FLOOR - 0.2, z, HUE.woodDark, { snow: 0.3 });
    }
    bögen.forEach((b, i) => b.forEach((p, k) => {
      if (k % 2) g.add(BIRNE, p[0], p[1] - 0.09, p[2], 0.1, 0.12, 0.1, [WARM, 0xffd27a, 0xff9f5a][(i + (k >> 1)) % 3]!, { glow: 3.2, q: -1, snow: 0 });
    }));
    // Alle zehn ein Strich, halbe Meter in Rot: So erkennt man das Band von weitem.
    for (let c = 10; c < x1 - x0; c += 10) patch(g, 0.16, w - 0.12, x0 + c, FLOOR + 0.012, z, c % 50 ? 0x3a2c18 : HUE.band, { rx: -Math.PI / 2 });
    const { x0: a, x1: b, z0: c, z1: d } = LANDING;
    g.box(b - a, 0.12, d - c, (a + b) / 2, FLOOR - 0.16, (c + d) / 2, HUE.wood, { stuff: 'bretter', snow: 0.45 });
    for (const x of [a + 0.3, b - 0.3]) g.cyl(0.14, 0.14, 1.75, x, -7.3, d - 0.3, HUE.woodDark, { snow: 0.3 }, 7);
  },
  nah: (g) => {
    for (const x of posts) g.ball(0.124, x, FLOOR + 1.35, RAND, HUE.band, { sy: 1.25, snow: 0.2 }, 7);
    for (const b of bögen) line(g, b, 0.018, HUE.ink, { snow: 0.1 });
    for (let c = 1; c < x1 - x0 - 0.3; c++) if (c % 10) for (const s of [-1, 1]) {
      const l = c % 5 ? 0.3 : 0.52;
      patch(g, 0.045, l, x0 + c, FLOOR + 0.012, z + s * (w / 2 - 0.06 - l / 2), HUE.ink, { rx: -Math.PI / 2 });
    }
    turn(g, [[0.3, 0], [0.3, 0.07], [0.19, 0.1], [0.19, REEL_TOP - 0.1], [0.3, REEL_TOP - 0.07], [0.3, REEL_TOP], [0, REEL_TOP]], REEL[0], FLOOR, REEL[1], HUE.woodDark, { seg: 12, snow: 0.3 });
    turn(g, [[0.24, 0.1], [0.27, REEL_TOP / 2], [0.24, REEL_TOP - 0.1]], REEL[0], FLOOR, REEL[1], HUE.band, { seg: 12, soft: true, snow: 0 });
    // Zahlen, lesbar vom Wasser her
    for (let c = 10; c < x1 - x0 - 2; c += 10) digits(g, c, x0 + c + 0.75, FLOOR + 0.014, z, 0.72, c % 50 ? HUE.ink : HUE.band, 'liegend');
  },
};
