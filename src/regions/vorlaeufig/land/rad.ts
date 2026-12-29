import { aufSitz } from '../../../sim/sitz.ts';
import { TAU } from '../../../core/math.ts';
import { HOUR } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Site } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import { place } from '../../place.ts';
import { C, DRY, button, hoop, lathe } from '../bauplaetze/kit.ts';
import { C as PAPPE, board, cross, lath, pencil, plate, tape } from '../rathaus/kit.ts';
import { gang } from '../../../sim/katzengang.ts';
import { radlauf } from '../../klemmenau/katzenwarte/tapp.ts';
import { KABINENSITZ, KABINENZ, RAD, kabine } from './lage.ts';

/** Das Klebebandrad: eine Klebebandrolle auf vier Bleistiften, davor an Zapfen die Joghurtbecher. Ursprung ist der Boden unter der Achse. */
const HALF = Math.PI / 2, { r: R, y: H, kabinen: N } = RAD, ROLLE = -1.45, SITZ = KABINENZ - RAD.z, BEIN = 2.75;
const BECHER = [WARE.band, WARE.mehl, WARE.papier, WARE.holz, WARE.glas] as const, LICHT = [0xffd27a, 0xff6a5a, 0x8fd0ff] as const;

function rolle(g: Geo): void {
  // Bandwickel, innen der Pappkern
  g.add(lathe([[6.75, -0.55], [8.15, -0.55], [8.15, 0.55], [6.75, 0.55]], 44), 0, 0, ROLLE, 1, 1, 1, 0xe8c56a, { rx: HALF, snow: 0.15, glow: 0.3 });
  g.add(lathe([[6.78, 0.6], [6.4, 0.6], [6.4, -0.6], [6.78, -0.6], [6.78, 0.6]], 44), 0, 0, ROLLE, 1, 1, 1, PAPPE.pappe, { rx: HALF, snow: 0 });
  // Speichen aus Linealen
  for (let i = 0; i < 3; i++) g.box(13, 0.62, 0.08, 0, -0.31, ROLLE + 0.09 * (i - 1), i === 1 ? 0xf0c987 : C.leiste, { snow: 0, rz: (i * Math.PI) / 3 });
  for (const s of [-1, 1]) {
    button(g, 1.05, 0, 0, ROLLE + s * 0.35, s > 0 ? WARE.band : WARE.papier);
    for (let i = 0; i < 27; i++) { const a = (i / 27) * TAU; g.ball(0.18, Math.cos(a) * 7.45, Math.sin(a) * 7.45, ROLLE + s * 0.6, LICHT[i % 3]!, { glow: 3, snow: 0 }, 5); }
  }
  // Zapfen für die Becher
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU; g.beam([Math.sin(a) * R, -Math.cos(a) * R, ROLLE], [Math.sin(a) * R, -Math.cos(a) * R, SITZ + 0.25], 0.11, C.stahl, DRY); }
  g.beam([0, 0, -BEIN - 0.4], [0, 0, BEIN + 0.4], 0.28, C.stahl, DRY);
  // Das lose Ende, das nie jemand findet
  for (const [x, y, rz] of [[8.35, 0.5, 1.6], [8.5, 1.5, 1.25], [8.8, 2.35, 0.75]] as const) g.box(1.1, 0.05, 1.05, x, y - 0.025, ROLLE, 0xf0d58c, { snow: 0, rz });
}
export const becher = BECHER.map((farbe) => (g: Geo): void => {
  const b = -2.25;
  g.add(lathe([[0, b], [0.68, b], [0.93, b + 1.05], [1, b + 1.09], [0.93, b + 1.12], [0.86, b + 1.05], [0.62, b + 0.1], [0, b + 0.1]], 14), 0, 0, 0, 1, 1, 1, farbe, { snow: 0.1 });
  for (const s of [-1, 1]) g.beam([s * 0.93, b + 1.05, 0], [0, 0, 0], 0.04, C.stahl, DRY);
  g.box(1.46, 0.06, 0.4, 0, -KABINENSITZ - 0.06, -0.04, C.leiste, DRY);
  // Dach aus einem Papierförmchen, darunter ein Licht
  g.cone(1.12, 0.5, 0, -0.42, 0, farbe === WARE.mehl ? WARE.salz : WARE.mehl, { snow: 0.6 }, 10);
  g.ball(0.13, 0, -0.55, -0.5, C.warm, { glow: 2.4, snow: 0 }, 5);
});

/** Das Schild klebt vorn am rechten Bein. */
const SCHILD = plate('Klebebandrad. Bitte nicht am Ende ziehen', 4.35, 2.3, 3.56, 0, 3.4, 0.9);

const rad: Model<{ readonly weg: number; readonly zeit: number; /** 1: steht. Die Becher schaukeln aus. */ readonly halt: number }> = {
  name: 'Klebebandrad', area: { x0: -6.6, x1: 7.2, z0: -4.2, z1: 5, top: 18.8 },
  base: (g) => {
    for (const s of [-1, 1]) {
      pencil(g, [-5.6, 0, s * (BEIN + 0.45)], [0.5, H + 1.1, s * BEIN], 0.36, s > 0 ? WARE.glas : WARE.band, { snow: 0.3 });
      pencil(g, [5.6, 0, s * (BEIN + 0.45)], [-0.5, H + 1.1, s * (BEIN + 0.1)], 0.36, s > 0 ? WARE.papier : WARE.holz, { snow: 0.3 });
      for (const x of [-5.6, 5.6]) g.cyl(0.85, 0.95, 0.35, x, 0, s * (BEIN + 0.45), C.gummi, { snow: 0.4 }, 10);
    }
    // Hinten hält ein Lineal die Beine, vorn wäre es beim Einsteigen im Weg.
    lath(g, [-3.8, 3.4, -BEIN - 0.3], [3.8, 3.4, -BEIN - 0.3], 0.2, 0.4, C.leiste, { snow: 0.6 });
    board(g, SCHILD);
    // Zwei Streifen Klebeband, oben und unten vom Schild aufs Bein
    for (const [x, y] of [[3.91, 3.13], [4.8, 1.47]] as const) tape(g, x, y, 3.575, 1.05, 0.46, { rz: 2.06 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) { cross(g, 0, H + 0.35, s * (BEIN + 0.5), 2.4, { ry: s > 0 ? 0 : Math.PI }); tape(g, -3.6, 4, s * (BEIN + 0.75), 1.5, 0.5, { rz: 0.4, ry: s > 0 ? 0 : Math.PI }); }
    // Einstieg: ein Bierdeckel als Podest, ein Faden für die Schlange, eine zweite Rolle als Ersatzrad
    g.cyl(1.25, 1.25, 0.05, 0, 0, 3.6, PAPPE.papier, { snow: 0.1 }, 20);
    for (const x of [-1.8, -3.4, -5]) { g.beam([x, 0, 4.6], [x, 1, 4.6], 0.04, C.stahl, DRY); g.ball(0.13, x, 1, 4.6, WARE.band, { snow: 0.3 }, 7); }
    g.beam([-1.8, 0.85, 4.6], [-5, 0.85, 4.6], 0.03, WARE.band, DRY);
    hoop(g, 0.5, 0.13, 6.5, 0.12, 4.2, 0xe8c56a, { snow: 0.3, rx: HALF });
  },
  parts: [
    { name: 'rad', at: [0, H, 0], draw: rolle },
    ...Array.from({ length: N }, (_, i) => ({ name: `becher-${i}`, at: [0, 0, 0] as const, draw: becher[i % becher.length]! })),
  ],
  pose: ({ weg, zeit, halt }) => {
    const out: Record<string, { x?: number; y?: number; z?: number; rz?: number }> = { rad: { rz: (weg / RAD.umlauf) * TAU } };
    for (let i = 0; i < N; i++) { const k = kabine(weg, i); out[`becher-${i}`] = { x: k.x - RAD.x, y: k.y, z: SITZ, rz: Math.sin(zeit * (1.3 + halt * 0.6) + i * 2) * (0.05 + halt * 0.09) }; }
    return out;
  },
  lamps: [{ x: 0, y: 6, z: 3, r: 14, color: 0xffcf8a, power: 0.8 }], windows: [], smokes: [],
  signs: [SCHILD],
};
/** In jedem zweiten Becher sitzt tagsüber ein Kind, die übrigen gehören den Bewohnern (`rad` in rathaus/life.ts). */
const kind = (i: number): Folk => ({ x: 0, y: 0, z: KABINENZ, heading: 0, phase: i * 1.7, size: 0.8, coat: (i * 0.37 + 0.1) % 1, hat: (i * 0.61 + 0.3) % 1, pose: 'sitz', hold: '', carry: false, alpha: 0, name: 'Testfahrer', kind: 'kind' });

export function klebebandrad(site: Site): { figures: Folk[]; update: (w: World) => void } {
  const turm = place(site, rad, [RAD.x, 0, RAD.z]), figures = [1, 3, 5, 7, 9].map(kind);
  return {
    figures,
    update: (w) => {
      turm.pose({ weg: w.rad, zeit: w.time, halt: 1 - radlauf(w) });
      figures.forEach((f, n) => {
        const { a, x, y } = kabine(w.rad, n * 2 + 1), unten = w.hour - (a * RAD.umlauf) / HOUR;
        f.x = x;
        f.y = aufSitz(y - KABINENSITZ, f.size);
        // Ein- und ausgestiegen wird unten, also zählt die Stunde des letzten Halts dort.
        f.alpha = unten > 8.5 && unten < 20.8 ? 1 : 0;
        // Steht das Rad, schaukeln sie und jubeln erst recht. Geht die Katze vorbei, winken sie.
        f.pose = (a > 0.36 && a < 0.64) || radlauf(w) < 0.5 || gang(w) > 12 ? 'jubel' : 'sitz';
      });
    },
  };
}
