import { type Texte } from '../sprache/index.ts';

export default {
  'groundNormal(vWp.xz)': null,
  'lampLight(vWp, wn)': null,
  'facLight(vWp, inverseTransformDirection(normal, viewMatrix))': null,
  // Das offene Buch: höchstens acht Zeilen je Seite
  'Es war einmal ein Tisch, der war so groß, dass niemand seinen Rand kannte. Eines Winters fiel Schnee darauf, und als er liegen blieb, gingen in den kleinen Häusern die Lichter an.':
    'Once upon a time there was a table so big that nobody knew where it ended. One winter snow fell on it, and when the snow stayed, the lights came on in the little houses.',
  'Wer ganz still saß, hörte die Bahn. Sie fuhr am Meer entlang und an den Büchern vorbei. Und wer einstieg, kam mit einer Geschichte zurück, die er vorher noch nicht kannte.':
    'If you sat very still, you could hear the train. It ran along the sea and past the books. And whoever climbed aboard came back with a story they had never heard before.',
  // Weihnachtsmarkt: Preise vorn, Namen hinten
  '3 Taler\n+ Pfand': '3 crowns\n+ mug',
  'Tüte 2': 'Bag 2',
  'ab 1': 'from 1',
  'mit Senf 3': 'mustard 3',
  'Bitte\nspielen': 'Please\nplay',
  'Schatzi\ngratis': 'Hearts\nfree',
  'eine je\nKopf': '1 per\nhead',
  'leuchten\nnachts': 'glow at\nnight',
  'Ausverkauft': 'Sold out',
  'Heiß & rot': 'Hot & red',
  'Gebrannte\nMandeln': 'Sugared\nAlmonds',
  'Dachbahn: bitte\nnicht füttern': 'Roof train: do\nnot feed it',
  'Knusper,\nknusper': 'Nibble,\nnibble',
  'Strickstube': 'Knit Nook',
  'Sternwarte\n(Außenstelle)': 'Observatory\n(small one)',
  'Kommt bald wieder': 'Come again soon',
  'Eine Runde: 1 Taler. Noch eine: auch': 'One ride: 1 crown. Another: same',
  'Heute\n11 & 15 Uhr Bläser\n19 Uhr Chor': 'Today\nBrass at 11 & 3\nChoir at 7',
  'Tannen, frisch\nauch schiefe': 'Fresh firs\nand wonky',
  'Wunschpost\nans Christkind': 'Letters for\nFather Christmas',
  'Schlittenparkplatz\nHöchstdauer: Winter': 'Sledge parking\nMax. stay: winter',
  'Seeufer ▶': 'Lakeside ▶',
  'Zurück: überall': 'Back: any way',
  '◀ Karussell': '◀ Carousel',
  '◀ Bahnhof': '◀ Station',
  'Schneeball werfen': 'Throw a snowball',
  'Baum schütteln': 'Shake the tree',
  'DER TISCH AM RAND DER WELT\nMaßstab 1:87 · Bitte nicht füttern': 'THE TABLE AT THE EDGE OF THE WORLD\nScale 1:87 · Please do not feed',
  'Tage ohne Schleifenunfall: 3': 'Days without bow trouble: 3',
  'Tage ohne Schleifenunfall: {0}': 'Days without bow trouble: {0}',
} satisfies Texte;
