import type { Content } from '../../contract.ts';
import { at, deck, place, type Lage } from '../ort.ts';
import { AMTSWEG, LAGE, STEIG } from './masse.ts';

const { talstation: T, bergstation: B, werkstatt: W, huette: H, stuckbogen: G, quirlbrunnen: Q, spachtelturm: S, sackladen: L, klecks: K } = LAGE;
const block = (l: Lage, u: number, v: number, w: number, d: number, top: number, solid: boolean) => { const [x, z] = at(l, u, v); return { x, z, ry: l[3], w, d, top, solid }; };
/** Fünf Stufen, je 0,4 tief */
const stairs = (run: number): number => STEIG * (1 - Math.max(0, Math.floor(run / 0.4)) / 5);

/** Grundflächen zu den Bauwerken in index.ts. Die Trasse selbst liegt zwischen den Grundstücken und gehört der Region. */
export const plan: Content = {
  blocks: [
    block(T, 3.65, -5.3, 4.5, 10.2, STEIG, false), block(B, 3.65, 4.9, 4.5, 12.2, STEIG, false),
    block(W, 0, 0, 6.8, 5, 6, true), block(H, 0, 0, 10.8, 7.4, 8, true), block(H, 0, 6.2, 13.2, 5, 0.24, false),
    block(G, -3, 0, 1.6, 1.5, 4, true), block(G, 3, 0, 1.6, 1.5, 4, true),
    block(Q, 0, 0, 4.4, 4.4, 3, true), block(S, 0, 0, 3.6, 2.6, 12, true), block(L, 0, 0, 5.9, 4.1, 7, true), block(K, 0, 0, 3.6, 5.6, 1.5, true),
  ],
  decks: [
    deck(T, 1.4, 5.9, -10.4, -0.2, () => STEIG), deck(T, 3.2, 5.6, -0.3, 1.8, (_, v) => stairs(v + 0.2)),
    deck(B, 1.4, 5.9, -1.2, 11, () => STEIG), deck(B, 3.5, 5.7, -3.2, -1.1, (_, v) => stairs(-1.2 - v)),
    deck(H, -6.2, 6.2, 3.9, 8.3, () => 0.24), deck(H, -4.9, 4.9, -3.3, 3.6, () => 0.36),
  ],
  walk: {
    nodes: {
      brunnen: at(Q, 2.4, 2.9), laden: at(L, 1.35, 3.6), rutsche: at(K, 0, 5.4), turm: at(S, 0, 3.4), werkstatt: at(W, 0, 4.2),
      'tal-treppe': at(T, 4.4, 2.3), 'tal-steig': at(T, 4.4, -3.5), 'berg-treppe': [AMTSWEG[0]![0], AMTSWEG[0]![2]], 'berg-steig': at(B, 4.6, 1.5), huette: at(H, 0, 8.9), terrasse: at(H, 0.9, 7.9),
    },
    links: [
      { a: 'dorfplatz', b: 'brunnen' }, { a: 'dorfplatz', b: 'laden' }, { a: 'brunnen', b: 'rutsche' }, { a: 'dorfplatz', b: 'turm', mid: [[26, -125.6], [24.2, -129.4]] },
      // durch den Stuckbogen zum Ring
      { a: 'dorfplatz', b: 'ring-süd', mid: [[35.2, -134], [G[0], -139.8], [G[0], -144.2]] },
      { a: 'ring-nord', b: 'tal-treppe' }, { a: 'tal-treppe', b: 'tal-steig', mid: [at(T, 4.4, -0.2)] }, { a: 'ring-nord', b: 'werkstatt' },
      { a: 'berg-steig', b: 'berg-treppe', mid: [at(B, 4.6, -1.2)] }, { a: 'berg-treppe', b: 'treppenfuß', mid: AMTSWEG.slice(1, -1).map(([x, , z]) => [x, z] as const) },
      { a: 'huette', b: 'terrasse' },
    ],
  },
  places: [
    place('reissverschlussbahn', 'Reißverschlussbahn', 'Hinauf geht es auf. Hinter Haken geht es wieder zu.', 'berg', [T[0] + 1.4, T[1] + 4, T[2] - 5], 1),
    place('oberputz', 'Oberputz', 'Sechs Sorten Weiß im Laden, alle vorrätig.', 'stadt', [Q[0], Q[1] + 2, Q[2]], 1, 38),
    place('dicke-schicht', 'Schutzhütte Zur Dicken Schicht', 'Die Torte wird hier waagerecht geschnitten.', 'haus', [H[0], H[1] + 3, H[2]], 2, 26),
    place('bergstation', 'Bergstation', 'Bitte nicht zuziehen.', 'berg', [B[0] - 1, B[1] + 3, B[2]], 2, 26),
  ],
};
