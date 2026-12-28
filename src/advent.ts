import type { EventName } from './sim/events.ts';
import type { WeatherKind } from './sim/weather.ts';
import type { Sign } from './contract.ts';
import { VORN } from './world/fundstuecke.ts';

export type Door = {
  title: string; text: string; sign: Sign; hour?: number; weather?: WeatherKind; event?: EventName; grace?: boolean;
  /** Filmeinstellung, Figur oder fester Blick: x, z, Drehung, Neigung, Abstand */
  shot?: string; person?: string; view?: readonly [number, number, number, number, number];
};

export const DOORS: Door[] = [
  { title: 'Der Erste', text: 'Bäcker Krume macht Licht, wenn alle anderen noch schlafen.', sign: 'brot', hour: 3.6, view: [-2, 22.5, Math.PI, 0.3, 17] },
  { title: 'Das Große Ding', text: 'Niemand weiß, wer es verloren hat. Seither gibt es Führungen.', sign: 'pinzette', hour: 11.5, shot: 'pinzette' },
  { title: 'Knapp', text: 'Herr Eilig ist gleich unterwegs. Der Zug auch.', sign: 'zug', hour: 9, person: 'Herr Eilig' },
  { title: 'Ein neuer Stern', text: 'Astronomin Lupe hat etwas Großes entdeckt. Es bist du.', sign: 'stern', hour: 19.5, weather: 'klar', shot: 'sternwarte' },
  { title: 'Kleine Welt', text: 'Im Modellbauklub steht eine Anlage. Kommt sie dir bekannt vor?', sign: 'haus', hour: 18, shot: 'klub' },
  { title: 'Frau Holle', text: 'Schnee, bis die Pflüge ausrücken.', sign: 'berg', hour: 14, weather: 'schnee', shot: 'panorama' },
  { title: 'Geduld', text: 'Eisangler Ansgar hat noch nie etwas gefangen. Darum geht es nicht.', sign: 'eis', hour: 17, view: [61.4, 38.8, -0.7, 0.35, 12] },
  { title: 'Nachtschicht', text: 'Vom Wunschzettel zum Päckchen, und alle fassen mit an.', sign: 'geschenk', shot: 'werkstatt-band' },
  { title: 'Rundherum', text: 'Sechs Pferde, die nie ankommen und nie müde werden.', sign: 'kurbel', hour: 18.4, view: [-19.6, 5, -0.6, 0.35, 13] },
  { title: 'Stille Gäste', text: 'Im Westwald grasen Rehe. Sie hören den Fuchs vor dir.', sign: 'tanne', hour: 8.4, view: [-67, 34.6, 0.6, 0.3, 14] },
  { title: 'Verschluckt', text: 'Der Nebel nimmt die Stadt und gibt sie später zurück.', sign: 'kirche', hour: 7.4, weather: 'nebel', shot: 'panorama-tief' },
  { title: 'Wünsch dir was', text: 'Gut hinschauen, sie wartet nicht.', sign: 'stern', hour: 21, weather: 'klar', event: 'sternschnuppe', view: [-10, 6, 0, 0.09, 110] },
  { title: 'Lichterkinder', text: 'Zehn Laternen, ein Lied, ungefähr.', sign: 'laterne', hour: 17.8, event: 'laternen', view: [-19, -10, 0.1, 0.55, 30] },
  { title: 'Luftpost', text: 'Zwei Herren im Korb, keiner hat eine Karte dabei.', sign: 'gondel', hour: 10.5, weather: 'klar', view: [-60, 10, 0.25, 0.12, 85] },
  { title: 'Auf leisen Pfoten', text: 'Folge den Spuren bis zum Bratwurststand.', sign: 'wurst', hour: 22.7, person: 'Der Fuchs' },
  { title: 'Oben', text: 'Ein Dorf ohne Straße. Wer hinauf will, schwebt.', sign: 'gondel', hour: 17.4, shot: 'bergdorf' },
  { title: 'Zimmerdecke', text: 'Jemand hat dort oben Leuchtsterne geklebt. Verbinde sie.', sign: 'stern', hour: 0.4, weather: 'klar', view: [0, -30, 0, 0.02, 100] },
  { title: 'Liegen geblieben', text: 'Pinsel, Farbe, ein angebissener Keks. Der Erbauer kommt sicher gleich wieder.', sign: 'schild', hour: 12, view: [57, VORN, 0.1, 0.35, 64] },
  { title: 'Grünes Leuchten', text: 'Der Klub sagt: LEDs. Der Himmel sagt nichts.', sign: 'wetter', hour: 23, weather: 'klar', event: 'polarlicht', shot: 'polarlicht' },
  { title: 'Hoher Besuch', text: 'Bitte Ruhe bewahren und das Schaltpult im Auge behalten.', sign: 'hebel', hour: 19, weather: 'klar', event: 'katze', shot: 'katze' },
  { title: 'Unter dem Eis', text: 'Nur zwischen eins und vier. Nur, wenn man leise ist.', sign: 'eis', hour: 1.6, weather: 'klar', view: [78, 34, 0.1, 0.72, 44] },
  { title: 'Ah und Oh', text: 'Feuerwerk über dem Markt, extra langsam.', sign: 'kugel', hour: 21.8, weather: 'klar', event: 'feuerwerk', shot: 'feuerwerk' },
  { title: 'Ohne Kennzeichen', text: 'Ein Gefährt mit Glöckchen. Die Flugsicherung schaut weg.', sign: 'geschenk', hour: 23.4, weather: 'klar', event: 'schlitten', shot: 'schlitten' },
  { title: 'Das Wunder am Gleis', text: 'Heute wartet der Zug.', sign: 'zug', hour: 16.5, weather: 'schnee', grace: true, person: 'Herr Eilig' },
];
/** Im Dezember öffnet sich jeden Tag eine Tür, sonst sind alle offen. */
export const doorOpen = (n: number, now = new Date()): boolean => now.getMonth() !== 11 || now.getDate() >= n;
