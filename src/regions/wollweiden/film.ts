import { between, dolly, dort, fahrt, nurMit, type Shot } from '../shots.ts';

export const shots: readonly Shot[] = [
  // Hinten die Knäuelberge, vorn drehen sich die Mühlen.
  dolly('wolle-fern', 18, [-138, 34, 190], [-152, 29, 198], [-205, 4, 140], [-212, 4, 142], () => 1, { auftakt: true, about: 'region:wollweiden', ap: 0.3 }),
  dolly('wolle-muehlen', 18, [-200, 13, 154], [-206, 11, 142], [-181, 6, 124], [-178, 6, 125], nurMit('wollweiden/muehlen:ratsch', 2), { about: 'person:müllerin-wanda' }),
  dolly('wolle-spinnrad', 18, [-225, 3.2, 139], [-226.6, 3, 138], [-232, 1.7, 129.5], [-231.8, 1.7, 129.5], nurMit('wollweiden/spinnerei:rad', 2.4), { free: true, about: 'person:mutter-masche' }),
  // Zwirn zählt die Schafe und schläft darüber ein.
  dolly('wolle-zaehlen', 19, [-250, 6.5, 202], [-252, 5.5, 199], [-256, 1.4, 184], [-254.5, 1.4, 186], nurMit('wollweiden/schafweide:zählen', 3), { about: 'person:schäfer-zwirn', hochkant: fahrt([-247.5, 6, 201], [-248.5, 5.2, 198.5], [-253.6, 1.3, 187], [-253.4, 1.3, 187.4]) }),
  // Zwischendurch geht er seine Runde um den Hügel.
  dolly('wolle-herde', 18, [-256, 7, 200], [-258, 5.5, 196], [-262, 1.2, 173], [-261, 1.2, 176], nurMit('wollweiden/schafweide:hüten', 1.6, dort('wollweiden/schafweide:hüten', -261, 176, 7), (w) => between(w, 7, 8) || between(w, 14, 16)), { about: 'person:schäfer-zwirn' }),
  dolly('wolle-stricken', 16, [-201, 3.4, 138], [-201.8, 2.9, 135.5], [-205, 1.3, 129.6], [-205, 1.3, 129.6], nurMit('wollweiden/spinnerei:strickbank', 1.8), { free: true, about: 'person:mutter-masche' }),
  dolly('wolle-abend', 17, [-237, 4, 139], [-239, 3, 136.5], [-240.6, 1.5, 126.4], [-240.8, 1.4, 126.4], nurMit('wollweiden/spinnerei:zwirns-platz', 2.4, undefined, (w) => between(w, 18.6, 21)), { free: true, about: 'person:schäfer-zwirn' }),
  // Der Hügel ist ein Schaf mit Schlafmütze. Nachts lässt man ihn schlafen.
  dolly('wolle-huegel', 17, [-247, 11, 233], [-251, 10.5, 228], [-266, 9.5, 208], [-266, 9.5, 208], (w) => (between(w, 7, 21.5) ? 1.2 : 0), { about: 'ort:hoher-huegel', zeigt: ['ding:hoher-huegel'] }),
  dolly('wolle-ritsch', 17, [-186, 8, 156], [-182, 6, 149], [-176, 7, 126], [-175, 7.5, 126], () => 1, { about: 'ort:muehlen', zeigt: ['ding:ratsch'] }),
  // Die Häuser grüßen mit ihren Mützen, nachts im Halbschlaf.
  dolly('wolle-muetzen', 17, [-233, 7.6, 161.5], [-235.5, 6.6, 158], [-244.8, 4, 147], [-245, 4, 147], () => 1, { about: 'ort:spinnerei', zeigt: ['ding:mütze-eine-fallen'] }),
  dolly('wolle-schafe', 17, [-251.5, 6, 189], [-254, 5, 186.5], [-261, 1.4, 174], [-262, 1.4, 173.5], (w) => (between(w, 7, 16) ? 0.9 : 0), { about: 'ort:schafweide', zeigt: ['ding:schafherde'] }),
];
