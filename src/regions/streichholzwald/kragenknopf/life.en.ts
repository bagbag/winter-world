import { type Texte } from '../../../sprache/index.ts';

export default {
  // Umlademeister Stapel
  'Gelb zu Gelb': 'Yellow to yellow',
  'Blau zu Blau': 'Blue to blue',
  'Rosa zu Rosa': 'Pink to pink',
  'trägt {0}': (w) => `carrying ${w.toLowerCase()}`,
  'legt {0}. Wohin es soll, steht auf der Rückseite': (w) => `adding ${w.toLowerCase()}. Where it’s meant to go is written on the back`,
  'sucht das nächste Stück nach der Farbe aus, nicht nach dem Ziel': 'choosing the next one by its colour, not by where it’s going',
  'tritt zurück und sieht, dass es schief ist': 'stepping back and seeing that it’s crooked',
  'rückt es gerade': 'putting it straight',
  'holt das nächste Stück': 'fetching the next one',
  'fängt an': 'getting started',
  'macht weiter': 'carrying on',
  'schläft, die Socken nach Farben sortiert': 'asleep, socks sorted by colour',
  'sieht die Palette durch': 'looking through the pallet',
  // Lehrling Fädchen
  'hat gerade nichts zu tun': 'nothing to do just now',
  'fegt Fadenreste zusammen. Rot zu Rot': 'sweeping up bits of thread. Red to red',
  // Für alle
  'sitzt auf der Wartebank und wartet auf nichts Bestimmtes': 'sitting on the waiting bench, waiting for nothing in particular',
  'hält einen Platz für Herrn Eilig frei. Vorsorglich': 'keeping a seat for Mr Scurry. Just in case',
  'schaut das Gleis entlang, bis es um die Kurve ist': 'watching the track until it goes round the bend',
  'legt das Ohr in den Wind. Kein Zug. Vielleicht doch': 'listening to the wind. No train. Or is it?',
} satisfies Texte;
