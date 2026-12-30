import { an, between, dabei, dolly, fahrt, folge, nurBei, nurMit, type Shot } from '../shots.ts';
import { ALLEE, BLAESEREI, SCHMIEDE } from './lage.ts';

const LATERNEN = 'glutwinkel/glasblaeserei:laternen';
const schmiede = an(SCHMIEDE), topf = an(BLAESEREI);

export const shots: readonly Shot[] = [
  // Der umgedrehte Blumentopf raucht hinter den Dächern hervor, nachts glüht er.
  dolly('glut-fern', 17, [246, 36, -92], [262, 31, -88], [304, 9, -172], [306, 9, -174], (w) => (between(w, 17, 7) ? 1.6 : 1), { auftakt: true, about: 'region:glutwinkel', ap: 0.3 }),
  // Kommt um fünf die Katze, läuft Öse danach zur Sicherung.
  dolly('glut-schmiede', 17, schmiede(3.2, 3, 12.5), schmiede(-0.6, 2.5, 10), schmiede(0, 1.7, 0.3), schmiede(0.2, 1.5, 0.4), nurMit('glutwinkel/grosser-ofen:amboss', 2.4, undefined, (w) => !between(w, 16.1, 18.2)), { free: true, about: 'person:schmiedin-öse' }),
  // Nachts leuchtet nur das Glutloch in den Topf.
  dolly('glut-blaeserei', 20, topf(1, 2.8, 11), topf(-1.4, 2.2, 8.2), topf(-1.1, 1.8, 0.6), topf(-1.6, 1.6, 1.4), nurMit('glutwinkel/glasblaeserei:pfeife', 2.6, undefined, (w) => between(w, 16, 22)), { free: true, about: 'person:glasbläserin-perle', erste: 2, hochkant: fahrt(topf(-0.4, 2.8, 11), topf(-2.4, 2.2, 8.4), topf(-2.4, 1.9, 1.4), topf(-2.6, 1.7, 1.8)) }),
  // Quecksilber klettert zum Ablesen den Turm hinauf.
  folge('glut-thermometer', 18, 'glutwinkel/grosser-ofen:nullpunkt', [-9, 4, 17], [-5, 2, 15], 2, { about: 'person:ableserin-quecksilber' }),
  // Von der Seite hängt immer eine Kugel vor ihr. Mitten in der Allee entlang schaut man zwischen beiden Reihen hindurch, in gleicher Höhe, ob sie oben steht oder unten.
  { ...folge('glut-laternen', 16, LATERNEN, [0, 0, 0], [0, 0, 0], 1.8, { about: 'person:laternenputzerin-blank', erste: 2, free: true }), frame: (u, w, p, l) => {
    const [who] = dabei(w, LATERNEN), x = who?.x ?? ALLEE.x, y = who ? who.y - who.lift : ALLEE.y;
    p.set(x + 6 - 0.8 * u, y + 2.6 - 0.2 * u, ALLEE.z);
    l.set(x, y + 1.5, who?.z ?? ALLEE.z);
  } },
  dolly('glut-packen', 16, [328, 5, -104], [322, 3.6, -106], [321, 1.2, -117], [320, 1.2, -117], nurMit('glutwinkel/glasblaeserei:packen', 1.6), { about: 'person:packer-watte', hochkant: fahrt([325, 5.6, -97], [320, 4.4, -99], [319.4, 1.2, -117], [319, 1.2, -117]) }),
  dolly('glut-kugel', 17, topf(5, 4, 17), topf(2, 3, 13.5), topf(0, 2, 0), topf(0, 2, 0), () => 1, { free: true, about: 'ort:bläserei', zeigt: ['ding:glaskugel'] }),
  // Unter der Glasglocke ist immer Frühling. „Bitte nicht wecken“ steht daran, darum bleibt es beim Schauen.
  dolly('glut-fruehling', 11, [274, 4.9, -101], [271, 4.2, -103], [268, 4, -121], [268, 4, -121], () => 0.3, { about: 'ort:frühlingsglocke' }),
  dolly('glut-ofen', 18, [280, 11, -122], [286, 9, -130], [306, 9, -178], [307, 11, -178], () => 1, { about: 'ort:ofen', zeigt: ['ding:blasebalg'] }),
  // Klingelt es, fahren alle Mäntel einmal im Kreis. Ohne Leute davor steht da nur ein Schrank mit einer leeren Theke.
  dolly('glut-garderobe', 17, [225, 5.2, -99], [222.5, 4.2, -103], [219.6, 3, -118.5], [219.6, 3, -118.5], nurBei(219.6, -117, 6, 1), { about: null, zeigt: ['ding:garderobenglocke'] }),
];
