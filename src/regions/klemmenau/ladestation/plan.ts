import type { Content } from '../../contract.ts';
import { PLATINE, klotz, ort, rechteck } from '../lage.ts';
import { BETT, BODEN, D, DICK, H, HEBEL, HEBEL_H, LAGE, P, ROLLER, SAEULEN, STUEHLE, TAFEL, TOR, TRESEN, W, WAGEN } from './masse.ts';
import { ganz } from '../../umriss.ts';

const [hx, hz] = P(HEBEL[0], HEBEL[1] + 0.25), [wx, wz] = P(WAGEN.u, WAGEN.v), [rx, rz] = P(ROLLER.u, ROLLER.v), pfeiler = W / 2 - TOR;
export const plan: Content = {
  blocks: [
    // Die Stube ist vorn offen. Fest sind Rückwand, Seiten und die Pfeiler neben dem Tor.
    { ...klotz(LAGE, 0, 0, W, D, H), solid: false }, klotz(LAGE, 0, (DICK - D) / 2, W, DICK, H), ...[-1, 1].flatMap((s) => [klotz(LAGE, s * (W - DICK) / 2, 0, DICK, D, H), klotz(LAGE, s * (W - pfeiler) / 2, (D - DICK) / 2, pfeiler, DICK, H)]),
    klotz(LAGE, ...TRESEN, 1.5, 0.5, 0.85), klotz(LAGE, ...BETT, 2, 0.9, 2.4), klotz({ x: wx, z: wz, ry: LAGE.ry + WAGEN.ry }, 0, 0, 1.6, 3, 1.6),
    klotz({ x: rx, z: rz, ry: LAGE.ry + ROLLER.ry }, 0.35, 0, 1.3, 1.6, 1.1),
    ...SAEULEN.map(([u, v]) => klotz(LAGE, u, v, 0.4, 0.3, 2.3)), ...STUEHLE.map(([u, v]) => ({ ...klotz(LAGE, u, v, 0.8, 1.2, 1), solid: false })), klotz(LAGE, ...TAFEL, 1.3, 0.4, 1.5),
  ],
  decks: [{ area: rechteck(LAGE, 0, 0.1, W - 2 * DICK, D - DICK), height: () => PLATINE + BODEN }],
  walk: { nodes: { hof: P(1, 5) }, links: [{ a: 'hof', b: 'werktor', mid: [P(8, 4.2), [185, -0.6], [205, -1.8], [226, -2.6]] }] },
  things: [{ kind: 'griff', id: 'ding:ladehebel', place: 'ort:ladestation', name: 'Ladehebel', verb: 'Volle Ladung geben', sign: 'blitz', at: { x: hx, y: PLATINE + HEBEL_H + 0.2, z: hz }, reach: 1.3, brass: true }],
  places: [ganz(ort('ladestation', 'Ladestation an der Landstraße', 'Hier lädt alles auf, was müde ist. Autos auch.', 'blitz', [LAGE.x, LAGE.z], 2.5, 1, 20), [157, 171], [1.4, 8], [-7.2, 3.8])],
};
