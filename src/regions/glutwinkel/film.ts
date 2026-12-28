import { an, between, dolly, folge, nurMit, orbit, type Shot } from '../shots.ts';
import { BLAESEREI, SCHMIEDE } from './lage.ts';

const schmiede = an(SCHMIEDE), topf = an(BLAESEREI);

export const shots: readonly Shot[] = [
  // Der umgedrehte Blumentopf raucht hinter den Dächern hervor, nachts glüht er.
  dolly('glut-fern', 17, [246, 36, -92], [262, 31, -88], [304, 9, -172], [306, 9, -174], (w) => (between(w, 17, 7) ? 1.6 : 1), { auftakt: true, about: 'region:glutwinkel', ap: 0.3 }),
  dolly('glut-schmiede', 17, schmiede(3.2, 3, 12.5), schmiede(-0.6, 2.5, 10), schmiede(0, 1.7, 0.3), schmiede(0.2, 1.5, 0.4), nurMit('glutwinkel/grosser-ofen:amboss', 2.4), { free: true, about: 'person:schmiedin-öse' }),
  // Nachts leuchtet nur das Glutloch in den Topf.
  dolly('glut-blaeserei', 20, topf(3, 3.2, 14.5), topf(-1.4, 2.6, 11), topf(-0.4, 2, 0.6), topf(-1.2, 1.7, 1.4), nurMit('glutwinkel/glasblaeserei:pfeife', 2.6, (w) => between(w, 16, 23)), { free: true, about: 'person:glasbläserin-perle' }),
  orbit('glut-blasebalg', 17, [281.5, 2.4, -188.5], 14, 6, 4.4, -1.1, -0.5, nurMit('glutwinkel/grosser-ofen:zugseil', 0.8), { about: 'person:balgzieher-schnauf' }),
  // Quecksilber klettert zum Ablesen den Turm hinauf.
  folge('glut-thermometer', 18, 'glutwinkel/grosser-ofen:nullpunkt', [-9, 4, 17], [-5, 2, 15], 2, { about: 'person:ableserin-quecksilber' }),
  folge('glut-laternen', 16, 'glutwinkel/glasblaeserei:laternen', [5, 1.5, 9], [2, 1.2, 7.5], 1.8, { about: 'person:laternenputzerin-blank' }),
  dolly('glut-packen', 16, [328, 5, -104], [322, 3.6, -106], [321, 1.2, -117], [320, 1.2, -117], nurMit('glutwinkel/glasblaeserei:packen', 1.6), { about: 'person:packer-watte' }),
  // Unter der Glasglocke ist immer Frühling.
  dolly('glut-fruehling', 17, [277, 5.5, -99], [271, 4.2, -103], [268, 4, -121], [268, 4, -121], () => 1.2, { about: 'ort:frühlingsglocke' }),
  dolly('glut-ofen', 18, [280, 11, -122], [286, 9, -130], [306, 9, -178], [307, 11, -178], () => 1, { about: 'ort:ofen' }),
];
