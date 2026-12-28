import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  places: [place('werkstatt', 'Geschenkefabrik', 'Eigenes Aggregat. Ein Stromausfall ist hier nur ein Gerücht.', 'geschenk', [-88, 5, 73], 1)],
  // Das Haus ist vorn offen, darum liegen die Tippstellen dicht vor den Dingen und auf ihrer Höhe
  things: [
    { kind: 'griff', id: 'ding:wunschrad', place: 'ort:werkstatt', name: 'Wunschrad', verb: 'Geschenk aussuchen', sign: 'geschenk', at: { x: -72.9, y: 12.5, z: 67.9 }, reach: 1.5, brass: true },
    { kind: 'griff', id: 'ding:farbtopf', place: 'ort:werkstatt', name: 'Farbtopf', verb: 'Farbe umrühren', sign: 'kugel', at: { x: -74.02, y: 11.3, z: 67.8 }, reach: 0.55, brass: true },
    { kind: 'griff', id: 'ding:dampfpfeife', place: 'ort:werkstatt', name: 'Dampfpfeife', verb: 'Dampfpfeife ziehen', sign: 'glocke', at: { x: -108.3, y: -1.35, z: 68.5 }, reach: 1, brass: true },
    { kind: 'griff', id: 'ding:kakaoglocke', place: 'ort:werkstatt', name: 'Kakaoglocke', verb: 'Zur Kakaopause läuten', sign: 'glocke', at: { x: -80, y: 4.05, z: 74.3 }, reach: 0.8, brass: true },
    { kind: 'griff', id: 'ding:werkskreisel', place: 'ort:werkstatt', name: 'Werkskreisel', verb: 'Kreisel anstoßen', sign: 'kugel', at: { x: -77.4, y: -4.1, z: 73.8 }, reach: 0.8, brass: false },
    { kind: 'griff', id: 'ding:krümelkiste', place: 'ort:werkstatt', name: 'Krümels Kiste', verb: 'Krümel einpacken', sign: 'geschenk', at: { x: -70.2, y: -4.6, z: 74.2 }, reach: 1.1, brass: false },
  ],
};
