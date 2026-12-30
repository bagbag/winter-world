import type { Griffe } from '../../contract.ts';
import { dreh, zirkelstand, zirkelt } from './anschub.ts';
import { ZEICHENSTIFT, bild, stiftAt, stups, tut } from './bild.ts';
import { HOPP, JOINT, KLEBEBANDRAD, KNEE, ZIRKEL, ZIRKELGRIFF, leg, winkel } from './lage.ts';

export const griffe: Griffe = {
  [KLEBEBANDRAD]: {
    sekunden: 8, weit: 22,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Huiii! Gleich löst sich das Klebeband.' : mal % 3 === 2 ? 'Noch wilder! Alle Hände hoch!' : 'Hui! Alle Becher schaukeln.'),
  },
  // Auch er dreht in anschub.ts weiter, wenn der Griff schon ruht.
  [ZIRKELGRIFF]: {
    sekunden: 4, takt: { dauer: HOPP }, weit: 24, stets: dreh,
    wo: (w) => {
      const a = winkel(zirkelstand(w).teil), punkte = [[JOINT.x, JOINT.y], [JOINT.x, 22], [KNEE.x, 3], ...[0.25, 0.5, 0.75].flatMap((k) => [leg(k, false), leg(k, true)])];
      return punkte.map(([x, y]) => ({ x: ZIRKEL.x + Math.cos(a) * x!, y: y!, z: ZIRKEL.z - Math.sin(a) * x! }));
    },
    sagt: (w) => ({ zieht: 'Und rundherum! Diesmal wird er rund. Bestimmt.', radiert: 'Rundherum und weg damit! Er war nicht rund.', hüpft: 'Hoppla! Mitten in der Drehung hüpft er auch noch.' })[zirkelt(w)],
  },
  // Was er tut, läuft in bild.ts weiter, auch wenn der Griff längst ruht.
  [ZEICHENSTIFT]: {
    sekunden: 4, weit: 30, stets: stups,
    da: (w) => { const { ab, bis, wisch } = bild(w); return wisch || (ab > 0 && ab < 1) ? 'Der Stift radiert. Gleich ist Platz für ein neues Bild.' : bis > 0 && bis < 1 ? 'Der Stift malt. Tipp ihn an, dann malt er schneller!' : 'Der Stift wartet schon auf dich.'; },
    // Spitze, Mitte und Ende des schrägen Stifts, dazu der Wagen
    wo: (w) => { const { x, z } = stiftAt(bild(w)); return [[-0.8, 2], [-3.1, 7], [-5.7, 12.7], [-6.5, 1.5]].map(([dx, y]) => ({ x: x + dx!, y: y!, z })); },
    sagt: (w) => {
      const { was, eile } = tut(w);
      return eile > 1 ? 'Schneller geht es nicht. Die Spitze ist schon ganz warm.'
        : was === 'wischt' ? (eile ? 'Rubbel, rubbel! Gleich ist alles weg.' : 'Weg damit! Er hat schon eine bessere Idee.')
        : eile ? 'Hui! Jetzt malt er doppelt so schnell. Fast.' : 'Ritsch, ratsch! Er malt sofort los.';
    },
  },
};
