import type { Content } from '../../contract.ts';
import { block, ebene, place, punkt, schraege } from '../ort.ts';
import { DRUCKPRESSE, STAND as S } from './masse.ts';
import { ganz } from '../../umriss.ts';

const an = (u: number, y: number, v: number) => { const [x, z] = punkt(S, u, v); return { x, y: S.y + y, z }; };
export const plan: Content = {
  // Die Redaktion ist Agathes Zuhause, die Liege steht neben dem Schreibtisch.
  houses: [{ key: 'redaktion', name: 'Redaktion', x: S.x - 6, z: S.z, ry: S.ry, w: 2, d: 5, floors: 1, style: 'holz', hue: 0.1, roof: 0.3, gable: false, role: 'wohn', shell: 'eigen' }],
  blocks: [
    // Halle unter dem Papierhut, Redaktion, Sockel mit der Laderampe
    block(S, [-4.7, 4.7, -3.6, 3.6], 9.7), block(S, [-8.6, -4.7, -2.8, 2.6], 4.2), block(S, [-9.15, 9.15, -4.3, 4.8], 0.45, false),
    // Briefkasten, Aushang mit Kisten
    block(S, [-7.1, -6.1, 5.6, 6.2], 2.2), block(S, [3.5, 5.4, 6, 6.6], 3.5), block(S, [5.85, 7.6, 5.7, 6.6], 0.7),
  ],
  decks: [ebene(S, [-9.15, 9.15, -4.3, 4.8], 0.45), ebene(S, [-2.5, 1.7, 4.8, 5.45], 0.22), schraege(S, [9.15, 11, 1.15, 2.85], 'x', 0.45, 0)],
  walk: {
    nodes: { vorplatz: punkt(S, -0.4, 7.6), presse: punkt(S, 0, 4.4), aushang: punkt(S, 4.6, 7.6), leserbriefe: punkt(S, -6.45, 7) },
    links: [{ a: 'kreuzung', b: 'vorplatz', mid: [[-236, -148.6], [-231, -154.5]] }, { a: 'vorplatz', b: 'presse' }, { a: 'presse', b: 'tür:redaktion', mid: [punkt(S, -3, 4.3), punkt(S, -5.9, 4.3)] },
      // Westlich um die Redaktion und hinter dem Papierlager entlang zum Hochstapel
      { a: 'vorplatz', b: 'hinterweg', mid: [[-232.2, -156.2], [-236.3, -157.6], [-236.5, -163], [-247, -165]] }, { a: 'vorplatz', b: 'aushang' }, { a: 'aushang', b: 'weidenweg' }, { a: 'vorplatz', b: 'leserbriefe' }],
  },
  // Vorn an der offenen Halle und am Papierhut, dazu die Botenglocke neben dem Aushang
  things: [{
    kind: 'griff', id: DRUCKPRESSE, place: 'ort:druckerei', name: 'Die Druckpresse', verb: 'Die Presse anwerfen', sign: 'brief', brass: false, reach: 1.7,
    at: an(-0.5, 2.6, 3.7), also: [an(-3, 2.2, 3.7), an(2, 2.2, 3.7), an(-0.5, 5.2, 3.7), an(-3, 4.4, 3.7), an(2.4, 4.4, 3.7), an(0, 7.6, 2.6), an(6.1, 2, 6.1)],
  }],
  places: [ganz(place('druckerei', 'Druckerei des Tischrand-Boten', 'Gedruckt wird, was stimmt. Oder was gut klingt.', 'brief', S, 4, 1, 28), [-234, -213], [0, 10.1], [-170, -158])],
};
