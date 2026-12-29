import type { PlanStep, Stand } from '../../../sim/visit.ts';
import type { XZ } from '../../../core/path.ts';
import type { Life } from '../../contract.ts';
import { NAEHKISTE, NAEH_H, P, inT, type Seite, TRITT } from './masse.ts';

const A = 'glutwinkel/mantelkoffer:', DIENST = { appeal: () => 0, stay: [900, 900] } as const;
/** Hinter die Theke geht es außen um sie herum. */
const UM_LINKS: XZ = P(-1.5, 2.7), in_ = (s: Seite, x: number, z: number, fx: number, fz: number, via: readonly XZ[]): Stand => ({ at: inT(s, x, z), face: inT(s, fx, fz), via });
const theke = (hour: number, text: string): PlanStep => ({ hour, text, visit: `${A}theke` });

export const life: Life = {
  people: [{ name: 'Garderobiere Knopfloch', home: 'teekanne', coat: 0.9, hat: 0.4, day: [
    { hour: 6.4, text: 'zählt die Mäntel', visit: `${A}stange` }, theke(7.6, 'gibt Mäntel aus'), { hour: 11.6, text: 'näht Knöpfe an', visit: `${A}naehplatz` }, theke(13, 'gibt Mäntel aus'),
    { hour: 16.4, text: 'hängt alles um', visit: `${A}stange` }, theke(17.2, 'gibt Mäntel aus'), { hour: 19.6, text: 'trinkt Tee aus dem eigenen Haus', at: 'heim' }, { hour: 21.4, text: 'schläft in der Teekanne', at: 'heim', asleep: true },
  ] }, { name: 'Herr Ärmel', home: 'blumentopf', coat: 0.95, hat: 0.3, day: [
    { hour: 7.6, text: 'schaut zu Hause noch einmal nach', at: 'heim' }, { hour: 8.4, text: 'geht seinen Mantel suchen', visit: `${A}suche`, unterwegs: true }, { hour: 12, text: 'isst zu Mittag und behält den Mantel an', at: 'heim' },
    { hour: 13.6, text: 'geht seinen Mantel suchen', visit: `${A}suche`, unterwegs: true }, { hour: 17.8, text: 'friert kein bisschen und wundert sich', at: 'heim' }, { hour: 21, text: 'schläft', at: 'heim', asleep: true },
  ] }],
  offers: [
    { ...DIENST, id: `${A}theke`, kind: 'helfen', node: 'hof', roofed: true, room: [{ at: P(-0.1, 1.12), face: P(-0.1, 5), via: [UM_LINKS, P(-1.55, 1.2)], lift: TRITT }], pose: 'arbeit', notes: ['gibt Mäntel aus. Der richtige ist gerade unterwegs', 'reißt eine Nummer ab und dann die zweite, die so ähnlich aussieht', 'fragt, ob es auch ein anderer Mantel sein darf. Es darf'] },
    { ...DIENST, id: `${A}stange`, kind: 'helfen', node: 'hof', roofed: true, room: [in_('links', -0.35, 0.85, -0.35, -1, [UM_LINKS])], pose: 'arbeit', notes: ['sortiert die Mäntel nach Größe, dann nach Laune', 'sucht den Riesen, dem der blaue Mantel gehört'] },
    { ...DIENST, id: `${A}naehplatz`, kind: 'helfen', node: 'hof', room: [{ at: P(NAEHKISTE[0], NAEHKISTE[1] + 0.23), face: P(NAEHKISTE[0] - 1, 9), via: [P(4.2, 3.2)], sitz: NAEH_H + 0.08 }], pose: 'strick', hold: 'strickzeug', notes: ['näht einen Knopf an. Welcher Mantel dazugehört, zeigt sich'] },

    { ...DIENST, id: `${A}suche`, kind: 'helfen', node: 'hof', room: [{ at: P(0.6, 3.1), face: P(-0.1, 1.1) }], pose: 'schau', notes: ['sucht seit dem vorletzten Winter den eigenen Mantel. Er hat ihn an', 'beschreibt den Mantel noch einmal: braun, warm, zwei Knöpfe. Alle nicken und schauen weg'] },
    { id: `${A}abholen`, kind: 'helfen', node: 'hof', roofed: true, hours: [7.6, 19.4], room: [{ at: P(-0.35, 2.85), face: P(-0.35, 1.2) }], pose: 'schau', stay: [14, 32], appeal: () => 2, notes: ['bekommt einen fremden Mantel. Er passt so gut, dass niemand etwas sagt', 'hat Nummer sechs und dreht den Zettel. Jetzt ist es die Neun', 'beschreibt den eigenen Mantel. Zwei Ärmel, vorne offen'] },
    { id: `${A}spiegel`, kind: 'schauen', node: 'hof', roofed: true, hours: [7.6, 19.4], room: [in_('rechts', 1.02, 0.45, 1.02, -1, [P(2.2, 3), P(2.9, 1.6)])], pose: 'schau', stay: [15, 35], appeal: () => 1.5, notes: ['probiert einen Mantel an, in dem noch jemand wohnen könnte', 'fragt den Spiegel. Der sagt zu allem Ja'] },
    { id: `${A}verstecken`, kind: 'spielen', node: 'hof', roofed: true, hours: [8, 19], room: [in_('links', -1.2, 0.72, 0.4, 3, [UM_LINKS]), in_('links', 0.75, 0.75, 0.2, 3, [UM_LINKS])], pose: 'schau', stay: [12, 25], appeal: (p) => (p.kind === 'kind' ? 3 : 0), notes: ['versteckt sich zwischen den Mänteln. Einer davon kichert', 'sucht im Riesenmantel nach Bonbons. Der Riese mochte Pfefferminz'] },
  ],
};
