import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE } from '../../model.ts';
import { C, DRY, lathe } from './kit.ts';
import { cross } from '../rathaus/kit.ts';

const FARBEN = [WARE.band, WARE.papier, WARE.glas, WARE.holz, WARE.salz] as const;
/** Kugeln von unten nach oben: Radius und Mitte */
const BAUCH = [[1.05, 0.85], [0.76, 2.25], [0.55, 3.25]] as const;
/**
 * Schneemann im Vorgarten von Haus `nr`, Blick nach +z. Jeder ist aus dem gebaut, was auf der Baustelle übrig war,
 * und an jedem fehlt noch etwas anderes oder ist schon geflickt.
 */
export function schneemann(g: Geo, nr: number): void {
  const farbe = FARBEN[nr % 5]!, zweite = FARBEN[(nr + 2) % 5]!, kopflos = nr % 8 === 5, y = BAUCH[2][1];
  // Beim sechsten folgt der Kopf noch. Er liegt daneben.
  const kopf = (): void => {
    g.ball(0.55, 0, 0, 0, C.schnee, {}, 10);
    for (const s of [-1, 1]) g.ball(0.085, s * 0.2, 0.14, 0.5, C.dunkel, DRY, 5);
    g.cone(0.12, 0.75, 0, -0.38, 0.86, 0xf08a2e, { snow: 0, rx: Math.PI / 2 }, 8);
    for (let i = -2; i <= 2; i++) g.ball(0.05, i * 0.1, -0.2 + i * i * 0.022, 0.5, C.dunkel, DRY, 5);
  };
  BAUCH.forEach(([r, h], i) => { if (i < 2) g.ball(r, 0, h, 0, C.schnee, {}, 11); });
  if (kopflos) g.at(1.35, 0.5, 0.75, 0.5, kopf);
  else g.at(0, y, 0, (nr % 3 - 1) * 0.25, kopf);
  // Knöpfe, der unterste gern mit Klebeband
  for (const [i, h, z] of [[0, 2.5, 0.73], [1, 2.1, 0.75], [2, 1.2, 1]] as const) if (i < 3 - (nr % 2)) g.ball(0.13, 0, h, z, zweite, { snow: 0, sz: 0.4 }, 6);
  if (nr % 3 === 0) cross(g, 0.1, 1.15, 1.03, 0.9);
  // Schal
  if (!kopflos) {
    g.add(lathe([[0.5, -0.14], [0.66, -0.12], [0.66, 0.12], [0.5, 0.14]], 11), 0, 2.85, 0, 1, 1, 1, farbe, { snow: 0.2 });
    g.box(0.28, 0.95, 0.1, 0.34, 1.95, 0.72, farbe, { snow: 0, rx: -0.12, rz: 0.1 });
  }
  // Arme aus Streichhölzern, einer winkt
  for (const s of [-1, 1]) {
    const hoch = s === (nr % 2 ? 1 : -1), a = [s * 0.65, 2.35, 0] as const, b = [s * 1.75, hoch ? 3.3 : 1.8, 0.2] as const;
    g.beam(a, b, 0.07, 0xe9c893, DRY);
    g.ball(0.12, ...b, WARE.band, DRY, 5);
  }
  // Hut: Schraubdeckel, Fingerhut, Pappbecher oder Papierhut
  const hut = kopflos ? BAUCH[1][1] + 0.7 : y + 0.42;
  switch (nr % 4) {
    case 0: g.cyl(0.62, 0.62, 0.34, 0, hut, 0, farbe, { snow: 0.6 }, 16); break;
    case 1: g.add(lathe([[0.62, 0], [0.62, 0.1], [0.46, 0.12], [0.36, 0.75], [0.2, 0.9], [0, 0.93]], 16), 0, hut, 0, 1, 1, 1, C.messing, { snow: 0.3 }); break;
    case 2: g.cyl(0.42, 0.52, 0.8, 0, hut, 0, farbe, { snow: 0.5 }, 14); g.cyl(0.56, 0.56, 0.08, 0, hut + 0.005, 0, C.papier, DRY, 14); break;
    default: g.cone(0.56, 1.1, 0, hut, 0, C.papier, { snow: 0.3 }, 4); for (let i = 0; i < 5; i++) g.ball(0.08, Math.cos((i / 5) * TAU) * 0.5, hut + 0.1, Math.sin((i / 5) * TAU) * 0.5, zweite, DRY, 6);
  }
}
