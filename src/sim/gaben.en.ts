import { type Texte } from '../sprache/index.ts';

export default {
  'hat ein Päckchen vom Kurzen Freitag bekommen und schüttelt es vorsichtig': 'got a parcel from the Short Friday and is giving it a careful shake',
  'Der Kurze Freitag brachte einen Wunschzettel in die Fabrik. Er war sehr lang.': 'The Short Friday brought one wish list to the factory. It was a very long one.',
  'Der Kurze Freitag brachte {0} Wunschzettel in die Fabrik. Auf einem stand nur: „Wie immer, bitte.“': (n) => `The Short Friday brought ${n} wish lists to the factory. One of them just said: “The usual, please.”`,
  'Der Kurze Freitag brachte {0} Wunschzettel in die Fabrik. Einer war an ihn selbst gerichtet, er pfiff verlegen.': (n) => `The Short Friday brought ${n} wish lists to the factory. One was addressed to the train itself, which gave a bashful whistle.`,
  'Der Kurze Freitag brachte {0} Wunschzettel in die Fabrik. Auf dem kürzesten steht „Schnee“. Das war leicht.': (n) => `The Short Friday brought ${n} wish lists to the factory. The shortest one says “Snow”. That was easy.`,
  'Der Kurze Freitag brachte {0} Wunschzettel in die Fabrik. Einer ist noch vom letzten Jahr und stimmt noch immer.': (n) => `The Short Friday brought ${n} wish lists to the factory. One is from last year and still correct.`,
} satisfies Texte;
