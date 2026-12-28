import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Offer, Script } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { TISCHZEIT, WORK, bautag } from '../kalender.ts';
import { begins, ends, within } from './ablauf.ts';
import { aufstieg, posten, seite, sessel, type Rolle } from './arbeit.ts';
import { baustand, site, stunde } from './baustand.ts';
import { ACHSE, HAEUSER, LEIM, MASSBAND, TISCH, TRITT, WAGEN } from './lage.ts';
import { FY, GATE, HX, HZ, MASSE, auf, spitze, tuerX } from './masse.ts';

const SKIZZE = 'Bürgermeisterin Skizze', ZIRKEL = 'Landvermesser Zirkel', POLIER = 'Polier Lot', VORN = 'Zimmerin Dübel', OFFEN = 'Malerin Tupf', LEIMERIN = 'Leimrührerin Zäh', VORAB = 'Probebewohner Vorab', KIND = 'Stöpsel';
/** Den ganzen Dienst lang, bis zu macht oder der nächste Schritt beginnt */
const DIENST = [900, 900] as const;
const nur = (name: string) => (p: Person): number => (p.name === name ? 1 : 0);
/** Feierabend für alle. Nur Vorab hat an Abenden mit offener Stube etwas Besseres und lässt sich nicht mitnehmen. */
const gast = (p: Person, w: World): number => (p.name === VORAB && bautag(w.day).phase === 1 && w.hour >= WORK.to ? 0 : 1.6);
/** Fußweg einer Stunde, mit etwas Luft für einen Plausch */
const STUNDE = 38;
const heute = (w: World) => bautag(w.day);
const hier = (w: World, i: number): boolean => site(heute(w).n) === i;
const stand = (w: World, i: number): number => baustand(w.day, w.hour).bau[i]!;
/** Fertig und nicht auf dem Sprung: Am Abend vor einem neuen Bau darf der Wind kommen. */
const bewohnbar = (w: World, i: number): boolean => stand(w, i) === 1 && w.hour < WORK.to;

/** Bauarbeit an Platz `i`. Geht mit dem Schritt mit, klettert, wenn nötig, und lässt um vier alles fallen, was nicht fällt. */
const bauen = (i: number, rolle: Rolle, node: XZ) => function* (p: Person, a: Acting): Script {
  const w = a.world, l = HAEUSER[i]!, m = MASSE[i]!, leiter = auf(l, ...aufstieg(m)), haus = auf(l, HX, HZ);
  const klettern = function* (to: number): Script {
    yield* a.line(p, leiter);
    p.pose = 'arbeit';
    p.goal = Math.atan2(haus[0] - p.x, haus[1] - p.z);
    while (p.lift !== to) {
      const d = w.people.dt * 1.1;
      p.lift = Math.abs(to - p.lift) <= d ? to : p.lift + Math.sign(to - p.lift) * d;
      yield;
    }
  };
  while (!a.over(p)) {
    const frueh = w.hour < WORK.from, q = posten(rolle, m, stand(w, i)), at = auf(l, ...q.at), hoch = q.hoch ?? 0;
    // Aufs Gerüst wird geklettert, auf die Bodenplatte nur getreten.
    if (Math.max(hoch, p.lift) > 1 && hoch !== p.lift) yield* klettern(hoch);
    p.lift = hoch;
    p.hold = frueh ? 'becher' : (q.hold ?? '');
    if (Math.hypot(at[0] - p.x, at[1] - p.z) > 0.12) yield* a.line(p, at);
    yield* a.stay(p, 0.5, frueh ? 'frühstückt im Stehen und schaut auf sieben Uhr' : q.note, frueh ? 'steh' : q.pose, auf(l, ...q.face));
  }
  if (p.lift > 1) yield* klettern(0);
  p.lift = 0;
  p.hold = '';
  yield* a.line(p, node);
};

/** Zirkel führt den Stift. Die Spitze ist manchmal schneller, dann geht er in der Mitte mit. */
const zeichnen = (i: number, node: XZ) => function* (p: Person, a: Acting): Script {
  const w = a.world, l = HAEUSER[i]!, m = MASSE[i]!;
  while (!a.over(p)) {
    const bau = stand(w, i), t = within(bau, 'zeichnung'), tip = spitze(m, bau);
    if (t >= 1) {
      yield* a.line(p, auf(l, -5.3, 4.9));
      yield* a.stay(p, 1, 'misst nach. Es stimmt, das beunruhigt ihn', 'schau', auf(l, HX, HZ));
      continue;
    }
    const at = t <= 0 ? auf(l, HX - 1.6, 3.2) : auf(l, tip[0] + 0.35, (t < 0.72 ? tip[2] : HZ) + 0.75);
    if (Math.hypot(at[0] - p.x, at[1] - p.z) > 0.12) yield* a.line(p, at, 1.2);
    yield* a.stay(p, 0.4, t <= 0 ? 'spitzt den Stift' : t < 0.72 ? 'zieht eine Wand' : 'zeichnet das Sofa ein. Wichtiges zuerst', t <= 0 ? 'steh' : 'arbeit', auf(l, tip[0], tip[2]));
  }
  yield* a.line(p, node);
};

/** Neunzig. Noch einmal: neunzig. */
const messen = function* (p: Person, a: Acting): Script {
  const { x0, x1, z } = MASSBAND, neben = z + 0.5;
  for (let n = 1; !a.over(p); n++) {
    p.note = n === 1 ? 'misst die Allee' : `misst die Allee zum ${n}. Mal`;
    yield* a.line(p, [x0, neben], 1.3);
    yield* a.stay(p, 2, p.note, 'arbeit', [x0 + 0.3, z]);
    yield* a.line(p, [x1 - 0.8, neben], 0.9);
    if (a.over(p)) break;
    yield* a.stay(p, 5, 'liest ab: neunzig', 'arbeit', [x1 - 0.7, z - 0.3]);
    p.mood = 'staunt';
    yield* a.stay(p, 6, 'neunzig. Wie gestern', 'schau', [x1 - 6, z + 20]);
    p.mood = 'ruhig';
  }
};
const tisch = function* (p: Person, a: Acting): Script {
  const w = a.world;
  yield* a.line(p, auf(TISCH, -0.6, 1.3));
  while (!a.over(p)) {
    const los = w.hour >= TISCHZEIT[0];
    yield* a.stay(p, los ? 11 : 3, los ? 'vergleicht die Allee mit dem Plan. Einer von beiden irrt' : 'legt den Plan gerade', los ? 'arbeit' : 'steh', [TISCH.x, TISCH.z]);
    // Der Mast steht seit jeher mit der Spitze nach oben auf der Straße.
    if (los && !a.over(p)) yield* a.stay(p, 5, 'sucht den, der die Linien gezogen hat. Sieht lange am Kran hinauf. Kommt nicht darauf', 'schau', [HAEUSER[site(heute(w).n)]!.x, ACHSE]);
  }
};

/** Skizze weiht ein: den fertigen Strich oder das fertige Haus. `a` bis `b` ist der Augenblick selbst. */
const weihen = (i: number, node: XZ) => function* (p: Person, a: Acting): Script {
  const w = a.world, l = HAEUSER[i]!, m = MASSE[i]!, strich = heute(w).phase === 0, dx = tuerX(m);
  yield* a.line(p, auf(l, strich ? HX - 0.9 : dx, 5.95));
  const schnitt = strich ? 0 : lerpEinzug(0.55), durch = strich ? stunde(0, ends('zeichnung')) : lerpEinzug(0.75);
  const face = strich ? auf(l, HX, HZ) : auf(l, dx, GATE);
  while (!a.over(p)) {
    const h = w.hour;
    if (h < durch) {
      const kurz = strich ? h > durch - 0.25 : h > schnitt;
      yield* a.stay(p, 0.4, strich ? (kurz ? 'hebt die Schere' : 'sieht zu, wie aus nichts ein Strich wird') : kurz ? 'schneidet das Band durch' : 'übt den Satz: „Dies ist ein Haus. Es ist eines.“', kurz ? 'arbeit' : 'schau', face);
    } else if (h < durch + 0.15) yield* a.stay(p, 0.4, strich ? 'erklärt den Strich für eröffnet' : 'erklärt das Haus für eröffnet', 'wink', auf(l, HX, 20));
    else yield* a.stay(p, 0.8, strich ? 'gratuliert dem Strich' : 'gratuliert dem Haus', h < durch + 0.4 ? 'klatscht' : 'schau', face);
  }
  yield* a.line(p, node);
};
const lerpEinzug = (t: number): number => stunde(2, begins('einzug') + (ends('einzug') - begins('einzug')) * t);

const wohnen = (i: number, node: XZ) => function* (p: Person, a: Acting): Script {
  const l = HAEUSER[i]!, s = sessel(MASSE[i]!);
  yield* a.line(p, auf(l, ...s.schwelle));
  p.lift = FY + 0.04;
  yield* a.line(p, auf(l, ...s.davor));
  yield* a.line(p, auf(l, ...s.at), 0.7);
  // Sitzkissen 0,78 über der Platte
  p.lift = 0.48;
  p.pose = 'sitz';
  for (const note of ['lobt die Aussicht. Es fehlt noch eine Wand', 'wohnt zur Probe', 'findet das Wohnzimmer luftig', 'überlegt, ob die Wand sein muss']) if (!a.over(p)) yield* a.stay(p, 30, note, 'sitz', auf(l, ...s.face));
  while (!a.over(p)) yield* a.stay(p, 5, 'hat fast vergessen, dass es kalt ist', 'sitz', auf(l, ...s.face));
  p.lift = FY + 0.04;
  yield* a.line(p, auf(l, ...s.davor));
  yield* a.line(p, auf(l, ...s.schwelle));
  p.lift = 0;
  yield* a.line(p, node);
};

const leimen = function* (p: Person, a: Acting): Script {
  const tritt = (z: number): XZ => auf(LEIM, 0, z), oben = TRITT[0]!, stufen = [...TRITT].reverse();
  const herum: readonly XZ[] = [[241.8, 193.2], auf(LEIM, 0, -3.9)];
  for (const q of herum) yield* a.line(p, q);
  for (const [z, y] of stufen) {
    p.lift = y;
    yield* a.line(p, tritt(z), 0.8);
  }
  const notes = ['rührt den Leim. Der Leim rührt sie auch', 'zählt die Umdrehungen und verliert', 'rührt gegen die Haut an'] as const;
  for (let n = 0; !a.over(p); n++) for (let k = 0; k < 24 && !a.over(p); k++) yield* a.stay(p, 0.5, notes[n % notes.length]!, 'arbeit', [LEIM.x, LEIM.z]);
  for (const [z, y] of TRITT) {
    yield* a.line(p, tritt(z + (z === oben[0] ? 0 : 0.1)), 0.8);
    p.lift = y;
  }
  p.lift = 0;
  for (const q of [...herum].reverse()) yield* a.line(p, q);
};

const jeHaus = HAEUSER.flatMap((l, i): Offer[] => {
  const nr = i + 1, m = MASSE[i]!, vorn = auf(l, HX, 6.6), hinten: XZ = [vorn[0], 193], amGarten = seite(m) < 0, dx = tuerX(m);
  const wagen = 24 + (l.x - 247) + (i > 5 ? 10 : 0), rathaus = 66 + (l.x - 247) + (i > 5 ? 4 : 0), ab = (h: number, weg: number): number => h - weg / STUNDE;
  const id = <N extends string>(name: N) => `vorlaeufig/bauplaetze:${name}-${nr}` as const, platz = `platz-${nr}`, dienst = { kind: 'helfen', room: 1, stay: DIENST } as const;
  const bau = (name: string, wer: string, rolle: Rolle, garten: boolean): Offer => ({ ...dienst, id: id(name), node: garten ? `hinten-${nr}` : platz, hours: [ab(6.6, wagen), WORK.to], notes: ['ist am Bau'], open: (w) => hier(w, i), appeal: nur(wer), script: bauen(i, rolle, garten ? hinten : vorn) });
  return [
    bau('kran', POLIER, 'polier', false), bau('richten', VORN, 'vorn', false), bau('streichen', OFFEN, 'offen', amGarten),
    { ...dienst, id: id('zeichnen'), node: platz, hours: [ab(6.6, wagen), 12], notes: ['zeichnet'], open: (w) => hier(w, i) && heute(w).phase === 0, appeal: nur(ZIRKEL), script: zeichnen(i, vorn) },
    { ...dienst, id: id('strichweihe'), node: platz, hours: [ab(9.2, rathaus), 12], notes: ['kommt zur Einweihung'], open: (w) => hier(w, i) && heute(w).phase === 0, appeal: nur(SKIZZE), script: weihen(i, vorn) },
    { ...dienst, id: id('hausweihe'), node: platz, hours: [9.9, 16.1], notes: ['kommt zur Einweihung'], open: (w) => hier(w, i) && heute(w).phase === 2, appeal: nur(SKIZZE), script: weihen(i, vorn) },
    { id: id('probewohnen'), kind: 'sitzen', room: 1, stay: DIENST, node: amGarten ? `hinten-${nr}` : platz, hours: [WORK.to, 21.4], notes: ['wohnt zur Probe'], open: (w) => hier(w, i) && heute(w).phase === 1, appeal: nur(VORAB), script: wohnen(i, amGarten ? hinten : vorn) },
    {
      id: id('haustür'), kind: 'helfen', node: platz, room: [{ at: auf(l, dx, HZ + m.d / 2 + 0.95), face: auf(l, dx, HZ), via: [auf(l, dx, 6.2)] }], stay: [22, 40], hours: [8, 23.9], pose: 'schau',
      open: (w) => bewohnbar(w, i), appeal: nur(VORAB), notes: ['klopft an. Niemand da, sehr gut', 'prüft, ob das Haus noch steht. Es steht noch', 'liest das Klingelschild. Es ist leer und sauber', 'zählt die Wände und kommt auf vier'],
    },
  ];
});

const wagen = (x: number, z: number): XZ => auf(WAGEN, x, z);
/** Bauplätze: Wer hier arbeitet, schläft im Bauwagen und geht dorthin, wo heute gebaut wird. */
export const life: Life = {
  people: [
    { name: ZIRKEL, home: 'bauwagen', coat: 0.13, day: [
      { hour: 4.6, text: 'schreibt die gestrige Zahl an: 90', visit: ['helfen'] }, { hour: 12.9, text: 'geht zum Zeichentisch', unterwegs: true, visit: 'vorlaeufig/bauplaetze:zeichentisch' },
      { hour: 16.35, text: 'geht zur Schraubzwinge', unterwegs: true, visit: 'vorlaeufig/rathaus:zwinge' }, { hour: 19.4, text: 'träumt in Zentimetern', at: 'heim', asleep: true },
    ] },
    { name: POLIER, home: 'bauwagen', coat: 0.08, day: [{ hour: 4.5, text: 'geht auf den Bau', unterwegs: true, visit: ['helfen'] }, { hour: WORK.to, text: 'hat Feierabend', unterwegs: true, visit: ['sitzen', 'schauen'] }, { hour: 18.8, text: 'schläft im Dreivierteltakt', at: 'heim', asleep: true }] },
    { name: VORN, home: 'bauwagen', coat: 0.55, day: [{ hour: 4.5, text: 'geht auf den Bau', unterwegs: true, visit: ['helfen'] }, { hour: WORK.to, text: 'hat Feierabend', unterwegs: true, visit: ['sitzen', 'schauen'] }, { hour: 19, text: 'schläft fest, angedübelt', at: 'heim', asleep: true }] },
    { name: OFFEN, home: 'bauwagen', coat: 0.92, day: [{ hour: 4.5, text: 'geht auf den Bau', unterwegs: true, visit: ['helfen'] }, { hour: WORK.to, text: 'hat Feierabend', unterwegs: true, visit: ['schauen', 'sitzen'] }, { hour: 19.1, text: 'schläft in zwei Schichten', at: 'heim', asleep: true }] },
    { name: LEIMERIN, home: 'bauwagen', coat: 0.3, day: [{ hour: 6.95, text: 'geht zum Leimtopf', unterwegs: true, visit: 'vorlaeufig/bauplaetze:leimtopf' }, { hour: WORK.to, text: 'hat Feierabend', unterwegs: true, visit: ['sitzen', 'schauen'] }, { hour: 20, text: 'schläft und klebt ein wenig', at: 'heim', asleep: true }] },
    { name: VORAB, home: 'bauwagen', coat: 0.72, day: [{ hour: 8, text: 'sieht nach den Häusern', unterwegs: true, visit: ['helfen'] }, { hour: WORK.to, text: 'sucht sich ein Wohnzimmer', unterwegs: true, visit: ['sitzen'] }, { hour: 21.4, text: 'schläft zur Probe', at: 'heim', asleep: true }] },
    { name: KIND, home: 'bauwagen', kind: 'kind', coat: 0.17, day: [{ hour: 7.2, text: 'sucht jemanden zum Helfen', unterwegs: true, visit: ['spielen'] }, { hour: 12, text: 'geht herum', unterwegs: true, visit: ['feiern', 'schauen'] }, { hour: 18, text: 'schläft mit Helm', at: 'heim', asleep: true }] },
  ],
  offers: [
    ...jeHaus,
    { id: 'vorlaeufig/bauplaetze:messen', kind: 'helfen', node: 'nord-ost', room: 1, stay: DIENST, hours: [4.6, 12], notes: ['misst die Allee'], open: (w) => heute(w).phase !== 0, appeal: nur(ZIRKEL), script: messen },
    { id: 'vorlaeufig/bauplaetze:maßbandende', kind: 'spielen', node: 'nord-ost', room: [{ at: [MASSBAND.x0 - 0.45, MASSBAND.z], face: [MASSBAND.x1, MASSBAND.z] }], stay: DIENST, hours: [7, 12], pose: 'arbeit', notes: ['hält das andere Ende. Es ist das wichtigere'], open: (w) => heute(w).phase !== 0 },
    { id: 'vorlaeufig/bauplaetze:schachtelbauten', kind: 'spielen', node: 'hof', room: [{ at: wagen(-0.4, 4.6), face: wagen(-1.4, 5.2) }], stay: [60, 120], hours: [7, 17], pose: 'arbeit', notes: ['baut ein Haus aus Schnee. Es ist schneller fertig'], appeal: (_, w) => (heute(w).phase === 0 ? 1 : 0.02) },
    { id: 'vorlaeufig/bauplaetze:zeichentisch', kind: 'helfen', node: 'tisch', room: 1, stay: DIENST, notes: ['vergleicht'], appeal: () => 0, script: tisch },
    { id: 'vorlaeufig/bauplaetze:leimtopf', kind: 'helfen', node: 'leim', room: 1, stay: DIENST, hours: [6, WORK.to], notes: ['rührt den Leim'], appeal: () => 0, script: leimen },
    { id: 'vorlaeufig/bauplaetze:haltebank', kind: 'sitzen', node: 'bank', room: [265.2, 266.4, 267.6].map((x) => ({ at: [x, 154.2], face: [x, 149], via: [[x, 153.3]], lift: 0.2 })), stay: [25, 60], notes: ['wartet auf den Zug', 'wartet auf die Zeiger', 'sitzt auf einem Radiergummi. Bisher ist alles noch da'], appeal: gast },
    { id: 'vorlaeufig/bauplaetze:zirkel', kind: 'schauen', node: 'zirkel', room: [[300.1, 117.8], [300.8, 118.6], [301.5, 119.4]].map(([x, z]) => ({ at: [x!, z!], face: [314, 108] })), stay: [30, 80], hours: [7, 21.5], notes: ['findet ihn fast rund', 'wartet, bis der Kreis fertig ist'] },
    { id: 'vorlaeufig/bauplaetze:bauwagenbank', kind: 'sitzen', node: 'hof', room: [-2.1, -1.2].map((x) => ({ at: wagen(x, 2.5), face: wagen(x, 9), via: [wagen(x + 0.4, 3.4)], lift: 0.2 })), hold: 'becher', stay: [30, 70], hours: [6, 21], appeal: gast, notes: ['trinkt Kaffee, der schon einmal Kaffee war', 'hat Feierabend, genau nach Plan', 'sitzt auf einem Eisstiel und sagt nichts dazu'] },
    { id: 'vorlaeufig/bauplaetze:gezeichnete-bank', kind: 'sitzen', node: 'nord-west', room: [{ at: [274.6, 163.75], face: [274.4, 172], via: [[274.6, 165.4]], lift: -0.15 }], stay: [20, 45], hours: [9, 19], appeal: (p, w) => 0.4 * gast(p, w), notes: ['sitzt auf der gezeichneten Bank. Also auf dem Boden'] },
    { id: 'vorlaeufig/bauplaetze:stuhl', kind: 'schauen', node: 'stuhl', room: [-0.7, 0.7].map((q) => ({ at: [339.6, ACHSE + q], face: [346, ACHSE - 0.4] })), stay: [12, 24], hours: [8, 20], appeal: () => 0.7, notes: ['fragt sich, wer so groß ist', 'setzt sich nicht. Das macht hier niemand', 'nickt dem Stuhl zu'] },
    { id: 'vorlaeufig/bauplaetze:drahtrand', kind: 'schauen', node: 'draht', room: [-1.2, 1.3].map((q) => ({ at: [358.4, 170 + q], face: [366, 170 + q] })), stay: [14, 30], hours: [8, 18], appeal: () => 0.5, notes: ['schaut durch den Berg hindurch', 'sieht den Berg schon vor sich'] },
    { id: 'vorlaeufig/bauplaetze:leim-schauen', kind: 'schauen', node: 'leim', room: [{ at: [241.6, 197.4], face: [LEIM.x, LEIM.z] }], stay: [12, 22], hours: [8, 19], appeal: () => 0.7, notes: ['hält Abstand. Die Socken dort sind eine Warnung'] },
  ],
};
