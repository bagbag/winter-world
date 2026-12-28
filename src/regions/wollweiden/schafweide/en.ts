import { type Texte } from '../../../sprache/index.ts';

export default {
  'if (k < {0}.0) return {1};': null,
  // Eigenarten der Schafe, noch nirgends zu lesen
  'Leittier, geht vor und weiß nicht wohin': null,
  'bei Schnee nicht zu finden': null,
  'steht gern neben dem Spiegel': null,
  'gibt zu allem etwas dazu': null,
  'hüpft am höchsten': null,
  'kann sich nicht entscheiden': null,
  'läuft im Kreis': null,
  'gestrickt aus lauter Resten': null,
  'schläft im Stehen, behauptet das Gegenteil': null,
  'steht immer an der Tränke': null,
  'nachts nur zwei Augen': null,
  'wird vom Schneemann beobachtet': null,
  'gehört auf die große Mütze und will nicht zurück': null,
  'passt unter jedem Gatter durch': null,
  'Bommel verloren? Erst hier nachsehen.': 'Lost a bobble? Look here first.',
  'Nur die Spitzen, bitte': 'Just a trim, please',
  'Unterstand\nBommel bitte abgeben': 'Shelter\nPlease leave bobbles',
  'Zwirn. Bitte leise zählen.': 'Twine. Count quietly.',
  'Vierzehn Bommeln, sagt Zwirn. Weiter als neun kommt er beim Zählen selten.': 'Fourteen bobbles, says Twine. When he counts them, he seldom gets past nine.',
  'Das Abendessen steht noch da. Es ist von gestern.': 'Supper is still on the table. It’s yesterday’s.',
  // Zwirn zählt (zaehlen.ts), die übrigen Zahlen stehen bei den Geschichten
  'zählt Schafe: {0}': 'counting sheep: {0}',
  'eins': 'one',
} satisfies Texte;
