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
  { title: 'Berg mit Kabel', text: 'Der höchste Gipfel ist aus Salz. Abends geht er an.', sign: 'berg', hour: 17.6, view: [86, -205, 0.2, 0.3, 78] },
  { title: 'Abendbrot am Seil', text: 'Quast bleibt oben im Leuchtturm. Sein Abendbrot fährt allein hinauf.', sign: 'leuchtturm', hour: 17.25, view: [124, 196, -0.3, 0.28, 48] },
  { title: 'Nachtschicht', text: 'Vom Wunschzettel zum Päckchen, und alle fassen mit an.', sign: 'geschenk', shot: 'werkstatt-band' },
  { title: 'Wo ist die Tür?', text: 'Nachts dreht sich das Spulenhaus. Wer hineinwill, wartet, bis die Tür vorbeikommt.', sign: 'haus', hour: 21, view: [215, 20, 0.35, 0.32, 44] },
  { title: 'Vierzehn', text: 'Schäfer Zwirn zählt seine Schafe. Bis zum Ende kommt er selten.', sign: 'garn', hour: 13, view: [-260, 174, 0.3, 0.42, 48] },
  { title: 'Guter Flug', text: 'Diese Rampe zielt genau. Getroffen wird jedes Mal das Dach daneben.', sign: 'brief', hour: 16.8, view: [-245, -185, 0.3, 0.45, 36] },
  { title: 'Nicht rund genug', text: 'Den ganzen Tag zieht der große Zirkel einen Kreis. Abends radiert er ihn wieder aus.', sign: 'zwinge', hour: 18.6, view: [314, 108, 0.3, 0.36, 62] },
  { title: 'Lichterkinder', text: 'Zehn Laternen, ein Lied, ungefähr.', sign: 'laterne', hour: 17.8, event: 'laternen', view: [-19, -10, 0.1, 0.55, 30] },
  { title: 'So groß wie ein Haus', text: 'Ein einziges Teelicht wärmt das ganze Tal. Das Feuer schläft nie.', sign: 'flamme', hour: 22.5, view: [308, -178, 0.1, 0.32, 66] },
  { title: 'Auf leisen Pfoten', text: 'Folge den Spuren bis zum Bratwurststand.', sign: 'wurst', hour: 22.7, person: 'Der Fuchs' },
  { title: 'Oben', text: 'Ein Dorf ohne Straße. Wer hinauf will, schwebt.', sign: 'gondel', hour: 17.4, shot: 'bergdorf' },
  { title: 'Einmal gehobelt', text: 'Erna hat einmal gehobelt und nicht abgesetzt. Heute rutscht man darauf.', sign: 'säge', hour: 14, view: [-286, 7, 0.3, 0.38, 56] },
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
