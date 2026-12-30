// Rechenzeit: 30 s
import { test } from 'node:test';
import { prüfeReise } from './paketreise.ts';

test('Päckchenreise ist eine Reise vom Brief bis zur Tür, morgens auch zweimal hintereinander', () => {
  prüfeReise(9, false, 2);
});

test('Päckchenreise behält Geschenk und Stern auch hochkant im Bild', () => {
  prüfeReise(9, false, 1, true);
});

test('Päckchenreise steht weder beim Schichtwechsel noch in der Kakaopause lange still, und es wird in der Fabrik nie dunkel', () => {
  for (const stunde of [11.5, 13, 15]) prüfeReise(stunde, false, 1);
});
