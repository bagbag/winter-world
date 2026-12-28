import type { XZ } from '../../../core/path.ts';
import { TAU, damp, smooth } from '../../../core/math.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import type { Life, PersonPlan } from '../../contract.ts';
import { ARBEIT, GROSSE, bleib, dauert, entlang, interview, platz, reihum } from '../ablauf.ts';
import { punkt } from '../ort.ts';
import type { Faltung } from './flieger.ts';
import { SCHAUKEL, SCHAUKELSEIL, SPANNEN, STAND, WIPPE, WIPPSITZ, WIPPWINKEL } from './masse.ts';
import { bibliothek, type Dach } from './zustand.ts';

const { bibliothek: B, schule: S, fliegerrampe: R } = STAND;
const r = (x: number, z: number): XZ => punkt(R, x, z), s = (x: number, z: number): XZ => punkt(S, x, z);

/* ------------------------------------------------------- Fliegerrampe */
/** Zur Falterei geht es nur links herum, zwischen Winde und Seil. */
const HERUM: readonly XZ[] = [[-5.3, 3.75], [-6.41, 3.5], [-6.41, 1.2]];
const zurFalterei = HERUM.map(([x, z]) => r(x, z)), zurueck = [...zurFalterei].reverse();
const HEBEL = platz(R, [-4.6, 3.4], [-4.6, 2.4]), HOCKER = r(-2.7, -0.7), TISCH = r(-2.4, -1.75), KURBEL = r(-5.75, 3.55), WINDE = r(-5.75, 2.4), ROHR = r(4.61, -0.37), BLICK = r(5.7, 0.52);
const HOCKERSITZ = 0.13, BUCHTRITT = 0.18;
const FLUEGE: readonly (readonly [Faltung, Dach, ziel: string, fund: string])[] = [
  ['pfeil', 'druckerei', 'zielt auf die Bibliothek', 'findet ihn. Bei Agathe. Schon wieder'],
  ['segler', 'bibliothek', 'zielt auf die Mühle', 'findet ihn. Auf dem stillsten Dach der Kuppen'],
  ['gleiter', 'mühle', 'zielt auf die Druckerei', 'findet ihn. Bütten bekommt sein Papier zurück'],
  ['brief', 'schule', 'zielt sehr weit weg von der Schule', 'findet ihn. Es ist die Schule'],
];
/** Den ersten Flieger bringt Falz fertig aus der Schule mit. */
function* starten(p: Person, a: Acting): Script {
  const w = a.world, z = bibliothek(w), zumTisch = [r(-5.3, 0.35), r(-3.4, -0.25), HOCKER], vomTisch = [...[...zumTisch].reverse(), ...zurueck, HEBEL.at];
  while (!a.over(p)) {
    const [art, dach, ziel, fund] = FLUEGE[z.nummer % FLUEGE.length]!;
    p.hold = '';
    z.geladen = art;
    yield* a.stay(p, 2.5, ziel, 'schau', r(8.1, 2.4));
    // Mit dem Auslösen gehört der Flieger der Luft; der Schlitten fährt leer zurück.
    Object.assign(z, { nummer: z.nummer + 1, start: w.time, art, dach });
    p.mood = 'froh';
    yield* a.stay(p, 1.9, 'lässt los', 'arbeit', HEBEL.face);
    z.geladen = null;
    yield* a.line(p, KURBEL);
    yield* a.stay(p, SPANNEN[1] - (w.time - z.start), 'kurbelt den Schlitten zurück', 'arbeit', WINDE);
    if (a.over(p)) return void (yield* a.line(p, HEBEL.at));
    yield* entlang(p, a, [...zurFalterei, r(3.7, 1.2), ROHR]);
    p.lift = BUCHTRITT;
    p.mood = 'staunt';
    yield* bleib(p, a, 5, fund, 'schau', BLICK);
    p.lift = 0;
    p.mood = 'ruhig';
    yield* entlang(p, a, [r(3.7, 1.2), r(-3.4, 1.2), r(-3.4, -0.25), HOCKER]);
    p.lift = HOCKERSITZ;
    p.hold = 'brief';
    yield* bleib(p, a, 7, 'faltet einen Flieger. Die Kante ist wichtig', 'sitz', TISCH);
    p.lift = 0;
    yield* entlang(p, a, vomTisch);
  }
}
function* rampe(p: Person, a: Acting): Script {
  try {
    yield* starten(p, a);
  } finally {
    bibliothek(a.world).geladen = null;
  }
}
const bank = (u: number): Stand => {
  const x = 3.1 + u * Math.cos(0.15), z = -3.1 - u * Math.sin(0.15);
  return platz(R, [x, z + 0.04], [x + 0.6, 2], { via: [...HERUM, [2.6, 1.2], [x, -2.2]], lift: 0.17 });
};

/* ----------------------------------------------------------- Schulhof */
/** Zwei Kinder wippen im Takt der Weltzeit. Wer allein sitzt, bleibt unten und wartet. */
function* wippen(p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world, z = bibliothek(w), seite = stand === WIPPEN[1] ? 1 : -1;
  let t = w.time;
  while (!a.over(p)) {
    const zu2 = () => w.people.visits.at('buecherkuppen/bibliothek:wippe').filter((q) => q.pose === 'sitz');
    yield* dauert(p, a, 3, zu2().length > 1 ? 'wippt. Eins und eins ist zwei' : 'wippt allein. Es geht nur abwärts', 'sitz', stand!.face, () => {
      const da = zu2(), dt = w.time - t;
      t = w.time;
      // Einer von beiden führt das Brett, sonst liefe es doppelt so schnell.
      if (da[0] === p || !da.length) z.wippe = damp(z.wippe, da.length > 1 ? Math.sin(t * 2) : seite, 6, dt);
      p.lift = WIPPHOCH - seite * Math.sin(z.wippe * WIPPWINKEL) * WIPPSITZ;
    });
  }
}
const WIPPHOCH = 0.32, WIPPEN = [-1, 1].map((q) => platz(S, [WIPPE[0] + q * WIPPSITZ, WIPPE[2]], [WIPPE[0] - q, WIPPE[2]], { via: [[WIPPE[0] - 2.4, 10.2], [WIPPE[0] + q * WIPPSITZ, 10.2]], lift: WIPPHOCH }));
function* schaukeln(p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world, z = bibliothek(w), t0 = w.time;
  const setze = (weit: number) => {
    const q = (z.schaukel = 0.6 * weit * Math.sin((w.time - t0) * 2.1));
    [p.x, p.z] = s(SCHAUKEL[0], SCHAUKEL[2] - SCHAUKELSEIL * Math.sin(q));
    p.lift = SCHAUKEL[1] - SCHAUKELSEIL * Math.cos(q) - 0.3;
  };
  try {
    let weit = 0;
    while (!a.over(p)) yield* dauert(p, a, 4, 'schaukelt bis fast über das Schuldach', 'sitz', stand!.face, () => setze((weit = smooth(0, 6, w.time - t0))));
    yield* dauert(p, a, 2, 'schaukelt aus', 'sitz', stand!.face, (q) => setze(weit * (1 - smooth(0, 1, q))));
  } finally {
    z.schaukel = null;
  }
}
/** Auf den Kreidefeldern vom Schulhaus zum Tor und zurück, je Feld ein Sprung */
const FELD0 = 5.6, FELD = 0.78, FELDER = 5;
function* huepfen(p: Person, a: Acting): Script {
  const satz = function* (von: number, bis: number): Script {
    const t0 = a.world.time, dauer = 0.42;
    yield* dauert(p, a, dauer, 'hüpft und rechnet dabei laut', 'steh', s(0.6, bis > von ? 14 : 0), () => {
      const q = Math.min(1, (a.world.time - t0) / dauer);
      [p.x, p.z] = s(0.6, FELD0 + FELD * (von + (bis - von) * q));
      p.lift = Math.sin((q * TAU) / 2) * 0.28;
    });
    p.lift = 0;
  };
  while (!a.over(p)) {
    for (let i = 0; i < FELDER; i++) yield* satz(i, i + 1);
    yield* a.stay(p, 2, 'ist bei sechs. Vielleicht sieben', 'lach', s(0.6, 14));
    for (let i = FELDER; i > 0; i--) yield* satz(i, i - 1);
    yield* a.stay(p, 2.5, 'überlegt, was danach kommt', 'steh', s(0.6, 0));
  }
}

/* -------------------------------------------------------- Bibliothek */
const PULT = platz(B, [3.56, 1.05], [2, 3.4], { via: [[1.9, 1.35], [2.5, 0.95]], lift: 0.26 });
const pult = function* (p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world;
  for (let i = 0; !a.over(p); i++) {
    const kinder = w.people.visits.at('buecherkuppen/bibliothek:kissen').length > 0;
    p.hold = i % 2 ? '' : 'noten';
    const note = kinder ? ['liest vor. Mit allen Fußnoten', 'erklärt die Fußnote zur Fußnote', 'liest leiser. Es wird spannend'] : ['berichtigt ein Buch. Es war im Recht', 'vergibt eine Signatur und nimmt sie zurück', 'bittet um Ruhe. Es ist niemand laut'];
    yield* bleib(p, a, 7, note[i % 3]!, 'steh', stand!.face);
  }
  p.hold = '';
};
const lesen = (seiten: readonly [string, string]) => (p: Person, a: Acting, stand: Stand | null): Script =>
  reihum(p, a, stand!.face, [{ sec: 14, note: seiten[0], pose: 'sitz', hold: 'noten' }, { sec: 5, note: seiten[1], pose: 'sitz' }]);

const schulkind = (name: string, coat: number, home: string, pause: 'wippe' | 'schaukel' | 'hüpfen', danach: readonly PlanStep[]): PersonPlan => ({
  name, kind: 'kind', home, coat, day: [
    { hour: 6.8, text: 'packt den Ranzen aus und wieder ein', at: 'heim' }, { hour: 8, text: 'hat Unterricht', visit: 'buecherkuppen/bibliothek:unterricht' },
    { hour: 10, text: 'hat Pause', visit: `buecherkuppen/bibliothek:${pause}` }, { hour: 11.2, text: 'hat Rechnen. Ungefähr', visit: 'buecherkuppen/bibliothek:unterricht' },
    ...danach, { hour: 20.8, text: 'schläft', at: 'heim', asleep: true },
  ],
});
/** Nach der Schule wird erst weitergespielt, dann vorgelesen. */
const nachmittag = (pause: 'wippe' | 'schaukel'): readonly PlanStep[] => [{ hour: 13.1, text: 'hat schulfrei', visit: `buecherkuppen/bibliothek:${pause}` }, { hour: 15.6, text: 'hört vor dem Kamin zu', visit: 'buecherkuppen/bibliothek:kissen' }, { hour: 17.5, text: 'erzählt das Ende anders', at: 'heim' }];
const auf = 'buecherkuppen/bibliothek' as const;
export const life: Life = {
  people: [
    {
      name: 'Bruder Fußnote', home: 'randnotiz', coat: 0.08, day: [
        { hour: 5.5, text: 'berichtigt den Kalender', at: 'heim' }, { hour: 8, text: 'sitzt über den Büchern', visit: `${auf}:pult` }, { hour: 12.6, text: 'bringt einen Leserbrief', visit: 'buecherkuppen/druckerei:leserbrief' },
        { hour: 15.5, text: 'liest vor', visit: `${auf}:pult` }, { hour: 20, text: 'schreibt die Berichtigung für morgen', at: 'heim' }, { hour: 22, text: 'schläft, siehe unten', at: 'heim', asleep: true },
      ],
    },
    schulkind('Fliegerkind Falz', 0.58, 'bogen', 'hüpfen', [{ hour: 16.4, text: 'lässt Flieger steigen', visit: `${auf}:starten` }, { hour: 19.4, text: 'faltet unter der Decke weiter', at: 'heim' }]),
    schulkind('Schulkind Komma', 0.95, 'zeilenend', 'wippe', nachmittag('wippe')), schulkind('Schulkind Punkt', 0.66, 'zeilenend', 'wippe', nachmittag('wippe')), schulkind('Schulkind Silbe', 0.14, 'zeilenend', 'schaukel', nachmittag('schaukel')),
    {
      name: 'Lehrerin Fibel', home: 'dorfschule', coat: 0.78, day: [
        { hour: 6, text: 'spitzt vierzig Bleistifte', at: 'heim' }, { hour: 7.8, text: 'unterrichtet', visit: `${auf}:unterricht` }, { hour: 10, text: 'hat Pausenaufsicht', visit: `${auf}:aufsicht` },
        { hour: 11.2, text: 'unterrichtet', visit: `${auf}:unterricht` }, { hour: 13.2, text: 'geht aus', visit: ['sitzen', 'schauen'] }, { hour: 18.5, text: 'zählt die Bleistifte. Es sind neununddreißig', at: 'heim' }, { hour: 21.5, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Tante Kapitel', home: 'zeilenend', coat: 0.45, day: [
        { hour: 7, text: 'sucht ihre Brille mit ihrer Brille', at: 'heim' }, { hour: 9, text: 'liest', visit: `${auf}:lesetisch` }, { hour: 12, text: 'spaziert mit offenem Ausgang', visit: ['sitzen', 'schauen', 'kaufen'] },
        { hour: 19, text: 'liest das Ende zuerst', at: 'heim' }, { hour: 22.5, text: 'schläft über Seite drei', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Herr Nachwort', home: 'randnotiz', coat: 0.28, day: [
        { hour: 8, text: 'frühstückt nachträglich', at: 'heim' }, { hour: 11.4, text: 'wird befragt', visit: 'buecherkuppen/druckerei:befragt' }, { hour: 14, text: 'liest am Kamin', visit: `${auf}:sessel` },
        { hour: 19, text: 'hat noch etwas anzumerken', at: 'heim' }, { hour: 21.5, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
  ],
  offers: [
    { id: `${auf}:unterricht`, kind: 'helfen', node: 'tür:dorfschule', inside: 'dorfschule', room: 8, notes: ['ist im Unterricht'], ...ARBEIT },
    { id: `${auf}:aufsicht`, kind: 'helfen', node: 'schulhof', room: [platz(S, [2.2, 6.6], [2, 12])], hold: 'becher', notes: ['zählt die Kinder. Es sind ungefähr alle'], ...ARBEIT },
    { id: `${auf}:wippe`, kind: 'spielen', node: 'schulhof', room: WIPPEN, notes: ['wippt'], script: wippen, ...ARBEIT },
    { id: `${auf}:schaukel`, kind: 'spielen', node: 'schulhof', room: [platz(S, [SCHAUKEL[0], SCHAUKEL[2]], [SCHAUKEL[0], 14], { via: [[-2.6, 9.9], [SCHAUKEL[0], 9.9]], lift: 0.245 })], notes: ['schaukelt'], script: schaukeln, ...ARBEIT },
    { id: `${auf}:hüpfen`, kind: 'spielen', node: 'schulhof', room: [platz(S, [0.6, FELD0], [0.6, 14])], notes: ['hüpft'], script: huepfen, ...ARBEIT },
    { id: `${auf}:pult`, kind: 'helfen', node: 'lesesaal', room: [PULT], roofed: true, notes: ['ordnet Bücher'], script: pult, ...ARBEIT },
    {
      id: `${auf}:kissen`, kind: 'spielen', node: 'lesesaal', room: ([[-4.95, 2.45], [-4.3, 2.9], [-3.5, 2.8], [-3, 2.2]] as const).map(([x, z]) => platz(B, [x, z], [-4.15, 1.2], { via: [[-2.2, 2.9]], lift: 0 })), pose: 'sitz', roofed: true,
      notes: ['hört zu. Gleich kommt eine Fußnote', 'kennt das Ende schon und sagt nichts', 'hört zu und sieht ins Feuer'], ...ARBEIT,
    },
    {
      id: `${auf}:lesetisch`, kind: 'sitzen', node: 'lesesaal', room: [-0.6, 0.55, 1.7].map((x) => platz(B, [x, 0.4], [x, -0.6], { via: [[x, 1.35]], lift: 0.125 })), roofed: true, hours: [8, 19.5], stay: [50, 110], appeal: GROSSE,
      notes: ['liest'], script: lesen(['liest leise', 'blättert zurück. Wer war das noch gleich']),
    },
    { id: `${auf}:sessel`, kind: 'sitzen', node: 'lesesaal', room: [platz(B, [-2.05, -1.35], [-2.5, -2.2], { via: [[-1.35, 0.6], [-1.5, -1.9], [-2.15, -1.75]], lift: 0.15 })], roofed: true, notes: ['liest'], script: lesen(['liest das Nachwort zuerst', 'sieht ins Feuer. Es hat keine Seitenzahlen']), ...ARBEIT },
    { id: `${auf}:starten`, kind: 'helfen', node: 'fliegerrampe', room: [HEBEL], bring: 'brief', notes: ['lässt Flieger steigen'], script: rampe, ...ARBEIT },
    { id: `${auf}:zusehen`, kind: 'schauen', node: 'fliegerrampe', room: [0.6, 1.9, 3.2].map((x) => platz(R, [x, 4], [8.1, 2.6])), hours: [16.4, 18.5], stay: [35, 70], notes: ['wettet auf das falsche Dach und gewinnt', 'sieht einem Flieger nach'] },
    { id: `${auf}:gutes-papier`, kind: 'helfen', node: 'fliegerrampe', room: [platz(R, [-2.2, 4], [-2.4, 2.4])], stay: [12, 18], notes: ['prüft das Papier. Es ist gutes. Er sagt nichts'], appeal: () => 0 },
    { id: `${auf}:interview`, kind: 'helfen', node: 'fliegerrampe', room: [bank(-0.55)], notes: ['führt Interviews'], script: interview(`${auf}:befragt`), ...ARBEIT },
    { id: `${auf}:befragt`, kind: 'sitzen', node: 'fliegerrampe', room: [bank(0.45)], hours: [14.4, 17.4], stay: [30, 45], appeal: GROSSE, notes: ['erzählt Agathe etwas. Es klingt gut'] },
  ],
};
