import type { Life } from '../../contract.ts';
import { von } from '../ort.ts';
import { LEITER, feierabend, mahlen, säcke } from './mahlen.ts';
import { STEG } from './masse.ts';

const ritsch = von(-190, 122, 0.22), ratsch = von(-175, 126, 0.04), rutsch = von(-158, 124, -0.16), tafel = von(-182.6, 131, 0.15), steg = von(STEG.x, STEG.z, STEG.ry);

/** Müllerin Wanda und ihre drei Mühlen */
export const life: Life = {
  people: [{
    name: 'Müllerin Wanda', home: 'rutsch', coat: 0.56,
    day: [
      { hour: 5.2, text: 'geht zur Windtafel', unterwegs: true, visit: 'wollweiden/muehlen:tafel' },
      { hour: 6, text: 'geht zu Ritsch, der drängelt', unterwegs: true, visit: 'wollweiden/muehlen:ritsch' },
      { hour: 8.4, text: 'geht zu Ratsch, der hält sich an Regeln', unterwegs: true, visit: 'wollweiden/muehlen:ratsch' },
      { hour: 11.2, text: 'geht zu Rutsch. Der hat Zeit', unterwegs: true, visit: 'wollweiden/muehlen:säcke' },
      { hour: 13.8, text: 'geht auf den Steg und wartet auf niemanden', unterwegs: true, visit: 'wollweiden/muehlen:stegbank' },
      { hour: 17.2, text: 'geht wieder zu Ratsch', unterwegs: true, visit: 'wollweiden/muehlen:ratsch' },
      { hour: 18.8, text: 'steigt in ihre Wohnung', unterwegs: true, visit: 'wollweiden/muehlen:wohnung' },
      { hour: 21, text: 'schläft. Bei Wind besser', at: 'heim', asleep: true },
    ],
  }],
  offers: [
    {
      id: 'wollweiden/muehlen:tafel', kind: 'helfen', node: 'windtafel', room: [{ at: tafel(0, 1.45), face: tafel(0, 0) }],
      stay: [900, 900], appeal: () => 0, notes: ['liest die Windtafel'],
      *script(p, a) {
        while (!a.over(p)) {
          yield* a.stay(p, 5, 'liest, was der Wind versprochen hat', 'schau', tafel(0, 0));
          p.mood = 'grantig';
          yield* a.stay(p, 4, 'redet dem Wind ins Gewissen', 'plauder', tafel(-3, 4));
          p.mood = 'ruhig';
        }
      },
    },
    {
      id: 'wollweiden/muehlen:ritsch', kind: 'helfen', node: 'ritsch', room: [{ at: ritsch(0.2, 1.5), face: ritsch(0, -0.35), via: [ritsch(0.1, 4.3), ritsch(0.1, 2.4)] }],
      stay: [900, 900], appeal: () => 0, roofed: true, notes: ['mahlt'],
      script: (p, a) => mahlen(p, a, ritsch(0, -0.35), ['mahlt grob und schnell', 'sagt Ritsch, er soll langsam machen']),
    },
    {
      id: 'wollweiden/muehlen:ratsch', kind: 'helfen', node: 'ratsch', room: [{ at: ratsch(-1.1, 1.45), face: ratsch(-1.86, 0), via: [ratsch(-1.36, 5.5), ratsch(-1.36, 2.1)] }],
      stay: [900, 900], appeal: () => 0, roofed: true, notes: ['mahlt'],
      script: (p, a) => mahlen(p, a, ratsch(-1.86, 0), ['prüft das feine Mehl zwischen zwei Fingern', 'zählt die Klicks. Es sind immer gleich viele']),
    },
    {
      id: 'wollweiden/muehlen:säcke', kind: 'helfen', node: 'rutsch', room: [{ at: rutsch(0.85, 4.95), face: rutsch(2.2, 5.05), via: [rutsch(-1.45, 6.4), rutsch(-1.1, 5.1)] }],
      stay: [900, 900], appeal: () => 0, notes: ['fängt Säcke'],
      script: (p, a) => säcke(p, a, rutsch(2.2, 5.05), rutsch(4.2, 1.6)),
    },
    {
      id: 'wollweiden/muehlen:wohnung', kind: 'helfen', node: 'tür:rutsch', room: [LEITER],
      stay: [900, 900], appeal: () => 0, roofed: true, notes: ['steigt die Leiter hinauf'], script: feierabend,
    },
    {
      id: 'wollweiden/muehlen:stegbank', kind: 'sitzen', node: 'stegbank', room: [0.1, 0.9].map((x) => ({ at: steg(x, 12.92), face: steg(x, 20), via: [steg(1.7, 13.6), steg(x, 13.6)], lift: 0.22 })),
      stay: [30, 80], hours: [10, 17], notes: ['schaut aufs Meer. Das Boot kommt schon', 'sitzt auf dem Steg und wartet ausdrücklich nicht'],
    },
    {
      id: 'wollweiden/muehlen:mehl', kind: 'kaufen', node: 'rutsch', room: [{ at: rutsch(-0.3, 7.35), face: rutsch(0.45, 6.4) }],
      stay: [12, 25], hours: [8, 18], take: 'tüte', notes: ['holt Mehl und bekommt eine Meinung dazu', 'nimmt das feine Mehl. Das grobe sieht genauso aus'],
    },
    {
      id: 'wollweiden/muehlen:zusehen', kind: 'schauen', node: 'hof', room: [{ at: [-179.6, 134.2], face: [-175, 127] }, { at: [-184, 134.4], face: [-189, 124] }],
      stay: [20, 50], hours: [7, 18], notes: ['fragt sich, welche Mühle recht hat', 'findet, dass Ritsch angibt'],
    },
  ],
};
