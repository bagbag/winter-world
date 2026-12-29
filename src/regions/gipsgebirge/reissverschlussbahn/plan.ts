import { KLAPPE } from '../../../world/fundstuecke.ts';
import type { Content, HousePlan } from '../../contract.ts';
import { at, deck, place, type Lage } from '../ort.ts';
import { AMTSWEG, BECHER, BERGWEG, LAGE, STEIG } from './masse.ts';
import { ganz } from '../../umriss.ts';

const { talstation: T, bergstation: B, werkstatt: W, huette: H, stuckbogen: G, quirlbrunnen: Q, spachtelturm: S, sackladen: L, klecks: K } = LAGE;
const block = (l: Lage, u: number, v: number, w: number, d: number, top: number, solid: boolean) => { const [x, z] = at(l, u, v); return { x, z, ry: l[3], w, d, top, solid }; };
/** Schon gebaute Häuser, in denen jemand wohnt. `v` rückt die Haustür an die Schwelle. */
const wohnung = (key: string, name: string, l: Lage, w: number, d: number): HousePlan => ({ key, name, x: l[0], z: l[2], ry: l[3], w, d, floors: 1, style: 'putz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' });
/** Fünf Stufen, je 0,4 tief */
const stairs = (run: number): number => STEIG * (1 - Math.max(0, Math.floor(run / 0.4)) / 5);

/** Grundflächen zu den Bauwerken in index.ts. Die Trasse selbst liegt zwischen den Grundstücken und gehört der Region. */
export const plan: Content = {
  houses: [wohnung('werkstatt', 'Hakens Werkstatt', W, 6.8, 5), wohnung('huette', 'Schutzhütte Zur Dicken Schicht', H, 10.8, 7.4), wohnung('sackladen', 'Kaufladen Zum Sack', L, 5.9, 4.1)],
  blocks: [
    block(T, 3.65, -5.3, 4.5, 10.2, STEIG, false), block(B, 3.65, 4.9, 4.5, 12.2, STEIG, false),
    // Der Gipsbecher über der Talstation, unten breiter. Darunter ist frei.
    ...([[2, 2.4], [1.5, 5.3]] as const).map(([k, top]) => ({ x: T[0] + BECHER.x, z: T[2] + BECHER.z, ry: 0, w: BECHER.r * k, d: BECHER.r * k, base: T[1] + BECHER.y, top, solid: false })),
    block(W, 0, 0, 6.8, 5, 6, true), block(H, 0, 0, 10.8, 7.4, 8, true), block(H, 0, 6.2, 13.2, 5, 0.24, false),
    block(G, -3, 0, 1.6, 1.5, 4, true), block(G, 3, 0, 1.6, 1.5, 4, true),
    block(Q, 0, 0, 4.4, 4.4, 3, true), block(S, 0, 0, 3.6, 2.6, 12, true), block(L, 0, 0, 5.9, 4.1, 7, true), block(K, 0, 0, 3.6, 5.6, 1.5, true),
  ],
  decks: [
    deck(T, 1.4, 5.9, -10.4, -0.2, () => STEIG), deck(T, 3.2, 5.6, -0.3, 1.8, (_, v) => stairs(v + 0.2)),
    deck(B, 1.4, 5.9, -1.2, 11, () => STEIG), deck(B, 3.5, 5.7, -3.2, -1.1, (_, v) => stairs(-1.2 - v)),
    deck(H, -6.2, 6.2, 3.7, 8.4, () => 0.24), deck(H, -4.9, 4.9, -3.3, 3.7, () => 0.36), deck(H, -2.3, -0.1, 8.4, 9.1, () => 0.12),
    deck(W, -3.2, 3.2, -2.2, 3.4, () => 0.14),
  ],
  walk: {
    nodes: {
      brunnen: at(Q, 2.4, 2.9), laden: at(L, 0, 3.6), rutsche: at(K, 0, 5.4), turm: at(S, 0, 3.4), werkstatt: at(W, 0, 4.2),
      'tal-treppe': at(T, 4.4, 2.3), 'tal-steig': at(T, 4.4, -3.5), 'berg-treppe': [AMTSWEG[0]![0], AMTSWEG[0]![2]], 'berg-steig': at(B, 4.6, 1.5), huette: at(H, -1.2, 9.7), terrasse: at(H, -0.3, 7.85),
    },
    links: [
      { a: 'dorfplatz', b: 'brunnen' }, { a: 'dorfplatz', b: 'laden' }, { a: 'brunnen', b: 'rutsche' }, { a: 'dorfplatz', b: 'turm', mid: [[26, -125.2], [24, -125.8], [23.6, -128.6]] },
      // durch den Stuckbogen zum Ring
      { a: 'torgasse', b: 'ring-süd', mid: [[G[0], -139.8], [G[0], -144.2]] },
      { a: 'ring-nord', b: 'tal-treppe' }, { a: 'tal-treppe', b: 'tal-steig', mid: [at(T, 4.4, -0.2)] }, { a: 'ring-nord', b: 'werkstatt' }, { a: 'tal-treppe', b: 'bergtor', mid: [[49.4, -154.6]] },
      { a: 'berg-steig', b: 'berg-treppe', mid: [at(B, 4.6, -1.2)] }, { a: 'berg-treppe', b: 'treppenfuß', mid: AMTSWEG.slice(1, -1).map(([x, , z]) => [x, z] as const) },
      { a: 'huette', b: 'terrasse', mid: [at(H, -1.2, 8.3)] }, { a: 'terrasse', b: 'tür:huette', mid: [at(H, 0.95, 7.6), at(H, 0.95, 4.6)] },
      // Von der Hütte rechts um die Terrasse, dann oberhalb der Strecke hinüber, hinter dem Prellbock der Bergstation herum
      { a: 'huette', b: 'bergweg', mid: [at(H, 7.4, 9.6), at(H, 7.8, 0), at(H, 7.4, -5), ...BERGWEG] }, { a: 'bergweg', b: 'berg-treppe', mid: [[10.3, -193.5]] },
      { a: 'werkstatt', b: 'tür:werkstatt' }, { a: 'laden', b: 'tür:sackladen' },
    ],
  },
  // Hinten am Tisch, wo der Berg offen ist. Das Bild dazu steht in view/table/carcass.ts, denn dort ist schon das Zimmer.
  // Aus der Nähe rutscht die Klappe aus dem Bild, dann zählen auch Zeitung und Kruste darüber.
  things: [{ kind: 'griff', id: 'ding:bergklappe', place: 'ort:reissverschlussbahn', name: 'Klappe im Berg', verb: 'An den Berg klopfen', sign: 'berg', at: { x: KLAPPE.x, y: KLAPPE.y, z: KLAPPE.z - 0.5 }, also: [9, 16, 20].map((y) => ({ x: KLAPPE.x, y, z: KLAPPE.z - 1.4 })), reach: 5, brass: false }, {
    kind: 'griff', id: 'ding:quirlbrunnen', place: 'ort:oberputz', name: 'Quirlbrunnen', verb: 'Quirl anstupsen', sign: 'berg', brass: false, reach: 2.6,
    // Oben der Quirl, ringsum der Becher. Die Stellen liegen vor seiner eckigen Grundfläche, sonst gelten sie als verdeckt; über den Bänken höher als die Köpfe, damit winken kann, wer dort sitzt.
    at: { x: Q[0], y: Q[1] + 3.6, z: Q[2] },
    also: [{ x: Q[0], y: Q[1] + 5.6, z: Q[2] }, ...[-1, 0, 1].flatMap((u) => [-1, 0, 1].filter((v) => u || v).map((v) => ({ x: Q[0] + u * 2.6, y: Q[1] + (u && v ? 2.2 : 1.2), z: Q[2] + v * 2.6 })))],
  }],
  places: [
    ganz(place('reissverschlussbahn', 'Reißverschlussbahn', 'Hinauf geht es auf. Hinter Haken geht es wieder zu.', 'berg', [T[0] + 1.4, T[1] + 4, T[2] - 5], 1), [26.3, 49.5], [7.1, 18.8], [-167.3, -153.3]),
    ganz(place('oberputz', 'Oberputz', 'Sechs Sorten Weiß im Laden, alle vorrätig.', 'stadt', [Q[0], Q[1] + 2, Q[2]], 1, 38), [14, 44], [7.4, 21.7], [-143, -122]),
    ganz(place('dicke-schicht', 'Schutzhütte Zur Dicken Schicht', 'Die Torte wird hier waagerecht geschnitten.', 'haus', [H[0], H[1] + 3, H[2]], 2, 26), [-47.2, -31], [25.5, 34.8], [-185.7, -169.6]),
    ganz(place('bergstation', 'Bergstation', 'Bitte nicht zuziehen.', 'berg', [B[0] - 1, B[1] + 3, B[2]], 2, 26), [-6.1, 8.2], [37.5, 46.8], [-198.4, -187.9]),
  ],
};
