import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Offer, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { gleite, setze } from '../../gleiten.ts';
import { DIENST, KORB, KORB_HAENGT, at, imWetter } from '../ort.ts';
import { abfahrt, stand } from './fahrplan.ts';
import { AMTSWEG, BAHN, FAHRERSTAND, LAGE, RUTSCHE_V, SITZE, STEIG, THEKENTRITT } from './masse.ts';
import { amSteig, eingesetzt, haelt, mitfahren, type Platz } from './mitfahren.ts';

const B = (u: number, v: number): XZ => at(LAGE.bergstation, u, v), T = (u: number, v: number): XZ => at(LAGE.talstation, u, v);
const W = (u: number, v: number): XZ => at(LAGE.werkstatt, u, v), H = (u: number, v: number): XZ => at(LAGE.huette, u, v);
const L = (u: number, v: number): XZ => at(LAGE.sackladen, u, v), K = (u: number, v: number): XZ => at(LAGE.klecks, u, v), S = (u: number, v: number): XZ => at(LAGE.spachtelturm, u, v);
/** Um den Quirlbrunnen, Winkel wie die Bänke in oberputz.ts */
const Q = (a: number, r: number): XZ => at(LAGE.quirlbrunnen, Math.sin(a) * r, Math.cos(a) * r);

/* ------------------------------------------------------------- Fahrdienst */
/** So lange vor der Abfahrt steigt man ein, in Weltstunden: Haken zuerst, dann die hinten Sitzenden. */
const EINSTIEG = { haken: 0.24, innen: 0.16, aussen: 0.1 } as const;
const HAKEN: Platz = { abteil: 0, at: FAHRERSTAND, ry: 0 };
/** Vom Führerstand über den Amtsweg zum Korb und zurück. Flott, denn um 14 Uhr geht es wieder hinunter. */
const TOPFWEG: readonly XZ[] = [B(3.4, 2), B(4.6, 1.5), B(4.6, -1.2), ...AMTSWEG.slice(0, -1).map(([x, , z]): XZ => [x, z]), [17.6, -195.8], KORB], FLOTT = 2.1;
const bald = (w: World, vor: number): boolean => w.hour >= (abfahrt(w.hour) ?? Infinity) - vor;

function* wege(p: Person, a: Acting, weg: readonly XZ[]): Script {
  for (const q of weg) yield* a.line(p, q, FLOTT);
}
/** Zähne wachsen. Um 12.4 Uhr kommt aber die Suppe mit an, die muss zuerst in den Korb. */
function* oben(p: Person, a: Acting): Script {
  const w = a.world, platz = amSteig('berg', HAKEN), zurueck: XZ = [platz.x, platz.z], wagen: XZ = [platz.x, LAGE.bergstation[2]];
  if (w.hour > 12 && w.hour < 12.8) {
    p.hold = 'eimer';
    p.note = 'trägt Siebecks Suppe zum Korb';
    yield* wege(p, a, TOPFWEG);
    yield* a.stay(p, 7, 'stellt den Topf in den Korb und nimmt die alten Vorhersagen mit', 'arbeit', KORB_HAENGT);
    p.hold = 'brief';
    p.note = 'liest die alten Vorhersagen. Zum Anheizen taugen sie';
    yield* wege(p, a, [...TOPFWEG.slice(0, -1).reverse(), zurueck]);
    p.hold = '';
  }
  while (!bald(w, EINSTIEG.haken)) yield* a.stay(p, 0.4, 'wachst die Zähne. Offen gleiten sie, geschlossen halten sie', 'arbeit', wagen);
}
/** Fährt nach dem Fahrplan, nicht nach dem eigenen Kopf: Der Wagen folgt der Uhr, Haken steht darin. Feierabend ist nur im Tal. */
function* fahrdienst(p: Person, a: Acting): Script {
  const w = a.world, P = w.people, steig = amSteig('tal', HAKEN);
  while (!a.over(p) || haelt(w.hour) !== 'tal') {
    const ort = haelt(w.hour);
    if (ort === 'tal' && !bald(w, EINSTIEG.haken)) {
      if (Math.hypot(p.x - steig.x, p.z - steig.z) > 0.1) yield* a.line(p, [steig.x, steig.z]);
      yield* a.stay(p, 0.4, abfahrt(w.hour) === null ? 'zählt die Zähne nach. Es sind noch alle' : 'hält die Kette auf und schaut auf die Uhr', 'steh', T(5, -5));
      continue;
    }
    if (ort === 'berg' && eingesetzt(p)) setze(P, p, amSteig('berg', HAKEN), 'steh');
    if (ort !== 'berg' || bald(w, EINSTIEG.haken)) {
      p.note = ort === 'berg' || (ort === null && stand(w.hour).seite === 1) ? 'fährt hinunter und zieht hinter sich zu' : 'fährt hinauf. Vor ihm geht es auf';
      yield* mitfahren(P, p, HAKEN, 'arbeit');
    } else yield* oben(p, a);
  }
  yield* a.line(p, T(4.4, -3.5));
}

/* -------------------------------------------------------------- Fahrgäste */
/** Je Sitz ein Stand auf dem Bergbahnsteig. Wer weiter innen sitzt, wartet weiter hinten und steigt eher ein. */
const PLAETZE = SITZE.map(({ at: s, ry }) => {
  const platz: Platz = { abteil: 1, at: [s[0], STEIG + 0.17, s[2]], ry }, innen = s[0] > 0, quer = innen ? 2.9 : 2.1, da = amSteig('berg', platz, quer), blick = amSteig('berg', platz, 0);
  return { platz, quer, vor: innen ? EINSTIEG.innen : EINSTIEG.aussen, stand: { at: [da.x, da.z], face: [blick.x, blick.z] } satisfies Stand };
});
/** Hinunter und gleich wieder hinauf. Das ist kein Umweg, das ist der Ausflug. */
function* ausflug(p: Person, a: Acting, steig: Stand | null): Script {
  const { platz, quer, vor } = PLAETZE.find((q) => q.stand === steig)!, w = a.world, P = w.people, unten = amSteig('tal', platz, quer);
  let dabei = eingesetzt(p) && haelt(w.hour) !== 'berg';
  if (dabei && haelt(w.hour) === 'tal') setze(P, p, unten, 'steh');
  while (dabei || !a.over(p)) {
    const ort = haelt(w.hour);
    if (dabei && ort === 'berg') return;
    // Einsteigen kann nur, wer an derselben Station steht wie der Wagen. Wer ihn verpasst hat, wartet oben auf den nächsten.
    if (ort === null ? !dabei : ort !== (dabei ? 'tal' : 'berg') || !bald(w, vor)) {
      const [note, ziel] = dabei ? ['sieht unten nach, ob alles noch da ist', T(9, -5)] as const : ['wartet auf die Bahn. Sie geht auf und zu', steig!.face] as const;
      yield* a.stay(p, 0.4, note, 'steh', ziel);
      continue;
    }
    p.note = ort === 'berg' || (ort === null && stand(w.hour).seite === 1) ? 'fährt hinunter, um wieder hinauffahren zu können' : p.kind === 'kind' ? 'zählt Zähne und fängt immer wieder von vorn an' : 'fährt hinauf und hält den Hut fest';
    yield* mitfahren(P, p, platz, 'sitz', quer);
    dabei = haelt(w.hour) === 'tal';
  }
}

/* ----------------------------------------------------------- Klecksrutsche */
const hoch = (u: number, y: number, v: number): readonly [number, number, number] => { const [x, z] = K(u, v); return [x, LAGE.klecks[1] + y, z]; };
function* rutschen(p: Person, a: Acting, stand: Stand | null): Script {
  const P = a.world.people;
  do {
    p.note = 'steigt auf den Klecks';
    for (const q of [K(2.9, 4), K(3.5, 1), K(3.2, RUTSCHE_V)]) yield* a.line(p, q);
    yield* gleite(P, p, [hoch(2.5, 0.3, RUTSCHE_V), hoch(1.26, 2.25, RUTSCHE_V), hoch(0, 2.35, RUTSCHE_V)], 1.1);
    p.note = 'rutscht';
    p.mood = 'lacht';
    // Sitzend liegt die Hüfte höher als die Bahn, die Figur also um die Sitzhöhe darunter.
    yield* gleite(P, p, BAHN.map(([z, y]) => hoch(0, y - 0.25, z)), 3.2, 'sitz');
    p.mood = 'froh';
    if (stand) yield* a.line(p, stand.at);
    yield* a.stay(p, 2, 'klopft sich den Gips ab. Den meisten', 'arbeit', stand?.face);
  } while (!a.over(p));
}

/* ---------------------------------------------------------------- Angebote */
const bank = (a: number, via: readonly number[]): Stand[] => [-0.42, 0.42].map((s) => {
  const [x, z] = Q(a, 2.98), [ux, uz] = [Math.cos(a) * s, -Math.sin(a) * s];
  return { at: [x + ux, z + uz], face: [x + ux + Math.sin(a) * 5, z + uz + Math.cos(a) * 5], via: [...via.map((b) => Q(b, 4.3)), Q(a, 4)], sitz: 0.47 };
});
/** In die Gaststube: zwischen den Tischen hindurch */
const HINEIN: readonly XZ[] = [H(1.25, 3.2), H(1.25, 0.4)];
const AUSLAGE = 'gipsgebirge/reissverschlussbahn:auslage';
const SORTIERT = ['ordnet sechs Sorten Weiß nach Farbe', 'erklärt den Unterschied zwischen Reinweiß und Schneeweiß'] as const;
const offers: readonly Offer[] = [
  { ...DIENST, id: 'gipsgebirge/reissverschlussbahn:fahrdienst', kind: 'helfen', node: 'tal-steig', room: 1, roofed: true, notes: ['hat Fahrdienst'], script: fahrdienst },
  { ...DIENST, id: 'gipsgebirge/reissverschlussbahn:zahnwand', kind: 'helfen', node: 'werkstatt', roofed: true, room: [{ at: W(-1.2, -0.75), face: W(-1.3, -2.4), via: [W(-0.4, 3), W(-0.5, 0)] }], pose: 'arbeit', notes: ['wachst Ersatzzähne. Einer fehlt immer'] },
  { ...DIENST, id: 'gipsgebirge/reissverschlussbahn:ofen', kind: 'essen', node: 'werkstatt', roofed: true, room: [{ at: W(2.3, -0.4), face: W(2.35, -1.4), via: [W(-0.4, 3), W(-0.4, -0.2)] }], pose: 'arbeit', notes: ['setzt die Suppe für morgen an und heizt mit alten Vorhersagen'] },
  { ...DIENST, id: 'gipsgebirge/reissverschlussbahn:ausflug', kind: 'schauen', node: 'berg-steig', roofed: true, room: PLAETZE.map((q) => q.stand), notes: ['wartet auf die Bahn'], script: ausflug },

  { ...DIENST, id: 'gipsgebirge/reissverschlussbahn:theke', kind: 'helfen', node: 'tür:huette', roofed: true, room: [{ at: H(3.1, -2.15), face: H(3, 2), via: [...HINEIN, H(1.15, -2.15)], lift: THEKENTRITT }], pose: 'arbeit', notes: ['schneidet die Schichttorte. Waagerecht, wie es sich gehört', 'spült den Becher, aus dem gerade getrunken wird'] },
  { ...DIENST, id: 'gipsgebirge/reissverschlussbahn:terrassendienst', kind: 'helfen', node: 'terrasse', room: [{ at: H(-2.1, 6.4), face: H(-0.6, 6.3), via: [H(-2.1, 7.6)] }], pose: 'arbeit', hold: 'besen', notes: ['fegt die Terrasse. Die dicke Schicht bleibt liegen', 'fegt den Schnee dorthin, wo er schöner aussieht'] },
  { id: 'gipsgebirge/reissverschlussbahn:gaststube', kind: 'essen', node: 'tür:huette', roofed: true, hours: [6, 21.5], room: [...[2.1, 3.3].map((u) => ({ at: H(u, 1.03), face: H(u, 4), via: [...HINEIN, H(u, 0.4)], sitz: 0.41 })), ...[-0.8, 0.3].map((u) => ({ at: H(u, 1.03), face: H(u, 4), via: [...HINEIN, H(u, 0.4)], sitz: 0.41 }))], pose: 'sitz', stay: [30, 60], notes: ['isst Schichttorte von oben nach unten', 'ist bei der vierten Lage und wird langsamer'], appeal: (_, w) => (w.hour > 16 || w.weather.kind === 'schnee' ? 2 : 0.6) },
  { id: 'gipsgebirge/reissverschlussbahn:terrasse', kind: 'essen', node: 'terrasse', hours: [8, 18], room: [...[-1.1, -0.1].map((u) => ({ at: H(u, 7), face: H(u, 4), sitz: 0.41 })), { at: H(-3.6, 6.3), face: H(-3.6, 4), via: [H(-3.6, 7.4)], sitz: 0.41 }], pose: 'sitz', stay: [25, 50], notes: ['trinkt Kakao mit dicker Schicht', 'teilt sich die Aussicht mit der Torte'] },
  { id: 'gipsgebirge/reissverschlussbahn:liegen', kind: 'sitzen', node: 'terrasse', hours: [9, 17], open: (w) => w.weather.kind !== 'schnee', room: [2.2, 3.6, 5].map((u) => ({ at: H(u, 6.57), face: H(u, 20), via: [H(u, 7.6)], sitz: 0.43 })), pose: 'sitz', stay: [25, 60], notes: ['liegt unter der Decke und meint, das sei Sport', 'hält das Gesicht in die Sonne. Laut Wetteramt regnet es'] },

  // Kaufen kann man nur, solange Frau Weiß an der Auslage steht.
  { ...DIENST, id: AUSLAGE, kind: 'helfen', node: 'laden', roofed: true, room: [{ at: L(0.75, 3.05), face: L(-1.2, 3.3) }], notes: SORTIERT, script: imWetter(SORTIERT, 'arbeit', 'hält die Mütze fest. Heute ist alles Schneeweiß') },
  { id: 'gipsgebirge/reissverschlussbahn:einkauf', kind: 'kaufen', node: 'laden', open: (w) => w.people.visits.at(AUSLAGE).length > 0, room: [-0.8, -1.8].map((u) => ({ at: L(u, 3.3), face: L(u, 2.2), via: [L(0.6, 4.1), L(u, 4.1)] })), pose: 'schau', take: 'tüte', stay: [10, 20], notes: ['kann sich zwischen Weiß und Weiß nicht entscheiden', 'kauft Weiß, weil es zu allem passt'] },
  { id: 'gipsgebirge/reissverschlussbahn:rutsche', kind: 'spielen', node: 'rutsche', hours: [7, 19], room: [{ at: K(0.9, 5), face: K(0, 2) }], stay: [20, 45], notes: ['steigt auf den Klecks'], appeal: (p) => (p.kind === 'kind' ? 3 : 0), script: rutschen },
  // Die Salzlampe geht mit den Lampen an. Wer in der Dämmerung am Schalter steht, war es.
  { id: 'gipsgebirge/reissverschlussbahn:schalter', kind: 'spielen', node: 'schalter', room: [69, 70.4, 71.8].map((x): Stand => ({ at: [x, -159.4], face: [x, -162] })), stay: [14, 30], hours: [8, 20], pose: 'arbeit', appeal: (_, w) => (w.hour > 15.5 && w.hour < 18.5 ? 3 : 0.5), notes: ['drückt den Schalter. Für den ganzen Berg', 'springt auf den Schalter. Eigentlich braucht es zwei', 'will nur kurz ausprobieren, ob es noch geht'] },
  { id: 'gipsgebirge/reissverschlussbahn:haltbank', kind: 'sitzen', node: 'haltbank', room: [69.8, 71, 72.2].map((x): Stand => ({ at: [x, -146.12], face: [x, -150], sitz: 0.45 })), stay: [25, 60], hours: [7, 21], notes: ['wartet auf den Zug', 'hat nicht an der Bank geleckt', 'liest, wer alles auf dem Gips unterschrieben hat'] },
  // Der Abstieg dauert Stunden, deshalb ist nachmittags Schluss.
  { id: 'gipsgebirge/reissverschlussbahn:gipfel', kind: 'schauen', node: 'gipfel', room: [84.9, 86, 87.1].map((x): Stand => ({ at: [x, -195.9], face: [x, -150] })), stay: [30, 70], hours: [8, 15.5], notes: ['sieht den ganzen Tisch', 'wärmt sich die Hände am Gipfel'] },
  { id: 'gipsgebirge/reissverschlussbahn:abdruck', kind: 'spielen', node: 'rutsche', hours: [7, 19], room: [{ at: K(-2.2, 3.6), face: K(-1, 2), via: [K(-1.8, 5)] }], stay: [12, 25], pose: 'arbeit', notes: ['drückt eine Hand in den Gips. Morgen ist sie Denkmal'], appeal: (p) => (p.kind === 'kind' ? 1.5 : 0) },
  { id: 'gipsgebirge/reissverschlussbahn:brunnen', kind: 'sitzen', node: 'brunnen', room: [...bank(0.8, []), ...bank(2.36, [1.5]), ...bank(5.5, [0, -0.5])], pose: 'sitz', stay: [25, 60], notes: ['sieht dem Quirl zu. Fertig wird das nicht mehr', 'überlegt, wer hier nicht aufgepasst hat'] },
  { id: 'gipsgebirge/reissverschlussbahn:turmuhr', kind: 'schauen', node: 'turm', room: [{ at: S(-1.2, 5), face: S(0, 0) }, { at: S(1, 5.3), face: S(0, 0) }], pose: 'schau', stay: [10, 22], notes: ['stellt die Uhr nach dem Spachtel', 'fragt sich, wem der Spachtel fehlt'] },
  { ...DIENST, id: 'gipsgebirge/reissverschlussbahn:turmwand', kind: 'helfen', node: 'turm', room: [{ at: S(1.7, 2.75), face: S(1.4, 0) }], pose: 'schau', notes: ['horcht am Spachtelturm. Der ist verdächtig still'] },
];

const nacht = (hour: number): PlanStep => ({ hour, text: 'schläft', at: 'heim', asleep: true });
const gast = (los: number): PlanStep[] => [{ hour: los, text: 'geht über den Berg', unterwegs: true, visit: ['schauen', 'essen', 'sitzen', 'spielen'] }];
/** Vom Wetteramt zur Hütte sind es gut drei Stunden, deshalb brechen sie früh auf. */
const ABENDBROT: PlanStep = { hour: 18.4, text: 'kehrt zum Abendbrot ein', unterwegs: true, visit: 'gipsgebirge/reissverschlussbahn:gaststube' };
const laden: PlanStep = { hour: 7.8, text: 'öffnet den Sack', visit: AUSLAGE };
const kindertag = (schlaf: number): PlanStep[] => [
  { hour: 8, text: 'ist am Klecks', visit: ['spielen'] }, { hour: 12.5, text: 'isst zu Mittag', at: 'heim' }, { hour: 13.4, text: 'ist am Klecks', visit: ['spielen', 'schauen'] },
  { hour: 16.4, text: 'geht den Berg einschalten', unterwegs: true, visit: 'gipsgebirge/reissverschlussbahn:schalter' }, { hour: 17.5, text: 'ist auf dem Dorfplatz', visit: ['sitzen', 'schauen', 'spielen'] }, nacht(schlaf),
];
export const life: Life = {
  people: [
    { name: 'Bergbahner Haken', home: 'werkstatt', coat: 0.55, hat: 0.12, day: [
      { hour: 5.6, text: 'wachst Ersatzzähne', visit: 'gipsgebirge/reissverschlussbahn:zahnwand' },
      { hour: 6.6, text: 'hat Fahrdienst', visit: 'gipsgebirge/reissverschlussbahn:fahrdienst' },
      { hour: 19.6, text: 'setzt die Suppe an', visit: 'gipsgebirge/reissverschlussbahn:ofen' }, nacht(21.3),
    ] },
    { name: 'Hüttenwirtin Lage', home: 'huette', coat: 0.02, hat: 0.3, day: [
      { hour: 6, text: 'schneidet Torte', visit: 'gipsgebirge/reissverschlussbahn:theke' }, { hour: 10, text: 'fegt die Terrasse', visit: 'gipsgebirge/reissverschlussbahn:terrassendienst' },
      { hour: 12, text: 'steht an der Theke', visit: 'gipsgebirge/reissverschlussbahn:theke' }, nacht(22),
    ] },
    { name: 'Anton Grat', home: 'huette', coat: 0.62, day: [{ hour: 7, text: 'frühstückt', visit: 'gipsgebirge/reissverschlussbahn:gaststube' }, { hour: 8.5, text: 'will hinunter', unterwegs: true, visit: 'gipsgebirge/reissverschlussbahn:ausflug' }, ...gast(12.6), ABENDBROT, nacht(21.5)] },
    { name: 'Josefine Grat', home: 'huette', coat: 0.88, day: [...gast(8), { hour: 13.6, text: 'will hinunter', unterwegs: true, visit: 'gipsgebirge/reissverschlussbahn:ausflug' }, ...gast(17.4), ABENDBROT, nacht(21.5)] },
    { name: 'Lotte Firn', kind: 'kind', home: 'huette', coat: 0.13, day: [{ hour: 8.55, text: 'will Zähne zählen', unterwegs: true, visit: 'gipsgebirge/reissverschlussbahn:ausflug' }, ...gast(12.6), nacht(19.5)] },
    { name: 'Krämerin Weiß', home: 'sackladen', coat: 0.1, hat: 0.02, day: [laden, { hour: 12.5, text: 'macht Mittag', at: 'heim' }, { ...laden, hour: 13.4 }, { hour: 18, text: 'schließt den Sack', visit: ['sitzen', 'schauen'] }, nacht(21.5)] },
    { name: 'Mila Weiß', kind: 'kind', home: 'sackladen', coat: 0.95, day: kindertag(19.6) },
    { name: 'Fips Weiß', kind: 'kind', home: 'sackladen', coat: 0.4, day: kindertag(20) },
  ],
  offers,
};
