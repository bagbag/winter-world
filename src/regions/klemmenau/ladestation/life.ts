import type { PlanStep, Stand } from '../../../sim/visit.ts';
import type { XZ } from '../../../core/path.ts';
import type { Life } from '../../contract.ts';
import { BETT, HEBEL, P, STUEHLE, TRESEN, TRITT } from './masse.ts';

const A = 'klemmenau/ladestation:', DIENST = { appeal: () => 0, stay: [900, 900] } as const;
/** Durchs Tor und links am Tresen vorbei */
const TOR: XZ = P(-0.7, 2.9), DRIN: XZ = P(-0.55, 0.9);
const stuhl = (i: number): Stand => { const [u, v] = STUEHLE[i]!; return { at: P(u, v + 0.3), face: P(u, 12), via: [P(u, v + 1.3)], sitz: 0.35 }; };
const tresen = (hour: number, text: string): PlanStep => ({ hour, text, visit: `${A}tresen` });

export const life: Life = {
  people: [{ name: 'Tankwartin Ampere', home: 'ring33', coat: 0.12, hat: 0.12, day: [
    { hour: 6.2, text: 'weckt die kleinen Batterien', visit: `${A}betten` }, tresen(7.2, 'schenkt Kakao aus'), { hour: 10.4, text: 'liest die Säulen ab', visit: `${A}ablesen` }, tresen(11.2, 'schenkt Kakao aus'),
    { hour: 15.6, text: 'sieht nach dem Auto', visit: `${A}auto` }, tresen(16.4, 'schenkt Kakao aus'), { hour: 18.6, text: 'bringt die kleinen Batterien ins Bett', visit: `${A}betten` },
    { hour: 19.8, text: 'legt selbst die Füße hoch', at: 'heim' }, { hour: 21.6, text: 'lädt auf', at: 'heim', asleep: true },
  ] }, { name: 'Fernfahrer Gähn', home: 'ring15', coat: 0.6, hat: 0.6, day: [
    { hour: 7, text: 'frühstückt mit einem offenen Auge', at: 'heim' }, { hour: 8, text: 'geht aufladen', visit: `${A}stamm`, unterwegs: true }, { hour: 12.4, text: 'isst Suppe und nickt der Suppe zu', at: 'heim' },
    { hour: 14, text: 'geht noch einmal aufladen', visit: `${A}stamm`, unterwegs: true }, { hour: 19, text: 'ruht sich vom Ausruhen aus', at: 'heim' }, { hour: 20.4, text: 'schläft', at: 'heim', asleep: true },
  ] }, { name: 'Flitz Ampere', kind: 'kind', home: 'ring33', coat: 0.12, day: [
    { hour: 7.4, text: 'ist schon wieder voll', at: 'heim' }, { hour: 8.6, text: 'geht den Hebel anschauen', visit: `${A}hebel`, unterwegs: true }, { hour: 10.2, text: 'soll stillsitzen', visit: `${A}stillsitzen` }, { hour: 12.2, text: 'isst im Laufen', at: 'heim' },
    { hour: 14.2, text: 'soll noch einmal stillsitzen', visit: `${A}stillsitzen` }, { hour: 16, text: 'geht den Hebel anschauen', visit: `${A}hebel`, unterwegs: true }, { hour: 18, text: 'rennt im Kreis, um leer zu werden', at: 'heim' }, { hour: 19.8, text: 'schläft', at: 'heim', asleep: true },
  ] }],
  offers: [
    { ...DIENST, id: `${A}tresen`, kind: 'helfen', node: 'hof', roofed: true, room: [{ at: P(TRESEN[0], TRESEN[1] - 0.72), face: P(TRESEN[0], 6), via: [TOR, DRIN, P(-0.55, 0)], lift: TRITT }], pose: 'arbeit', notes: ['kocht Kakao mit genau neun Volt', 'füllt Becher und Leute wieder auf', 'fragt jeden Gast: Normal, Super oder mit Sahne?'] },
    { ...DIENST, id: `${A}betten`, kind: 'helfen', node: 'hof', roofed: true, room: [{ at: P(BETT[0] + 0.2, BETT[1] + 0.95), face: P(BETT[0] + 0.2, BETT[1] - 1), via: [TOR, DRIN] }], pose: 'arbeit', notes: ['deckt die kleinen Batterien zu. Eine will noch leuchten', 'liest eine Gutenachtgeschichte vor. Sie handelt von einer Steckdose'] },
    { ...DIENST, id: `${A}ablesen`, kind: 'helfen', node: 'hof', room: [{ at: P(5.25, 4.1), face: P(5.25, 1) }], pose: 'schau', notes: ['liest die Säulen ab. Der mittlere Gast ist fast voll'] },
    { ...DIENST, id: `${A}auto`, kind: 'helfen', node: 'hof', room: [{ at: P(-3.2, 3.8), face: P(-4.5, 2.8), via: [P(-1.2, 4.8), P(-2.8, 4.6)] }], pose: 'arbeit', notes: ['putzt dem Auto den Schlaf aus den Scheinwerfern'] },

    // Zwei Stühle haben ihre Stammgäste, der mittlere ist für alle.
    { ...DIENST, id: `${A}stamm`, kind: 'sitzen', node: 'hof', room: [stuhl(0)], pose: 'schlaf', notes: ['lädt seit gestern und steht auf zwölf Prozent', 'wartet auf sein Auto. Das Auto wartet auf ihn'] },
    { ...DIENST, id: `${A}stillsitzen`, kind: 'sitzen', node: 'hof', room: [stuhl(2)], pose: 'sitz', hold: 'becher', notes: ['soll stillsitzen, bis die Säule grün ist. Sie ist seit einer Stunde grün', 'zählt bis hundert. Bei elf geht es von vorn los'] },
    { id: `${A}stuhl`, kind: 'sitzen', node: 'hof', hours: [7.2, 21], room: [stuhl(1)], pose: 'sitz', hold: 'becher', stay: [22, 48], appeal: () => 2, notes: ['steht auf 40 Prozent. Der Kakao zieht schon', 'war ganz leer und blinkt wieder', 'ist längst voll und verrät es keinem'] },
    { id: `${A}kakao`, kind: 'essen', node: 'hof', hours: [7.2, 18.4], room: [{ at: P(0.4, 2.35), face: P(TRESEN[0], TRESEN[1]) }, { at: P(1.25, 2.5), face: P(TRESEN[0], TRESEN[1]) }], pose: 'schau', hold: 'becher', stay: [14, 30], notes: ['tankt Kakao und wischt sich die Quittung vom Mund', 'nimmt Super. Der hat zwei Marshmallows'] },
    { ...DIENST, id: `${A}hebel`, kind: 'schauen', node: 'hof', room: [{ at: P(HEBEL[0], HEBEL[1] + 0.95), face: P(...HEBEL) }], pose: 'schau', notes: ['darf den Hebel nicht ziehen. Nur schauen. Nur ganz kurz'] },
  ],
};
