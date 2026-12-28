import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, OfferId, Script, Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { ARBEIT, besetzt, geht, stürmt, tut } from '../ablauf.ts';
import { GASTHOF, plan } from './plan.ts';

const [X, , Z] = GASTHOF, vorTür = plan.walk!.nodes['tür']!;
const TERRASSE: OfferId = 'streichholzwald/kalter-ofen:terrasse', STAMMPLATZ: OfferId = 'streichholzwald/kalter-ofen:stammplatz';

/** Tische wie im Modell: Mitte, und von wo Kühl serviert. Den linken bedient der Schneemann, dort kommt sie nicht durch. */
type Tisch = { readonly mitte: XZ; readonly servieren?: readonly XZ[] };
const LINKS: Tisch = { mitte: [X - 3.1, Z + 5.6] }, MITTE: Tisch = { mitte: [X - 0.5, Z + 5.9], servieren: [[X, Z + 4.7]] }, RECHTS: Tisch = { mitte: [X + 2.2, Z + 5.8], servieren: [[X + 1.1, Z + 4.1], [X + 2.1, Z + 4.7]] };
/** Von vorn an der Terrasse entlang bis vor den Hocker, dann gerade hinein */
const hocker = (t: Tisch, x: number, z: number): Stand => ({ at: [x, z], face: t.mitte, via: [[x, Z + 7.7]], lift: 0.24 });
const plätze: readonly Stand[] = [hocker(LINKS, -220.27, 32.05), hocker(LINKS, -218.41, 31.82), hocker(MITTE, -217.25, 32.68), hocker(RECHTS, -213.21, 30.99), hocker(RECHTS, -214.02, 32.68)];
const amTisch = (p: Person): Tisch => [LINKS, MITTE, RECHTS].reduce((a, b) => (Math.hypot(p.x - a.mitte[0], p.z - a.mitte[1]) < Math.hypot(p.x - b.mitte[0], p.z - b.mitte[1]) ? a : b));

/** Sitzt und wartet auf den Eistee. Kommt niemand, tut es auch das Glas vom Tisch. */
function* einkehren(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world, seit = w.time, text = p.note, selbst = s!.face === LINKS.mitte;
  try {
    while (!a.over(p)) {
      if (!p.hold && (selbst || w.time - seit > 25)) p.hold = 'becher';
      yield* a.stay(p, 0.5, p.hold ? text : 'hat etwas Warmes bestellt und ahnt schon', 'sitz', s!.face);
    }
  } finally {
    p.hold = '';
  }
}

const gäste = (w: World): Person[] => [...besetzt(w, TERRASSE), ...besetzt(w, STAMMPLATZ)].filter((p) => p.pose === 'sitz');
/** Drinnen am Tresen. Für jeden neuen Gast heraus, sonst ab und zu an die Tür. Beginnt und endet drinnen. */
function* wirtin(p: Person, a: Acting): Script {
  const w = a.world, drinnen = p.within, r = p.circle.visit;
  const heraus = function* (note: string): Script {
    p.note = note;
    p.within = '';
    p.visible = true;
    p.fade = 4;
    yield* a.line(p, vorTür);
  };
  const hinein = function* (): Script {
    yield* geht(p, a, 'geht wieder hinein, ins Warme. Also ins weniger Kalte', [vorTür, [X, Z + 3.35]]);
    p.visible = false;
    p.within = drinnen;
    p.hold = '';
  };
  let frei = w.time + r.range(4, 10);
  while (!a.over(p)) {
    p.note = 'steht am Tresen und poliert Eiswürfel';
    const gast = stürmt(w) ? undefined : gäste(w).find((q) => !q.hold && amTisch(q).servieren);
    if (gast) {
      const { servieren, mitte } = amTisch(gast);
      yield* w.wait(1.5);
      const note = `bringt ${gast.name} Eistee und eine Decke`;
      yield* heraus(note);
      p.hold = 'becher';
      yield* geht(p, a, note, servieren!);
      yield* a.stay(p, 2, 'stellt das Glas hin. Vorsicht, kalt', 'arbeit', mitte);
      p.hold = '';
      if (gast.pose === 'sitz') gast.hold = 'becher';
      if (gäste(w).length > 1) {
        const hörer = gäste(w);
        for (const q of hörer) q.mood = 'staunt';
        yield* tut(p, a, 5, 'hört kurz zu und weiß es eine Nummer schlimmer', 'plauder', mitte);
        for (const q of hörer) if (q.mood === 'staunt') q.mood = 'ruhig';
      }
      if (servieren!.length > 1) yield* a.line(p, servieren![0]!);
      yield* hinein();
      frei = w.time + r.range(12, 25);
    } else if (w.time > frei && !stürmt(w)) {
      const note = 'steht in der Tür und hört zu, auch wenn niemand etwas sagt';
      yield* heraus(note);
      yield* tut(p, a, r.range(6, 11), note, 'schau', [X, Z + 12]);
      yield* hinein();
      frei = w.time + r.range(35, 80);
    } else yield* w.wait(0.5);
  }
}

const mahlzeit = ['trinkt Eistee unter zwei Decken', 'isst kalte Suppe und lobt die Decke', 'rührt den Eistee um, damit er nicht festfriert'] as const;
export const life: Life = {
  people: [
    { name: 'Wirtin Kühl', home: 'gasthof', coat: 0.54, day: [
      { hour: 7, text: 'lüftet, bis es innen so kalt ist wie außen', at: 'heim' },
      { hour: 10, text: 'schließt auf', visit: 'streichholzwald/kalter-ofen:wirtin' },
      { hour: 23.2, text: 'schläft bei offenem Fenster', at: 'heim', asleep: true },
    ] },
    { name: 'Kurgast Frostel', home: 'gasthof', coat: 0.6, day: [
      { hour: 8.2, text: 'nimmt ein Fußbad mit Eiswürfeln', at: 'heim' },
      { hour: 10.2, text: 'geht zu Tisch', unterwegs: true, visit: ['essen'] },
      { hour: 13, text: 'wärmt sich am Ofen, der nie an war', visit: 'streichholzwald/kalter-ofen:ofen' },
      { hour: 14, text: 'geht zu Tisch', unterwegs: true, visit: ['essen'] },
      { hour: 22, text: 'schläft unter fünf Decken und nennt es Kur', at: 'heim', asleep: true },
    ] },
    { name: 'Dauergast Klamm', home: 'gasthof', coat: 0.78, day: [
      { hour: 9, text: 'sucht den zweiten Handschuh', at: 'heim' },
      { hour: 10.6, text: 'geht zu Tisch', unterwegs: true, visit: ['essen'] },
      { hour: 15, text: 'prüft, ob der Ofen inzwischen an ist', visit: 'streichholzwald/kalter-ofen:ofen' },
      { hour: 15.7, text: 'geht zu Tisch', unterwegs: true, visit: ['essen'] },
      { hour: 22.5, text: 'schläft. Seit drei Jahren nur noch diese eine Nacht', at: 'heim', asleep: true },
    ] },
    { name: 'Vertreterin Zünd', home: 'gasthof', coat: 0.93, day: [
      { hour: 8.6, text: 'sortiert Muster für Reibflächen. Vorführen darf sie hier nichts', at: 'heim' },
      { hour: 10.4, text: 'geht zu Tisch', unterwegs: true, visit: ['essen'] },
      { hour: 12, text: 'betrachtet den Ofen mit beruflichem Interesse', visit: 'streichholzwald/kalter-ofen:ofen' },
      { hour: 12.8, text: 'geht zu Tisch', unterwegs: true, visit: ['essen'] },
      { hour: 21.6, text: 'schläft neben dem verschlossenen Musterkoffer', at: 'heim', asleep: true },
    ] },
  ],
  offers: [
    { id: 'streichholzwald/kalter-ofen:wirtin', kind: 'helfen', node: 'tür', inside: 'gasthof', room: 1, ...ARBEIT, notes: ['schließt auf'], script: wirtin },
    { id: TERRASSE, kind: 'essen', node: 'ofen', room: plätze, stay: [30, 70], hours: [10, 22.5], notes: mahlzeit, script: einkehren },
    { id: STAMMPLATZ, kind: 'essen', node: 'ofen', room: [hocker(MITTE, -215.73, 31.59)], ...ARBEIT, hours: [10, 22.5], notes: ['sitzt am Stammplatz. Der Tisch ist zu kurz', 'riecht am Hocker: Fichte, zufrieden'], script: einkehren },
    { id: 'streichholzwald/kalter-ofen:stube', kind: 'essen', node: 'tür', inside: 'gasthof', room: 8, stay: [28, 62], hours: [10, 23], notes: ['sitzt in der Stube und behält den Mantel an', 'löffelt kalte Suppe'] },
    { id: 'streichholzwald/kalter-ofen:ofen', kind: 'schauen', node: 'ofenplatz', room: [-210.8, -209.8].map((x): Stand => ({ at: [x, 29.7], face: [x, 26] })), stay: [8, 16], hours: [10, 22], notes: ['hält die Hände an den Ofen. Aus Gewohnheit', 'liest das Schild. Der Ofen war noch nie an'] },
  ],
};
