import type { Texte } from '../../../sprache/index.ts';

/** Alles hier außer den Fahrkarten ist geprägt: nur Zeichen aus ../schrift.ts, also ohne Apostroph. */
export default {
  /* ------------------------------------------------------- Mühle und Lager */
  'Grundlagen, Band 1': 'Groundwork, Volume 1',
  'Jedes Blatt ein Abschied': 'Every Sheet a Farewell',
  'Absagen': 'Regrets',
  'Entwürfe': 'Drafts',
  'Nur Mut': 'Be brave',
  'Er hatte Pläne': 'He had plans',
  'Abgänge und andere Auftritte': 'Departures and Other Arrivals',
  // Aus dem Lager kommt blaues Papier.
  'Hier wird blau gemacht': 'Out of the Blue',
  // Drei Fächer übereinander
  'fein': 'fine',
  'feiner': 'finer',
  'Flieger': 'Flier',
  'Bitte einzeln verabschieden': 'One goodbye each, please',

  /* ------------------------------------------------------- Buchtunnel */
  'Zwischen den Zeilen': 'Along the Right Lines',
  'Ein Reiseroman in einem Zug': 'One Long Train of Thought',
  'Bitte während der Fahrt nicht zuschlagen': 'Please do not close while train is moving',
  'Seite 87': 'Page 87',
  'Kapitel 1': 'Chapter 1',
  'Ende': 'The End',

  /* ------------------------------------------------------- Das leere Buch und der rote Faden */
  'Anleitung': 'How To',
  // „For you, because you look, even when for once nothing much happens. Be right back.“ Fünfzehn Schilder, dieselbe Reihenfolge wie im Deutschen.
  'einmal': 'once',
  'gar': 'nothing',

  /* ------------------------------------------------------- Fahrkarten */
  'Jedes Blatt wird einzeln geschöpft und persönlich verabschiedet.': 'Every sheet is made by hand and waved off in person.',
  'Fällt seit dem ersten Kapitel. Wer die Stelle sucht: Sie ist weiter oben.': 'It has been falling since Chapter One. Lost your place? It’s further up.',
  'Zielt genau. Trifft genau das Dach daneben.': 'Aims carefully. Always hits the roof next door.',
  'Ein Reiseroman in einem Zug. Bitte während der Fahrt nicht zuschlagen.': 'One long train of thought. Please do not close while train is moving.',

  /* ------------------------------------------------------- Nie gezeigt: Bauteile */
  'Hochstapel': null, 'Werkstatt der Papiermühle': null, 'Papierlager': null,
} satisfies Texte;
