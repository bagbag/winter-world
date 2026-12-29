import type { Stand } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { von } from '../ort.ts';
import { zählen } from '../schafweide/zaehlen.ts';

/** Punkte in der Spinnerei, an der Bank und um den Brunnen, gerechnet wie die Modelle */
const haus = von(-235, 125, 0), bank = von(-205, 130, 0.25), leine = von(-251.5, 128, 0.35);
const tisch = haus(-5.6, 0.6);
const HOCKER: Stand = { at: haus(-4.8, 1.36), face: tisch, via: [haus(-4.9, 3)], sitz: 0.51 };

/** Mutter Masche und das Dorf unter den Mützen */
export const life: Life = {
  people: [
    {
      name: 'Mutter Masche', home: 'zwei-rechts', coat: 0.95,
      day: [
        { hour: 6.5, text: 'sucht ihre Brille. Sie hat sie auf', at: 'heim' },
        { hour: 8, text: 'geht ans große Rad', unterwegs: true, visit: 'wollweiden/spinnerei:rad' },
        { hour: 10.2, text: 'setzt sich an den Webstuhl', visit: 'wollweiden/spinnerei:webstuhl' },
        { hour: 12.9, text: 'ist auf dem Weg zu ihrer Bank', unterwegs: true, visit: 'wollweiden/spinnerei:strickbank' },
        { hour: 19.3, text: 'sieht nach, ob Zwirn gegessen hat', unterwegs: true, visit: 'wollweiden/spinnerei:tellerwache' },
        { hour: 21, text: 'schläft. Die Nadeln liegen griffbereit', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Färberin Krapp', home: 'eine-fallen', coat: 0.62,
      day: [
        { hour: 7, text: 'wäscht sich die Hände. Sie bleiben blau', at: 'heim' },
        { hour: 8.8, text: 'geht zu den Kesseln', unterwegs: true, visit: 'wollweiden/spinnerei:kessel' },
        { hour: 12.4, text: 'macht Mittag', visit: ['sitzen', 'schauen'] },
        { hour: 14, text: 'geht wieder zu den Kesseln', unterwegs: true, visit: 'wollweiden/spinnerei:kessel' },
        { hour: 16.4, text: 'vergleicht den Himmel mit ihrem Blau', visit: ['schauen', 'sitzen'] },
        { hour: 20.5, text: 'träumt vielleicht blau', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Packer Ballen', home: 'eine-fallen', coat: 0.33,
      day: [
        { hour: 6, text: 'frühstückt im Stehen', at: 'heim' },
        { hour: 7.4, text: 'geht zur Rampe', unterwegs: true, visit: 'wollweiden/spinnerei:rampe' },
        { hour: 12, text: 'macht Mittag', visit: ['sitzen', 'schauen'] },
        { hour: 13.4, text: 'geht zur Rampe', unterwegs: true, visit: 'wollweiden/spinnerei:rampe' },
        { hour: 17.2, text: 'hat Feierabend und noch Schwung', unterwegs: true, visit: ['schauen', 'sitzen'] },
        { hour: 21.5, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Häkel-Hanne', home: 'zwei-links', coat: 0.8,
      day: [
        { hour: 6.4, text: 'sortiert Socken. Eine bleibt immer übrig', at: 'heim' },
        { hour: 8.2, text: 'geht zur Leine', unterwegs: true, visit: 'wollweiden/spinnerei:leine' },
        { hour: 11.2, text: 'holt Mehl bei Wanda', unterwegs: true, visit: 'wollweiden/muehlen:mehl' },
        { hour: 14.5, text: 'geht vor die Tür', unterwegs: true, visit: ['schauen', 'sitzen'] },
        { hour: 18.5, text: 'zählt Kinder und kommt auf zwei', at: 'heim' },
        { hour: 21.8, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      // Hat keinen Dienst und darf deshalb verreisen (../../reisen.ts).
      name: 'Oma Flausch', home: 'zwei-links', coat: 0.9, hat: 0.55,
      day: [
        { hour: 6.8, text: 'ribbelt auf, was sie gestern gestrickt hat', at: 'heim' },
        { hour: 9.4, text: 'geht an die Luft. Die ist hier kratzig', unterwegs: true, visit: ['sitzen', 'schauen'] },
        { hour: 11.6, text: 'kocht Nudeln und zieht keine Fäden', at: 'heim' },
        { hour: 14.6, text: 'sieht nach, was die Enkel verknoten', unterwegs: true, visit: ['schauen', 'sitzen'] },
        { hour: 16.8, text: 'liest Litze und Troddel vor. Alle Schafe kommen vor', at: 'heim' },
        { hour: 20.8, text: 'schläft unter elf Decken, alle selbst gestrickt', at: 'heim', asleep: true },
      ],
    },
    ...([['Litze', 0.08], ['Troddel', 0.52]] as const).map(([name, coat], i) => ({
      name, kind: 'kind', home: 'zwei-links', coat,
      day: [
        { hour: 7.2, text: 'zieht zwei verschiedene Handschuhe an', at: 'heim' },
        { hour: 8.4 + i * 0.3, text: 'muss dringend nach draußen', unterwegs: true, visit: ['spielen', 'schauen'] },
        { hour: 12.5, text: 'isst Nudeln. Es sind keine Fäden', at: 'heim' },
        { hour: 14 + i * 0.2, text: 'muss wieder nach draußen', unterwegs: true, visit: ['spielen', 'schauen', 'sitzen'] },
        { hour: 17.6, text: 'erzählt, wie viele Schafe es wirklich sind', at: 'heim' },
        { hour: 19.5, text: 'schläft', at: 'heim', asleep: true },
      ],
    } as const)),
  ],
  offers: [
    {
      id: 'wollweiden/spinnerei:rad', kind: 'helfen', node: 'platz', room: [{ at: haus(3.75, 5), face: haus(3.75, 3.7) }],
      stay: [900, 900], appeal: () => 0, pose: 'arbeit', notes: ['spinnt. Das Rad ist größer als das Haus. Dem Haus hat das noch keiner gesagt', 'spinnt am großen Rad und lässt nichts fallen'],
    },
    {
      // Hängt mit dem großen Rad an einer Welle
      id: 'wollweiden/spinnerei:webstuhl', kind: 'helfen', node: 'stube', room: [{ at: haus(-1.38, -0.12), face: haus(-0.95, -1.5), via: [haus(-1.2, 3.2), haus(-1.2, 1.3)], sitz: 0.63 }],
      stay: [900, 900], appeal: () => 0, roofed: true, pose: 'werkelt', notes: ['webt zwei rechts, zwei links', 'webt und zählt nicht mit. Das macht der Webstuhl'],
    },
    {
      id: 'wollweiden/spinnerei:strickbank', kind: 'helfen', node: 'bank', room: [{ at: bank(-0.35, 0.15), face: bank(-0.35, 4), sitz: 0.54 }],
      stay: [900, 900], appeal: () => 0, pose: 'strick', hold: 'strickzeug', notes: ['strickt am langen Schal. Noch zwölf Reihen', 'strickt. „Komme gleich“, steht auf dem Schild'],
    },
    {
      id: 'wollweiden/spinnerei:bank', kind: 'sitzen', node: 'bank', room: [{ at: bank(0.6, 0.15), face: bank(0.6, 4), sitz: 0.47 }],
      stay: [30, 80], hours: [11, 18.5], notes: ['sitzt daneben und zählt Reihen', 'hält das Knäuel. Es wird nicht kleiner', 'hat gefragt, für wen der Schal ist. Er ist für länger'],
    },
    {
      id: 'wollweiden/spinnerei:zwirns-platz', kind: 'helfen', node: 'stube', room: [{ at: haus(-6.5, 1.06), face: tisch, via: [haus(-6.1, 3)], sitz: 0.51 }],
      stay: [900, 900], appeal: () => 0, roofed: true, bring: 'laterne', notes: ['zählt Schafe'],
      *script(p, a) {
        p.hold = '';
        yield* a.stay(p, 8, 'erzählt von neun Schafen und noch welchen', 'plauder', haus(-4.8, 1.36));
        while (!a.over(p)) yield* zählen(p, a, 'schläft vor dem zugedeckten Teller');
      },
    },
    {
      id: 'wollweiden/spinnerei:knopftisch', kind: 'sitzen', node: 'stube', room: [HOCKER],
      stay: [30, 80], hours: [9, 18], roofed: true, notes: ['sitzt am Knopftisch und zieht an keinem Faden', 'sucht den Knopf, der hier Tisch heißt'],
    },
    {
      // Derselbe Hocker wie eben, ab 18 Uhr nur noch für Masche
      id: 'wollweiden/spinnerei:tellerwache', kind: 'helfen', node: 'stube', room: [HOCKER],
      stay: [900, 900], hours: [18.2, 6], appeal: () => 0, roofed: true, pose: 'sitz', notes: ['hat den Teller zugedeckt und zählt leise bis vierzehn', 'passt auf, dass Zwirn nicht vom Hocker fällt'],
    },
    {
      id: 'wollweiden/spinnerei:kessel', kind: 'helfen', node: 'leine', room: [{ at: haus(-9.45, 1.05), face: haus(-9.45, -0.2), via: [haus(-10.3, 3.4), haus(-10.25, 1.4)] }],
      stay: [900, 900], appeal: () => 0, roofed: true, pose: 'arbeit', notes: ['rührt im Kessel „Vielleicht blau“', 'rührt. Es wird eine Farbe, so viel steht fest'],
    },
    {
      id: 'wollweiden/spinnerei:rampe', kind: 'helfen', node: 'rampe', room: [{ at: haus(8.25, -0.7), face: haus(8.2, 0.6), via: [haus(8.2, 3), haus(8.05, 1.6), haus(7.28, 1.2), haus(7.28, -0.5)] }],
      stay: [900, 900], appeal: () => 0, notes: ['packt Band auf die Rampe'],
      *script(p, a) {
        while (!a.over(p)) {
          yield* a.stay(p, p.circle.visit.range(10, 18), 'wickelt Band auf Rollen und zählt nur die ganzen', 'arbeit', haus(8.2, 0.6));
          if (!a.over(p)) yield* a.stay(p, p.circle.visit.range(5, 9), 'hält Ausschau nach dem Langen Samstag', 'schau', haus(14, -10));
        }
      },
    },
    {
      id: 'wollweiden/spinnerei:leine', kind: 'helfen', node: 'leine', room: [{ at: leine(1.2, 1.1), face: leine(1.2, 0) }],
      stay: [900, 900], hours: [7.5, 17], appeal: () => 0, pose: 'arbeit', notes: ['hängt Garn auf und nimmt Socken ab', 'sucht die zweite Socke'],
    },
    {
      id: 'wollweiden/spinnerei:brunnen', kind: 'schauen', node: 'brunnen', room: [{ at: [-233.2, 139], face: [-230, 138.5] }, { at: [-232.4, 140.8], face: [-230, 138.5] }, { at: [-232.6, 136.5], face: [-230, 138.5] }],
      stay: [15, 40], hours: [7, 21], notes: ['sieht dem Garn beim Fallen zu', 'wirft einen Knopf hinein und wünscht sich den zweiten'],
    },
    {
      id: 'wollweiden/spinnerei:schneeball', kind: 'spielen', node: 'platz', room: [{ at: [-228.4, 134.4], face: [-227.2, 134.4] }, { at: [-227.2, 134.4], face: [-228.4, 134.4] }],
      stay: [20, 45], hours: [8, 18], appeal: (p) => (p.kind === 'kind' ? 2 : 0), pose: 'wirf', hold: 'schneeball', notes: ['wirft einen Schneeball und duckt sich vorher', 'behauptet, der letzte habe gezählt'],
    },
  ],
};
