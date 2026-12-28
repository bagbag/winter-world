import { between, dolly, nurMit, type Shot } from '../shots.ts';

export const shots: readonly Shot[] = [
  // Vom Wasser her: die ganze Kante, darüber die Stadt.
  dolly('meer-kante-fern', 18, [30, 7, 134], [48, 4, 126], [44, -2, 76], [58, -2, 76], () => 1, { auftakt: true, about: 'region:harzmeer', ap: 0.3 }),
  dolly('meer-maus', 18, [66, -2.4, 93], [57, -3, 87.5], [60, -3.4, 75], [58, -3.6, 75], () => 1.4, { free: true, about: 'ort:nest' }),
  // Bei Nacht ist sie wach und schaut zurück.
  dolly('meer-maus-wach', 16, [52, -3.2, 88], [54.5, -3.4, 84.5], [58, -3.4, 75], [57.8, -3.5, 75], (w) => (between(w, 22.7, 4.3) ? 2.4 : 0), { free: true, about: 'ort:nest' }),
  dolly('meer-messen', 19, [100, -1.5, 92], [90, -2.6, 88], [93, -3.4, 76.5], [80, -3.6, 76], nurMit('harzmeer/kante:messen', 2.4), { free: true, about: 'person:frau-elle' }),
  dolly('meer-angeln', 16, [77, -3, 87], [73.5, -3.8, 84.5], [70.6, -4.4, 78], [70.6, -4.5, 78], nurMit('harzmeer/kante:rolle', 2.2), { free: true, about: 'person:dorle-dübel' }),
  dolly('meer-ersatzmond', 18, [-44, -2, 92], [-51, -3.2, 86.5], [-52, -3.6, 75.5], [-54.5, -3.8, 75], () => 1.2, { free: true, about: 'ort:ersatzlager' }),
  dolly('meer-leuchtturm', 18, [106, 1.5, 230], [112, 0, 226], [124, 6, 196], [124, 7, 196], () => 1.3, { about: 'ort:leuchtturm' }),
  dolly('meer-hafen', 18, [14, 2, 118], [7, 0, 111], [2, -2, 82], [0, -2, 82], () => 1, { about: 'ort:hafen' }),
];
