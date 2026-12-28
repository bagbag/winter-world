import type { PlanStep, Stand } from '../../../sim/visit.ts';
import type { XZ } from '../../../core/path.ts';
import type { Life } from '../../contract.ts';
import { BANK, BANK_H, MITTENDRIN, P, TAFEL } from './masse.ts';

const A = 'streichholzwald/baumschule:', DIENST = { appeal: () => 0, stay: [900, 900] } as const;
/** Rechts an der Klasse vorbei nach vorn */
const SEITE: readonly XZ[] = [P(2.75, 3.6), P(2.8, 1.6), P(2.6, -1.0), P(2.5, -1.65)];
const daheim = (hour: number, text: string): PlanStep => ({ hour, text, at: 'heim' }), stand = (u: number, v: number, fu: number, fv: number, via: readonly XZ[], lift = 0): Stand => ({ at: P(u, v), face: P(fu, fv), via, lift });

export const life: Life = {
  people: [
    { name: 'Lehrer Setzling', home: 'gasthof', coat: 0.35, hat: 0.35, day: [
      daheim(6.4, 'korrigiert Jahresringe'), { hour: 7.6, text: 'gibt Unterricht', visit: `${A}unterricht` }, { hour: 10.6, text: 'gießt die Klasse', visit: `${A}giessen` }, { hour: 11.6, text: 'gibt Unterricht', visit: `${A}unterricht` },
      daheim(13.6, 'isst zu Mittag im Sitzen, das ist er nicht gewohnt'), { hour: 15, text: 'gibt Nachhilfe', visit: `${A}unterricht` }, daheim(18.6, 'schreibt Zeugnisse. Alle sind sehr gut'), { hour: 21.4, text: 'schläft wie ein Baum', at: 'heim', asleep: true },
    ] },
    { name: 'Finn Setzling', kind: 'kind', home: 'gasthof', coat: 0.8, day: [
      daheim(7, 'sucht den zweiten Handschuh'), { hour: 8, text: 'geht in die Baumschule', visit: `${A}mitmachen`, unterwegs: true }, { hour: 10.4, text: 'hat große Pause', visit: `${A}pause` }, { hour: 11.4, text: 'macht weiter mit', visit: `${A}mitmachen` },
      daheim(13.4, 'erzählt beim Essen, wer heute gewackelt hat'), { hour: 14.8, text: 'geht noch einmal in die Baumschule', visit: `${A}mitmachen`, unterwegs: true }, daheim(17.4, 'übt Stillstehen vor dem Spiegel'), { hour: 19.8, text: 'schläft', at: 'heim', asleep: true },
    ] },
  ],
  offers: [
    { ...DIENST, id: `${A}unterricht`, kind: 'helfen', node: 'hof', roofed: true, room: [stand(0.1, TAFEL.v + 1.15, 0.1, 6, [...SEITE, P(0.4, -1.7)])], pose: 'arbeit', notes: ['erklärt das Stillstehen. Alle hören zu, niemand rührt sich', 'fragt, wer noch eine Frage hat. Lange Stille. Sehr gut', 'ruft die Namen auf: Tanne, Tanne, Tanne, Fichte, Tanne', 'bittet den in der zweiten Reihe, sich umzudrehen. Seit September'] },
    { ...DIENST, id: `${A}giessen`, kind: 'helfen', node: 'hof', room: [stand(2.85, 0.1, 1.6, 0.1, [P(2.75, 3.6)])], pose: 'arbeit', hold: 'eimer', notes: ['gießt die Klasse. In der Schule heißt das Frühstück'] },
    { ...DIENST, id: `${A}mitmachen`, kind: 'spielen', node: 'hof', room: [stand(MITTENDRIN[0], MITTENDRIN[1] + 0.95, MITTENDRIN[0], -4, [P(0, 4.3)])], pose: 'steh', notes: ['macht beim Stillstehen mit und ist bisher der Schlechteste', 'steht ganz still. Nur die Nase läuft'] },
    { ...DIENST, id: `${A}pause`, kind: 'sitzen', node: 'hof', roofed: true, room: [stand(BANK[0] + 0.2, BANK[1] + 0.1, BANK[0] + 0.2, 6, [...SEITE, P(0, -1.75), P(-1.6, -1.75)], BANK_H - 0.3)], pose: 'sitz', hold: 'brot', notes: ['hat große Pause. Die anderen bleiben freiwillig stehen'] },

    { id: `${A}zuschauen`, kind: 'schauen', node: 'hof', hours: [7.6, 18.4], room: [stand(1.9, 4.2, 1, -4, []), stand(0.5, 4.2, 0.4, -4, [])], pose: 'schau', stay: [15, 35], appeal: () => 1.5, notes: ['sieht beim Elternabend zu. Der eigene Baum macht das wunderbar', 'zählt nach, ob alle Schüler noch da sind. Weggelaufen ist noch keiner'] },
  ],
};
