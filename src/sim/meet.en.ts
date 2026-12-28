import { type Texte } from '../sprache/index.ts';

/** „The Vicar“ beginnt mitten im Satz klein. */
const mitten = (name: string): string => name.replace(/^The /, 'the ');

export default {
  'ist ausgerutscht. Alles noch dran': 'slipped over. Nothing broken',
  'hilft auf die Beine': 'helping someone up',
  'plaudert mit {0}': (wer) => `chatting with ${mitten(wer)}`,
  'geht mit {0} weiter': (wer) => `walking on with ${mitten(wer)}`,
  'geht mit': 'coming along too',
} satisfies Texte;
