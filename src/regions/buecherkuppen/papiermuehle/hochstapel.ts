import type { Model } from '../../model.ts';
import { EINBAND, GOLD, TITEL, buchForm, feld, gelaender, leselampe, leselicht, stapel, terrasse, treppe, woelbung, zeichne, type Lage } from '../buecher.ts';

/**
 * Der Hochstapel unter der Fliegerrampe, höchster Punkt der Region. System der Rampe: Drehpunkt und Drehung sind dieselben,
 * +x ist die Abwurfrichtung. Hinauf führen drei steile Treppen aus Broschüren: vorn, an der Vorderwand, an der linken Wand.
 */
const T = TITEL.hochstapel, H = 27, H1 = 9, H2 = 18, AUF = 0.36, PODEST = 1.4, B = 1.7;
export const HOCHSTAPEL_HOEHE = H;
const LAUF = 27 * AUF + PODEST;
const waende = [
  // Turm: oben eben auf 14 × 11
  ...stapel({ seed: 64, x: 0, z: 0.3, w: 14, d: 11, h: H, dick: 2.7, titel: [undefined, undefined, undefined, T[6], T[5], undefined, T[4], T[3], T[1], T[0]] }),
  ...stapel({ seed: 71, x: 1.25, z: 8.4, w: 16.5, d: 4.2, h: H1, dick: 2.3, titel: [T[9], undefined, T[7], T[8]], platz: [{ x: -4.2, breite: 6.4 }] }),
  ...stapel({ seed: 75, x: -9.2, z: 0.65, w: 4, d: 15.3, h: H2, dick: 2.6 }),
];
/** Ein Lauf: Dicke Bücher tragen, nur die Stufen selbst sind Broschüren. Sonst flimmert die Seitenwand vor lauter Kanten. */
const lauf = (seed: number, x: number, z: number, y: number, ry: number): { block: Lage[]; stufen: Lage[] } => {
  const block: Lage[] = [], stufen: Lage[] = [], h = H1 / 3, farben = [EINBAND.leder, EINBAND.grau, EINBAND.weinrot, EINBAND.petrol];
  for (let k = 0; k < 3; k++) {
    const vorn = (27 - 9 * (k + 1)) * AUF + PODEST, d = vorn - woelbung(h), s = Math.sin(ry), c = Math.cos(ry);
    block.push({ w: B, h, d, farbe: farben[(seed + k) % 4]!, x: x + (s * d) / 2, y: y + k * h, z: z + (c * d) / 2, ry, alt: 0.6 });
    stufen.push(...treppe(seed + k, x + s * vorn, z + c * vorn, B, h, ry, y + k * h, AUF));
  }
  return { block, stufen };
};
const laeufe = [lauf(2, 9.5, 10.95 + B / 2, 0, -Math.PI / 2), lauf(4, -7, 6.25 + B / 2, H1, Math.PI / 2), lauf(6, -7.2 - B / 2, 5.6, H2, Math.PI)];
const stufen = laeufe.flatMap((l) => l.stufen), dicke = [...waende, ...laeufe.flatMap((l) => l.block)];
export const hochstapelBuecher = [...dicke, ...stufen];
/** Weg hinauf für die Region: Fuß, Wendepunkte, Ankunft neben der Stufe der Rampe. x, Höhe, z im System der Rampe. */
export const AUFSTIEG = [[9.5 - LAUF - 0.6, 0, 11.8], [8.8, H1, 11.8], [8.8, H1, 9.3], [-7 + LAUF + 0.6, H1, 9.3], [-7 + LAUF + 0.6, H1, 7.1], [-6.3, H2, 7.1], [-10.2, H2, 7.1], [-10.2, H2, -6.2], [-8.05, H2, -6.2], [-8.05, H, 4.9], [-6, H, 5.3]] as const;

/** Leselampen, zur Wand gedreht */
const LAMPEN = [[5.9, H1, 9.9], [-3.4, H1, 9.9]] as const;

export const hochstapel: Model = terrasse('Hochstapel', dicke, {
  area: { x0: -11.4, x1: 9.9, z0: -7.2, z1: 13, top: H + 1.1 },
  // Die Broschüren bekommen nur je zwei Goldstriche: Von ihnen sieht man kaum mehr als die Kante.
  base: (g) => zeichne(g, stufen, buchForm),
  detail: (g) => {
    zeichne(g, stufen, (q, b) => { for (const s of [-1, 1]) feld(q, 0.05, b.h * 0.6, s * (b.w / 2 - 0.22), b.h / 2, b.d / 2 + woelbung(b.h) + 0.012, GOLD); });
    const f = EINBAND.weinrot, z1 = 10.55 + B + 0.3, x3 = -7.2 - B + 0.1;
    gelaender(g, [[9.5 - LAUF + 0.3, 0.33, z1], [9.5 - PODEST, H1, z1], [9.4, H1, z1], [9.4, H1, 6.6]], f, 2.4);
    gelaender(g, [[-7 + LAUF - 0.3, H1 + 0.33, 6.15 + B], [-7 + PODEST, H2, 6.15 + B], [-7.1, H2, 8.2], [-11, H2, 8.2], [-11, H2, -6.8], [-7.4, H2, -6.8]], f, 2.4);
    gelaender(g, [[x3, H2 + 0.33, 5.6 - LAUF + 0.3], [x3, H, 5.6 - PODEST], [x3, H, 5.5], [-7.3, H, 5.5]], f, 2.4);
    gelaender(g, [[-6.8, H1, 10.35], [-1.8, H1, 10.35], [7.6, H1, 10.35]], f, 2.4);
    for (const [x, y, z] of LAMPEN) g.at(x, y, z, Math.PI, () => leselampe(g, 0, 0, 0, EINBAND.weinrot));
  },
  lamps: LAMPEN.map(([x, y, z]) => { const l = leselicht(0, y, 0); return { ...l, x, z: z - l.z }; }),
});
