import type { Texte } from '../../../sprache/index.ts';

/** Das Wetter steht in der Schilderform im Wörterbuch, im Satz braucht es sie klein: „snow“, aber „a storm“. */
const imSatz = (wetter: string): string => (wetter === 'Storm' ? 'a storm' : wetter.toLowerCase());

export default {
  'Sonne': 'Sun',

  /* ------------------------------------------------------------- Auf der Messrunde */
  'liest die Messhütte ab': 'reading the instruments',
  'liest die Messhütte ab und schreibt mit. Auf drei Stellen genau': 'reading the instruments and writing it all down, to three decimal places',
  'geht die Messrunde': 'doing the measuring round',
  'misst alles noch einmal': 'measuring everything all over again',
  'zählt die Umdrehungen des Windmessers. Bei hundert verzählt sie sich nie': 'counting the turns of the wind gauge. At one hundred she has never been wrong',
  'klopft ans Barometer. Es klopft nicht zurück': 'tapping the barometer. It doesn’t tap back',
  'prüft die Winde vom Ballon': 'checking the balloon’s winch',
  'vergleicht „Jetzt“ mit jetzt': 'comparing “Now” with now',

  /* ---------------------------------------------------------------- Die Vorhersage */
  'schreibt die Werte ab': 'copying out the figures',
  'schreibt die Vorhersage': 'writing the forecast',
  'tippt die Vorhersage. Sie ist sehr genau': 'typing the forecast. It’s very precise',
  'verdächtigt schriftlich das Große Auge': 'accusing the Big Eye, in writing',
  'klappt die Vorhersage um': 'flipping over the forecast',
  'wartet, bis „Nachher“ umklappt': 'waiting for “Later” to flip over',
  'ruft ins Tal: „Morgen {0}!“ {1}': (w, rest) => `calling down the valley: “Tomorrow, ${imSatz(w)}!” ${rest}`,
  'Heute auch, das macht sie misstrauisch': 'Same as today, which makes her suspicious',
  'Es ist gerade {0}': (w) => `What we have right now is ${imSatz(w)}`,
  'Das Wetteramt sagte {0} voraus, und es kam {1}. Wetterwartin Siebeck prüft, wie das passieren konnte.': (a, b) => `The Sky Office forecast ${imSatz(a)}, and what came was ${imSatz(b)}. Weatherkeeper Sieve is looking into how that could have happened.`,
  'Das Wetteramt sagte {0} voraus. Es kam {1}. Die Messung war einwandfrei.': (a, b) => `The Sky Office forecast ${imSatz(a)}. What came was ${imSatz(b)}. There was nothing wrong with the measuring.`,
  'führt die Strichliste': 'keeping score',
  'macht links einen Strich. Links stehen wenige': 'chalking one up on the left. There aren’t many on the left',
  'macht rechts einen Strich. Rechts wird der Platz knapp': 'chalking one up on the right. The right is running out of room',

  /* ------------------------------------------------------------ Suppe, Sieb, Feierabend */
  'räumt das Sieb': 'clearing the sieve',
  'kurbelt das Sieb frei. Unten hält man das für Wetter': 'cranking the snow off the sieve. Down below they think it’s weather',
  'zieht den Suppenkorb herauf': 'pulling up the soup basket',
  'isst Hakens Suppe. Windstärke null': 'eating Clasp’s soup. Wind speed: zero',
  'schaut nach Süden': 'looking south',
  'schaut nach Süden. Irgendwer dort dreht am Wetter': 'looking south. Somebody down there is fiddling with the weather',
  'sucht am Himmel das Große Auge': 'searching the sky for the Big Eye',
  'schläft. Der Hahn hat Dienst': 'asleep. The weathercock is on duty',

  /* ------------------------------------------------------------------------ Besuch */
  'liest die Vorhersage und zieht vorsichtshalber das Gegenteil an': 'reading the forecast and dressing for the opposite, to be on the safe side',
  'vergleicht die Vorhersage mit dem Himmel': 'comparing the forecast with the sky',
  'schaut bis zum Tischrand': 'looking all the way to the edge of the table',
  'zeigt auf die Stadt. Sie liegt genau dort, wo man sie vermutet hat': 'pointing at the town. It’s exactly where everyone thought it was',
  'fragt das Wetterhäuschen. Es liegt öfter richtig': 'asking the little weather house. It’s right more often',
  'schaut dem Ballon beim Schweben zu': 'watching the balloon float',
  'besucht den Schneemann unter dem Sieb. Er hat als Einziger einen Schirm': 'visiting the snowman under the sieve. Nobody else thought to bring an umbrella',
} satisfies Texte;
