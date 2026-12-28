import type { PlanStep } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { BANK, BANK_H, FORMULAR, NUMMERN, P, TISCH } from './masse.ts';

const A = 'buecherkuppen/stempelstelle:', DIENST = { appeal: () => 0, stay: [900, 900] } as const;
const daheim = (hour: number, text: string): PlanStep => ({ hour, text, at: 'heim' });

export const life: Life = {
  people: [
    { name: 'Beamter Frist', home: 'bogen', coat: 0.6, hat: 0.6, day: [
      daheim(6.6, 'frühstückt in dreifacher Ausfertigung'), { hour: 7.8, text: 'stempelt', visit: `${A}tisch` }, { hour: 10.5, text: 'prüft das Formular im Schnee', visit: `${A}pruefen` }, { hour: 11.3, text: 'stempelt', visit: `${A}tisch` },
      daheim(13, 'macht Mittagspause. Sie ist genehmigt'), { hour: 14.4, text: 'stempelt', visit: `${A}tisch` }, daheim(18, 'stempelt Plätzchen aus'), { hour: 21.8, text: 'schläft fristgerecht', at: 'heim', asleep: true },
    ] },
    { name: 'Frau Antrag', home: 'satzspiegel', coat: 0.1, hat: 0.1, day: [
      daheim(7.2, 'sucht das Formular für die Formulare'), { hour: 8.4, text: 'geht zur Stempelstelle', visit: `${A}warten`, unterwegs: true }, { hour: 11.6, text: 'zieht eine neue Nummer', visit: `${A}nummer` }, daheim(12.8, 'isst Buchstabensuppe und liest sie vorher durch'),
      { hour: 14.8, text: 'geht wieder zur Stempelstelle', visit: `${A}warten`, unterwegs: true }, daheim(17.6, 'faltet aus alten Anträgen Sterne'), { hour: 21.4, text: 'schläft', at: 'heim', asleep: true },
    ] },
  ],
  offers: [
    { ...DIENST, id: `${A}tisch`, kind: 'helfen', node: 'hof', roofed: true, room: [{ at: P(TISCH[0], TISCH[1] - 0.75), face: P(TISCH[0], 6), via: [P(-1.35, 2.2), P(-1.35, 0), P(-1, -0.4)] }], pose: 'arbeit', notes: ['stempelt Papier, das schon gestempelt ist. Sicher ist sicher', 'sucht den Stempel für „Stempel gefunden“', 'ruft Nummer vier auf. Es ist nur Nummer drei da', 'stempelt aus Versehen sein Butterbrot. Es ist jetzt gültig'] },
    { ...DIENST, id: `${A}pruefen`, kind: 'helfen', node: 'hof', room: [{ at: P(FORMULAR[0] - 2.3, FORMULAR[1] - 0.6), face: P(...FORMULAR) }], pose: 'schau', notes: ['prüft, ob der Schnee ordentlich ausgefüllt ist'] },
    { ...DIENST, id: `${A}warten`, kind: 'sitzen', node: 'hof', room: [{ at: P(BANK[0], BANK[1] + 0.05), face: P(BANK[0], 12), via: [P(BANK[0], BANK[1] + 1.1)], lift: BANK_H - 0.32 }], pose: 'sitz', notes: ['wartet mit Nummer drei. Nummer vier war schneller', 'hat alles dabei: Antrag, Anlage und Keks', 'wartet gern hier. Es ist so schön ordentlich'] },
    { ...DIENST, id: `${A}nummer`, kind: 'schauen', node: 'hof', room: [{ at: P(NUMMERN[0] - 0.1, NUMMERN[1] + 0.75), face: P(...NUMMERN), via: [P(-0.6, 2.75)] }], pose: 'arbeit', notes: ['zieht eine neue Nummer. Wieder die Drei'] },
    { id: `${A}anstehen`, kind: 'schauen', node: 'hof', hours: [8, 17.8], room: [{ at: P(-0.7, 2.35), face: P(...TISCH) }, { at: P(0.5, 2.5), face: P(...TISCH) }], pose: 'schau', stay: [15, 35], appeal: () => 1.5, notes: ['möchte nur kurz fragen, wo man fragen darf', 'lässt einen Schneeball beglaubigen, solange er noch rund ist', 'holt einen Stempel auf die Hand. Einfach so'] },
  ],
};
