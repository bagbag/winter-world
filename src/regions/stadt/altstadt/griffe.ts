import type { Griffe } from '../../contract.ts';

const nachts = (h: number): boolean => h < 6 || h >= 22;

export const griffe: Griffe = {
  'ding:kirchenglocke': {
    sekunden: 9, weit: 30,
    tut: (w) => w.chronicle.log('griff', nachts(w.hour) ? 'Nachts läutete die Kirchenglocke. Am Seil war niemand. Am Himmel schon.' : 'Die Kirchenglocke läutete außer der Reihe. Die Tauben haben Beschwerde eingelegt.', 3),
    sagt: (w, { mal, wer }) =>
      mal > 5 ? 'Ist ja gut. Man hört dich bis ans Harzmeer.' : nachts(w.hour) ? 'Bimm, bamm. Mitten in der Nacht.' : wer.length > 2 ? 'Bimm, bamm. Ringsum drehen sich die Leute um.' : 'Bimm, bamm. Die Tauben sind jetzt wach.',
  },
};
