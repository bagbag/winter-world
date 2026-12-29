import { clamp } from '../../../core/math.ts';
import type { Block, Content } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { blocks as strickrand } from '../../naehte/strickrand/plan.ts';
import { ort } from '../ort.ts';
import { KUGEL } from './kugel.ts';
import { ALTHOLZ, BAHN, BRETT, BRIEFCHEN, GRUND, KRAN, LATERNEN, LOCKEN, PUNKTE, RUECKWEG, SCHACHTEL, SCHLITTEN, SPAN, SPANWEG, SPITZER, STEIG, TAFELN, VORRAT, bahn } from './lage.ts';
import { ganz } from '../../umriss.ts';

const am = (o: { readonly x: number; readonly z: number }, x: number, z: number, w: number, d: number, top: number, solid = true): Block => ({ x: o.x + x, z: o.z + z, ry: 0, w, d, top, solid });
const STEIGFLÄCHE = { x: (STEIG.x0 + STEIG.x1) / 2, z: (STEIG.z0 + STEIG.z1) / 2, ry: 0, w: STEIG.x1 - STEIG.x0, d: STEIG.z1 - STEIG.z0 };
const MITTE: V3 = [SPAN.x, 8, SPAN.z];

/** Der Bahn entlang auf ihrer Höhe, nach außen gerückt bis knapp vor den Kasten, der sie für die Kamera umschließt. Zwischen den Windungen bleibt frei: Dort sieht man Streichhölzer, und die soll man antippen können. */
const RUND = Array.from({ length: 60 }, (_, i) => bahn(i / 60)).flatMap(([x, y, z]) => {
  const r = Math.hypot(x, z), f = Math.min(6.1 / Math.abs(x), (z > 0 ? 4 : 6.4) / Math.abs(z)), weit = Math.max(1, f);
  return weit * r - r > BAHN.half + 1.2 ? [] : [{ x: SPAN.x + x * weit, y: GRUND + y + 0.3, z: SPAN.z + z * weit }];
});
/** Vorn auf der mittleren Windung: Hier hängt das Zeichen. */
const VORN = RUND.reduce((a, b) => (Math.hypot(b.x - SPAN.x, b.y - GRUND - 9, b.z - SPAN.z - 4.5) < Math.hypot(a.x - SPAN.x, a.y - GRUND - 9, a.z - SPAN.z - 4.5) ? b : a));
/** Halt Span, der lange Span und die Wege dazwischen. Bauwerke dazu in build.ts. */
export const land: Content = {
  blocks: [
    am(SPAN, 0, -1.2, 11.6, 9.8, SPAN.top), am(SPAN, (BRETT.x0 + BRETT.x1) / 2, BRETT.z, BRETT.x1 - BRETT.x0, BRETT.w, 5),
    { ...STEIGFLÄCHE, top: STEIG.y, solid: false }, am(BRIEFCHEN, 0, 0.15, BRIEFCHEN.w, 1.7, 3.6), am(KRAN, 0, 0.1, 3, 2.6, 6.6), am(VORRAT, 0, 0, 4.4, 1.3, 1.3), am(SCHLITTEN, 0, 0, 2.8, 1.6, 1.2), am(SCHACHTEL, 0, 0, 12.4, 1.7, 2.3), am({ x: ALTHOLZ.x, z: ALTHOLZ.z }, 0, 0, 3.6, 2.6, 1.4), am({ x: SPITZER.x, z: SPITZER.z }, 0.75, 0, 4, 2, 1.6),
    ...LATERNEN.map((l) => am(l, 0, 0, 0.5, 0.5, 3)), ...LOCKEN.filter((l) => l.r > 0.9).map((l) => am(l, 0, 0, 2.8, 2.8, 2 * l.r)), ...TAFELN.map(([x, z]) => am({ x, z }, 0, 0, 3.6, 0.5, 2.2)), ...strickrand,
  ],
  decks: [{ area: STEIGFLÄCHE, height: (x) => STEIG.y * clamp((STEIG.x1 - x) / STEIG.rampe) }],
  walk: {
    nodes: { ...PUNKTE },
    links: [{ a: 'hangfuß', b: 'hobel', mid: SPANWEG }, { a: 'hobel', b: 'sägehof', mid: RUECKWEG }],
  },
  things: [{ kind: 'griff', id: KUGEL, place: 'ort:langer-span', name: 'Schneekugelbahn', verb: 'Eine Schneekugel rollen lassen', sign: 'schneemann', at: VORN, also: RUND.filter((q) => q !== VORN), reach: 1.5, brass: false }],
  places: [ganz(ort('langer-span', 'Der lange Span', 'Erna hat einmal gehobelt und nicht abgesetzt. Heute rutscht man darauf.', 'säge', MITTE, 1, 34), [-294.5, -274.5], [0.8, 22.4], [0.9, 16.3])],
};
