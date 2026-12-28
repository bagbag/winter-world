import { between, dolly, nurMit, type Shot } from '../shots.ts';

export const shots: readonly Shot[] = [
  // Hinten die Knäuelberge, vorn drehen sich die Mühlen.
  dolly('wolle-fern', 18, [-138, 34, 190], [-152, 29, 198], [-205, 4, 140], [-212, 4, 142], () => 1, { auftakt: true, about: 'region:wollweiden', ap: 0.3 }),
  dolly('wolle-muehlen', 18, [-200, 13, 154], [-206, 11, 142], [-181, 6, 124], [-178, 6, 125], nurMit('wollweiden/muehlen:ratsch', 2), { about: 'person:müllerin-wanda' }),
  dolly('wolle-spinnrad', 18, [-226, 4, 143], [-227.4, 3.5, 141.8], [-232.5, 1.6, 128], [-232, 1.5, 129], nurMit('wollweiden/spinnerei:rad', 2.4), { free: true, about: 'person:mutter-masche' }),
  // Zwirn zählt die Schafe und schläft darüber ein.
  dolly('wolle-zaehlen', 19, [-250, 6.5, 202], [-252, 5.5, 199], [-256, 1.4, 184], [-254.5, 1.4, 186], nurMit('wollweiden/schafweide:zählen', 3), { about: 'person:schäfer-zwirn' }),
  dolly('wolle-herde', 18, [-256, 7, 200], [-258, 5.5, 196], [-262, 1.2, 173], [-261, 1.2, 176], nurMit('wollweiden/schafweide:hüten', 1.6), { about: 'person:schäfer-zwirn' }),
  dolly('wolle-stricken', 16, [-210, 3.8, 139], [-207, 3.2, 137.5], [-205, 1.7, 130], [-205, 1.7, 130], nurMit('wollweiden/spinnerei:strickbank', 1.8), { free: true, about: 'person:mutter-masche' }),
  dolly('wolle-abend', 17, [-237, 4, 139], [-239, 3, 136.5], [-240.6, 1.5, 126.4], [-240.8, 1.4, 126.4], nurMit('wollweiden/spinnerei:zwirns-platz', 2.4, (w) => between(w, 18.6, 22)), { free: true, about: 'person:schäfer-zwirn' }),
  // Der Hügel ist ein Schaf mit Schlafmütze.
  dolly('wolle-huegel', 17, [-247, 11, 233], [-251, 10.5, 228], [-266, 9.5, 208], [-266, 9.5, 208], (w) => (w.daylight > 0.3 ? 1.2 : 0.3), { about: 'ort:hoher-huegel' }),
  dolly('wolle-ritsch', 17, [-186, 8, 156], [-182, 6, 149], [-176, 7, 126], [-175, 7.5, 126], () => 0.8, { about: 'ort:muehlen' }),
];
