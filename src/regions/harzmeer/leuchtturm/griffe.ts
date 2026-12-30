import type { Griffe } from '../../contract.ts';
import { RUNDFLUG, TURMSPITZE, oben, quast } from './dienst.ts';

export const griffe: Griffe = {
  'ding:nebelhorn': {
    sekunden: 8, weit: 30,
    sagt: (w, { mal }) =>
      mal > 5 ? 'Tuuut! Die Möwen wissen es jetzt.' : mal > 2 ? 'Tuuut! Vor Schreck fliegen die Möwen einen Purzelbaum.' : mal > 1 ? 'Tuuut! Die Möwen drehen noch eine Runde.'
      : w.weather.kind === 'nebel' || w.weather.kind === 'sturm' ? 'Tuuut! Heute tutet es sowieso. Doppelt hält besser.' : 'Tuuut! Kein Nebel weit und breit. Nur Möwen.',
  },
  [TURMSPITZE]: {
    sekunden: 7, takt: { dauer: RUNDFLUG }, weit: 6,
    sagt: (w, { mal }) => {
      switch (oben(w)) {
        case 'flamme': return mal > 1 ? 'Noch höher geht sie nicht. Quast hält schon den Hut fest.' : 'Die Flamme macht sich groß und grüßt dich.';
        case 'quast': return mal > 2 ? 'Blink, blink, blink! Jetzt übt er für später.' : mal > 1 ? 'Blink, blink, blink! Du hast geklopft, er hat geantwortet.' : 'Blink, blink, blink! Da oben ist jemand. Ihm fehlt nur ein Streichholz.';
        case 'treppenhaus': return mal > 1 ? 'Blink! Drinnen ist es trocken und eng.' : 'Im Treppenhaus blinkt es. Bei Sturm grüßt Quast von drinnen.';
        case 'möwe': return mal > 1 ? 'Die Möwe schlägt mit den Flügeln. Sie bleibt im Dienst.' : quast(w)?.awake ? 'Quast ist noch unterwegs. Solange hat die Möwe Wache.' : 'Quast schläft. Solange hat die Möwe auf dem Löffel Wache.';
      }
    },
  },
};
