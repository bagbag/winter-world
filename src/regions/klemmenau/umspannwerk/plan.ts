import { clamp } from '../../../core/math.ts';
import type { Content } from '../../contract.ts';
import { PLATINE, klotz, ort, punkt, rechteck } from '../lage.ts';
import { BÄNKE, FERNLEITUNG, HAUPTTURM, LEITWARTE, ORTSLEITUNG, RINGELHAEUSER, SCHEIBEN, SICHERUNGSKASTEN, SPULENHAUS, TANTAL, TRAFOS, TURM_KLEIN, TURM_MITTEL, WARNTAFEL, ZÄUNE } from './lage.ts';

/** Podest vor der Haustür der Spule, Oberkante der obersten Stufe */
const PODEST = 3;
/**
 * Die Ringelhäuser stehen als `blocks` und nicht als `houses`: Als Häuser bekämen sie sofort Bewohner und Päckchen,
 * ohne dass ein Lieferwagen sie erreicht.
 */
export const plan: Content = {
  blocks: [
    // Runde Türme als Achteck aus zwei Quadraten
    ...([[HAUPTTURM, 9.2, 24], [TURM_MITTEL, 7.2, 16.5], [TURM_KLEIN, 6, 11]] as const).flatMap(([o, d, top]) => [0, Math.PI / 4].map((ry) => klotz({ ...o, ry }, 0, 0, d * 0.8, d * 0.8, top))),
    klotz(TANTAL, 0, 0, 3.6, 2.6, 11), ...SCHEIBEN.map((o) => klotz(o, 0, 0, 3.6, 1, 6)), ...TRAFOS.map((o) => klotz(o, 0, 0, 6, 3.4, 5.2)),
    // Die Stube der Leitwarte ist vorn offen, deshalb steht nur das Gehäuse im Weg.
    klotz(LEITWARTE, 0, -1.35, 14, 3.3, 4.7), ...[-5.6, 5.6].map((x) => klotz(LEITWARTE, x, 1.65, 2.8, 2.7, 4.7)), klotz(LEITWARTE, 2.9, -0.5, 5, 1.5, 8.8),
    klotz(SICHERUNGSKASTEN, 0, 0, 3.4, 1.4, 4.4), klotz(WARNTAFEL, 0, 0, 0.8, 0.4, 3.2),
    klotz(SPULENHAUS, 0, 0, 10, 10, 13), ...BÄNKE.map((o) => klotz(o, 0, 0, 2.1, 0.7, 0.6)),
    ...ZÄUNE.map((o) => klotz(o, 0, 0, o.n * 0.5, 0.36, 1.2)), ...FERNLEITUNG.map((o) => klotz(o, 0, 0.3, 4, 3, 10)), ...ORTSLEITUNG.map((o) => klotz(o, 0, 0, 0.5, 0.5, 5.4)),
    ...RINGELHAEUSER.map((o) => klotz(o, 0, 0, 8.8, 4, 4.3)),
  ],
  decks: [
    { area: rechteck(LEITWARTE, 0, 1.65, 8.4, 2.7), height: () => PLATINE + 0.72 },
    { area: rechteck(SPULENHAUS, 1.7, 5.45, 5.1, 1.35), height: (x) => PLATINE + 0.3 + (PODEST - 0.3) * clamp((SPULENHAUS.x + 4.05 - x) / 2.9) },
  ],
  walk: {
    nodes: {
      leitwarte: punkt(LEITWARTE, -5.57, 4.6), zeiger: punkt(LEITWARTE, 0, 4.2), kasten: punkt(SICHERUNGSKASTEN, 0.3, 2.6), hof: [237.4, -25.6], pause: [245.5, -4.5],
      treppe: punkt(SPULENHAUS, 4.9, 5.45), podest: punkt(SPULENHAUS, 0.4, 5.45), warten: punkt(SPULENHAUS, -2.4, 6.6), spulenbank: [221.5, 28.7],
      gasse: [273, 21.3], haus24: [261, 34.2], haus91: [273, 34.2], platz: [272.8, 38.2], südreihe: [272.6, 46.6],
    },
    links: [
      { a: 'werktor', b: 'zeiger' }, { a: 'zeiger', b: 'leitwarte' }, { a: 'zeiger', b: 'kasten', mid: [[247.6, -8.6]] }, { a: 'werktor', b: 'pause', mid: [[241, -4.4]] },
      { a: 'leitwarte', b: 'hof', mid: [[231.4, -8.4], [231.4, -18.8], [237.4, -18.8]] },
      { a: 'spulenweg', b: 'treppe', mid: [[222.6, 24]] }, { a: 'treppe', b: 'podest' }, { a: 'treppe', b: 'spulenbank', mid: [[219.2, 28.4]] }, { a: 'spulenbank', b: 'warten', mid: [[219.2, 28.6]] },
      { a: 'siedlung', b: 'gasse' }, { a: 'gasse', b: 'siedlungsende' }, { a: 'siedlung', b: 'haus24', mid: [[255.7, 21.8], [255.7, 34.2]] },
      { a: 'haus24', b: 'haus91' }, { a: 'haus91', b: 'platz', mid: [[275.2, 34.6], [275.2, 38]] }, { a: 'haus24', b: 'südreihe', mid: [[259.6, 38], [259.6, 46.4]] },
    ],
  },
  places: [
    ort('umspannwerk', 'Umspannwerk', 'Es summt in B-Dur. Seit der Verlängerung ist alles unverändert.', 'blitz', [HAUPTTURM.x, -24], PLATINE + 7, 1, 46),
    ort('spulenhaus', 'Spulenhaus', 'Nachts dreht es sich. Die Tür kommt gleich wieder.', 'haus', [SPULENHAUS.x, SPULENHAUS.z], PLATINE + 5, 2, 24),
    ort('ringelsiedlung', 'Ringelsiedlung', 'Acht Fässer, acht Farbfolgen. Wer sie lesen kann, braucht keine Hausnummern.', 'haus', [273, 30], PLATINE + 1, 2, 38),
  ],
};
