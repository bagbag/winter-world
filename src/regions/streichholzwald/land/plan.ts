import { clamp } from '../../../core/math.ts';
import type { Block, Content } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { blocks as strickrand } from '../../naehte/strickrand/plan.ts';
import { ort } from '../ort.ts';
import { BRETT, BRIEFCHEN, KRAN, LATERNEN, PUNKTE, RUECKWEG, SCHLITTEN, SPAN, SPANWEG, STEIG, TAFELN, VORRAT } from './lage.ts';

const am = (o: { readonly x: number; readonly z: number }, x: number, z: number, w: number, d: number, top: number, solid = true): Block => ({ x: o.x + x, z: o.z + z, ry: 0, w, d, top, solid });
const STEIGFLÄCHE = { x: (STEIG.x0 + STEIG.x1) / 2, z: (STEIG.z0 + STEIG.z1) / 2, ry: 0, w: STEIG.x1 - STEIG.x0, d: STEIG.z1 - STEIG.z0 };
const MITTE: V3 = [SPAN.x, 8, SPAN.z];

/** Halt Span, der lange Span und die Wege dazwischen. Bauwerke dazu in build.ts. */
export const land: Content = {
  blocks: [
    am(SPAN, 0, -1.2, 11.6, 9.8, SPAN.top), am(SPAN, (BRETT.x0 + BRETT.x1) / 2, BRETT.z, BRETT.x1 - BRETT.x0, BRETT.w, 5),
    { ...STEIGFLÄCHE, top: STEIG.y, solid: false }, am(BRIEFCHEN, 0, 0.15, BRIEFCHEN.w, 1.7, 3.6), am(KRAN, 0, 0.1, 3, 2.6, 6.6), am(VORRAT, 0, 0, 4.4, 1.3, 1.3), am(SCHLITTEN, 0, 0, 2.8, 1.6, 1.2),
    ...LATERNEN.map((l) => am(l, 0, 0, 0.5, 0.5, 3)), ...TAFELN.map(([x, z]) => am({ x, z }, 0, 0, 3.6, 0.5, 2.2)), ...strickrand,
  ],
  decks: [{ area: STEIGFLÄCHE, height: (x) => STEIG.y * clamp((STEIG.x1 - x) / STEIG.rampe) }],
  walk: {
    nodes: { ...PUNKTE },
    links: [{ a: 'hangfuß', b: 'hobel', mid: SPANWEG }, { a: 'hobel', b: 'sägehof', mid: RUECKWEG }],
  },
  places: [ort('langer-span', 'Der lange Span', 'Erna hat einmal gehobelt und nicht abgesetzt. Heute rutscht man darauf.', 'säge', MITTE, 1, 34)],
};
