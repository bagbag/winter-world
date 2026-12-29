import { clamp } from '../../../core/math.ts';
import type { Content } from '../../contract.ts';
import { ALLEE, BLAESEREI, KARTON, SCHACHTEL, SECHSERPACK, blockAt, ort, rectAt, toLocal, toTable } from '../lage.ts';
import { ganz } from '../../umriss.ts';

/** Grundflächen zu den Bauwerken in index.ts. Die Bläserei ist vorn offen, deshalb steht nur ihr hinterer Teil im Weg. */
export const plan: Content = {
  houses: [
    { ...SCHACHTEL, key: 'schachtel', name: 'Kugelschachtel', floors: 2, style: 'holz', hue: 0.98, roof: 0, gable: false, role: 'wohn', shell: 'eigen' },
    // Eigenes Haus südlich des Rings: Wer am Eierkarton arbeitet, muss nicht über das Gleis.
    { ...SECHSERPACK, key: 'sechserpack', name: 'Sechserpack', floors: 1, style: 'holz', hue: 0.1, roof: 0, gable: false, role: 'wohn', shell: 'eigen' },
  ],
  blocks: [
    blockAt(BLAESEREI, 0, -1.2, 10.6, 6.4, 6.3), blockAt(BLAESEREI, 0, 4.6, 9.4, 6, 0.12, 0, false),
    blockAt(BLAESEREI, 6.35, 4.75, 1.5, 1, 0.9, -0.4), blockAt(BLAESEREI, -4.2, 5.2, 1.7, 0.7, 0.8, 0.35), blockAt(BLAESEREI, -6.6, 4.7, 1.5, 0.6, 1.8, 0.5),
    // Töpfe der Laternen, Guckkugel
    ...[-10, -5, 0, 5, 10].flatMap((z) => [-2.55, 2.55].map((x) => blockAt(ALLEE, x, z, 1, 1, 0.5))), blockAt(ALLEE, 0, 13.2, 1.8, 1.8, 2.6),
    // Karton mit Deckel
    blockAt(KARTON, 0, 0, 11, 5.75, 1), blockAt(KARTON, 0, -3.8, 11, 1.8, 6.8),
  ],
  decks: [
    { area: rectAt(BLAESEREI, 0, 5.2, 8.4, 3), height: () => BLAESEREI.y + 0.12 },
    { area: rectAt(BLAESEREI, 0, -0.15, 9, 7.7), height: () => BLAESEREI.y + 0.2 },
    // Laufbrett mit einer Rampe an jedem Ende
    { area: rectAt(KARTON, 0, 3.825, 11.7, 0.8), height: (x, z) => KARTON.y + 0.94 * clamp((5.85 - Math.abs(toLocal(KARTON, x, z)[0])) / 1.5) },
  ],
  walk: {
    nodes: {
      vorplatz: toTable(BLAESEREI, 0, 5.8), allee: [259.6, -153], guckkugel: toTable(ALLEE, 0, 11.2), laufbrett: toTable(KARTON, -2, 3.825),
      lagerhof: [328, -114.4], ecke: [259.4, -158.2], hinten: [262.4, -161],
    },
    links: [
      { a: 'glashof', b: 'vorplatz' }, { a: 'vorplatz', b: 'allee', mid: [[263, -145.6], [259.6, -146]] }, { a: 'allee', b: 'guckkugel' }, { a: 'lager', b: 'laufbrett' },
      { a: 'lager', b: 'lagerhof', mid: [[314.2, -114.4]] }, { a: 'tür:sechserpack', b: 'lagerhof' },
      // Hinter der Bläserei vorbei: der kurze Weg zu Schmiede und Blasebalg
      { a: 'tür:schachtel', b: 'ecke' }, { a: 'ecke', b: 'allee' }, { a: 'ecke', b: 'hinten' }, { a: 'hinten', b: 'hinterweg' },
    ],
  },
  things: [{
    kind: 'griff', id: 'ding:glaskugel', place: 'ort:bläserei', name: 'Kugel an der Pfeife', verb: 'Die Kugel aufpusten', sign: 'kugel', brass: false, reach: 1.3,
    ...((([at, ...also]) => ({ at: at!, also }))(([[0.1, 1.5], [-1.1, 1.3], [0.6, 2.9]] as const).map(([x, y]) => { const [a, b] = toTable(BLAESEREI, x, 3.4); return { x: a, y: BLAESEREI.y + y, z: b }; }))),
  }],
  places: [
    ganz(ort('bläserei', 'Glasbläserei Perle', 'Jede hundertste Kugel hat eine Schneeflocke. Perle weiß von nichts.', 'kugel', [BLAESEREI.x, BLAESEREI.z], 3, 1, 20), [261.4, 275.4], [0, 10], [-157.6, -144.6]),
    ganz(ort('kugelallee', 'Kugelallee', 'Zehn Laternen, in denen sich alles spiegelt. Am Ende steht eine für Eitle.', 'laterne', [ALLEE.x, ALLEE.z], 2, 2, 24), [236.7, 258.3], [0, 4.5], [-156, -149.9]),
    ganz(ort('eierkarton', 'Eierkarton', 'Achtzehn Mulden, siebzehn Kugeln. Nach der zwölften fragt man besser nicht.', 'kugel', [KARTON.x, KARTON.z], 2, 2, 18), [314, 326.4], [0, 6.8], [-124.9, -115.8]),
  ],
};
