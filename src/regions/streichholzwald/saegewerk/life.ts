import { perWorld } from '../../../core/per-world.ts';
import type { XZ } from '../../../core/path.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Script, Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { gleite } from '../../gleiten.ts';
import { ARBEIT, besetzt, geht, stürmt, tut } from '../ablauf.ts';
import { haltZeit } from '../../haltzeit.ts';
import { GRUND, SPAN, bahn } from '../land/lage.ts';
import { GESELLE, LEHRLING, arbeitsgang, nachmessen, zumMessen } from './fertigung.ts';
import { WERK, plan } from './plan.ts';
import { GATTER } from './gatter.ts';
import { KISTE, MAST } from './tauchen.ts';

/** `läuft`: Erna hat den Hebel umgelegt. `trägt`: wer gerade ein Bündel Hölzchen an den Topf bringt, höchstens einer. `gebracht`: Dort liegt eines. `aus`: Weltzeit, zu der es zuletzt abgestellt wurde */
export const werk = perWorld('streichholzwald/saegewerk', (): { läuft: boolean; trägt: Person | null; gebracht: boolean; aus: number } => ({ läuft: false, trägt: null, gebracht: false, aus: -1e3 }));

/** Das Gatter läuft auch allein weiter, wenn Erna kurz an der Lade oder am Topf ist. Mit den Trupps geht sie nie (sim/holztausch.ts), sonst stünde es still. */
export const sägt = (w: World): boolean => werk(w).läuft && w.hour > 5 && w.hour < 18;
/** Wer gerade in der Halle ist, zuerst Erna am Pult */
export const drin = (w: World): Person | undefined => {
  const da = w.people.list.filter((p) => p.visible && Math.abs(p.x - WERK[0]) < 4.8 && Math.abs(p.z - WERK[2]) < 4);
  return da.find((p) => besetzt(w, 'streichholzwald/saegewerk:pult').includes(p)) ?? da[0];
};

const halle = plan.walk!.nodes['halle']!, rampe = plan.walk!.nodes['rampe']!;
/** Stamm kurz vor dem Gatter, Auslauf der Hölzchen */
const STAMM: XZ = [WERK[0] - 1.6, WERK[2]], LEISTEN: XZ = [WERK[0] + 2.6, WERK[2]];
const PULT: Stand = { at: [-248.3, 7.3], face: [-249.1, 6.4], lift: 0.3 };

/** Hat jemand die große Säge angetippt? Dann fahren alle in der Halle zusammen und lachen. */
const saust = (w: World): boolean => griff(w, GATTER).seit < 2;
function* staunt(p: Person, a: Acting): Script {
  const hält = p.hold;
  p.hold = '';
  p.mood = 'staunt';
  yield* a.stay(p, 1.3, 'hält die Mütze fest. So schnell war die Säge noch nie', 'schreck', STAMM);
  p.mood = 'lacht';
  yield* a.stay(p, 1.8, 'lacht und klopft sich die Späne ab', 'lach', STAMM);
  p.mood = 'ruhig';
  p.hold = hält;
}
/** Wie `tut` in ablauf.ts, nur erschrickt man dabei über die Säge. */
function* werkelt(p: Person, a: Acting, sec: number, note: string, pose: 'schau' | 'arbeit', face: XZ): Script {
  for (const end = a.world.time + sec; a.world.time < end && !a.over(p); ) {
    if (saust(a.world)) yield* staunt(p, a);
    yield* a.stay(p, 0.5, note, pose, face);
  }
}
function* pult(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world, hebel = s!.face;
  let geprüft = false;
  try {
    yield* tut(p, a, 5, 'riecht am Stamm. Nordhang, leicht beleidigt', 'schau', STAMM);
    yield* tut(p, a, 2, 'legt den Hebel um', 'arbeit', hebel);
    werk(w).läuft = !a.over(p);
    while (!a.over(p)) {
      if (!geprüft && w.hour >= 11 && w.hour < 12.5 && !stürmt(w)) {
        geprüft = true;
        yield* kontrolle(p, a, s!);
      }
      if (zumMessen(w)) yield* nachmessen(p, a, halle, s!.at, s!.lift ?? 0);
      yield* werkelt(p, a, 9, 'hört am Klang, dass alles stimmt', 'schau', STAMM);
      yield* werkelt(p, a, 7, 'misst ein Hölzchen nach. Zu kurz', 'arbeit', hebel);
      p.mood = 'grantig';
      yield* tut(p, a, 3, 'schüttelt den Kopf und legt es trotzdem zu den anderen', 'schau', LEISTEN);
      p.mood = 'ruhig';
    }
    yield* a.stay(p, 1.5, 'stellt das Gatter ab', 'arbeit', hebel);
  } finally {
    if (werk(w).läuft) werk(w).aus = w.time;
    werk(w).läuft = false;
  }
}
/** Einmal am Tag hinüber zur Lade. Das Gatter läuft allein weiter. Bei Sturm entfällt der Gang. */
function* kontrolle(p: Person, a: Acting, s: Stand): Script {
  p.lift = 0;
  yield* geht(p, a, 'geht nachsehen, ob die Lade noch schließt', [halle]);
  yield* a.walk(p, 'streichholzwald/saegewerk:rampe');
  yield* a.line(p, [-222.7, -0.7]);
  yield* tut(p, a, 14, 'schaut in die Lade und zählt still. Es sind zu wenige', 'schau', [-228, -0.7]);
  yield* geht(p, a, 'geht zurück ans Gatter', [rampe]);
  yield* a.walk(p, 'streichholzwald/saegewerk:halle');
  yield* a.line(p, s.at);
  p.lift = s.lift ?? 0;
}

/** Am Spänehaufen unter dem Gatter */
const FEGEN: Stand = { at: [-246.6, 6.75], face: [-246.2, 5.6] };
/** Hinter der Säge vom Rollentisch, hinaus und in die Kiste neben dem Tauchtopf */
const HOLEN: Stand = { at: [-242.7, 6.3], face: [-242.7, 5], via: [[-244.8, 9.2], [-240.7, 9.6]] };
const ABSTELLEN: Stand = { at: [MAST[0] + KISTE.x, 9.95], face: [MAST[0] + KISTE.x, MAST[2] + KISTE.z] };
function* helfen(p: Person, a: Acting, s: Stand | null): Script {
  const { at, face } = s!, fegt = s === FEGEN, w = a.world, r = p.circle.visit;
  const ruft = () => arbeitsgang(w, p, !werk(w).trägt && w.people.visits.at('streichholzwald/saegewerk:helfen').length > 1);
  /** Wie `tut`, hört aber auch auf, wenn der Tauchtopf ruft. */
  const weilt = function* (sec: number, note: string, pose: 'arbeit' | 'schau'): Script {
    for (const end = w.time + sec; w.time < end && !a.over(p) && !ruft(); ) {
      if (saust(w)) yield* staunt(p, a);
      yield* a.stay(p, 0.5, note, pose, face);
    }
  };
  try {
    while (!a.over(p)) {
      const gang = ruft();
      if (gang) {
        yield* gang(p, a);
        yield* geht(p, a, 'geht zurück in die Halle', [halle, at]);
        continue;
      }
      if (fegt) {
        p.hold = 'besen';
        yield* weilt(r.range(10, 16), r.pick(['fegt Späne auf einen Berg. Der Berg ist der Stolz des Werks', 'fegt um den Berg herum']), 'arbeit');
        p.hold = '';
      } else yield* weilt(r.range(8, 13), r.pick(['zählt Hölzchen und fängt wieder von vorn an', 'nickt jedem Hölzchen einzeln zu']), 'schau');
      if (a.over(p) || ruft() || stürmt(w) || werk(w).trägt) continue;
      werk(w).trägt = p;
      yield* geht(p, a, 'holt vier Hölzchen, frisch gesägt', [halle, HOLEN.at]);
      yield* a.stay(p, 1.5, 'fasst das Bündel ordentlich an', 'arbeit', HOLEN.face);
      p.carry = true;
      werk(w).gebracht = false;
      yield* geht(p, a, 'trägt Hölzchen zum Tauchtopf. Dort bekommen sie ihren Kopf', [halle, ...HOLEN.via!, ABSTELLEN.at]);
      p.goal = 0;
      yield* w.wait(0.4);
      p.carry = false;
      werk(w).gebracht = true;
      yield* a.stay(p, 1.5, 'schiebt das Bündel zurecht', 'arbeit', ABSTELLEN.face);
      yield* geht(p, a, 'geht zurück in die Halle', [HOLEN.via![1]!, HOLEN.via![0]!, halle, at]);
      werk(w).trägt = null;
    }
  } finally {
    p.hold = '';
    p.carry = false;
    if (werk(w).trägt === p) werk(w).trägt = null;
  }
}

const zusehen = [-245.4, -244.4, -243.4].map((x): Stand => ({ at: [x, 10.1], face: [x, 5], via: [[-241.9, 10.75], [x, 10.75]] }));
/** Auf dem vorderen Zweig des Lagers, Blick zum Gatter */
const pause = [-247.2, -245.6].map((x): Stand => ({ at: [x, 11.66], face: [x, 6], via: [[-241.9, 10.75], [x, 10.75]], lift: 0.54 }));

/* ------------------------------------------------------- Der lange Span */
const SPUR = Array.from({ length: 50 }, (_, i): readonly [number, number, number] => { const [x, y, z] = bahn(0.02 + (i / 49) * 0.98); return [SPAN.x + x, GRUND + y - 0.25, SPAN.z + z]; });
/** Hinten die Leiter hinauf, sitzend hinunter bis ans Kissen, über die Stufen am Hobel hinaus */
function* rutschen(p: Person, a: Acting, s: Stand | null): Script {
  const P = a.world.people;
  yield* geht(p, a, 'geht um den Span herum zur Leiter', [[-272.6, 13.6], [-273, 4], [-286, 4.4], [-286, 5.8]]);
  p.note = 'klettert auf den Span. Oben weht es';
  yield* gleite(P, p, [[-286, GRUND + 15.2, 5.8], SPUR[0]!], 2);
  p.note = 'rutscht den ganzen Span hinunter';
  p.mood = 'lacht';
  yield* gleite(P, p, [...SPUR, [-282.8, 4.05, 12.3]], 7.5, 'sitz');
  p.mood = 'froh';
  p.note = 'will gleich noch einmal';
  yield* gleite(P, p, [[-284.1, 4.4, 13.6], [-284.1, GRUND, 16]], 1.4);
  yield* a.line(p, s!.at);
  yield* a.stay(p, 3, 'zupft sich Holzlocken aus dem Schal und will gleich noch einmal', 'steh', [SPAN.x, SPAN.z]);
}

/* ---------------------------------------------------- Ladekran am Halt */
const WARTET = ['wartet am Kran auf den Langen Samstag', 'schaut das Gleis hinunter. Der Lange Samstag kommt nie zu spät, er sagt nur nicht, wann', 'prüft das Seil. Es ist ein Faden, aber ein guter'] as const;
/** `halt`: Ankunft des Zugs in Weltzeit, zu dem jemand rechtzeitig an der Kurbel stand. land/build.ts bringt diese Fuhre dann zu Ende. */
export const kran = perWorld('streichholzwald/saegewerk:kran', () => ({ halt: -Infinity }));
/** Wer später kommt, schafft die Fuhre nicht mehr bis zur Abfahrt. */
const RECHTZEITIG = 1;
/** Steht der Lange Samstag in Span, dreht sie die Kurbel. */
function* laden(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world, lädt = () => haltZeit(w, 'ort:span') >= 0;
  for (let i = 0; !a.over(p); i++) {
    // Kurz nachsehen: Der Zug wartet nicht, bis sie es merkt.
    for (const end = w.time + 40; w.time < end && !lädt() && !a.over(p); ) yield* a.stay(p, 0.2, WARTET[i % WARTET.length]!, 'steh', s!.face);
    const seit = haltZeit(w, 'ort:span');
    if (seit >= 0 && seit < RECHTZEITIG) kran(w).halt = w.time - seit;
    while (lädt() && !a.over(p)) yield* a.stay(p, 0.2, 'kurbelt Holz auf den Langen Samstag. Ein Streichholz nach dem anderen', 'arbeit', s!.face);
  }
}

export const life: Life = {
  people: [
    { name: 'Sägemeisterin Erna Span', home: 'gasthof', coat: 0.02, day: [
      { hour: 6, text: 'ist unterwegs ins Werk', visit: 'streichholzwald/saegewerk:pult' },
      { hour: 17.4, text: 'macht Feierabend', visit: 'streichholzwald/kalter-ofen:stammplatz' },
      { hour: 21, text: 'liegt in ihrer Kammer. Auch das Bett ist zu kurz', at: 'heim', asleep: true },
    ] },
    { name: GESELLE, home: 'gasthof', coat: 0.11, day: [
      { hour: 6.3, text: 'ist unterwegs ins Werk', visit: 'streichholzwald/saegewerk:helfen' },
      { hour: 11.7, text: 'geht in die Pause', visit: 'streichholzwald/saegewerk:pause' },
      { hour: 12.6, text: 'geht wieder ans Werk', visit: 'streichholzwald/saegewerk:helfen' },
      { hour: 16.2, text: 'hat Feierabend', visit: ['essen'] },
      { hour: 21.2, text: 'träumt von geraden Brettern', at: 'heim', asleep: true },
    ] },
    { name: LEHRLING, home: 'gasthof', coat: 0.32, day: [
      { hour: 6.5, text: 'ist unterwegs ins Werk', visit: 'streichholzwald/saegewerk:helfen' },
      { hour: 11.9, text: 'geht in die Pause', visit: 'streichholzwald/saegewerk:pause' },
      { hour: 12.5, text: 'geht wieder ans Werk', visit: 'streichholzwald/saegewerk:helfen' },
      { hour: 14.4, text: 'schaut nach, ob die Lade voll ist', visit: 'streichholzwald/saegewerk:lade' },
      { hour: 17.2, text: 'prüft den langen Span. Beruflich', visit: 'streichholzwald/saegewerk:rutsche' },
      { hour: 18.3, text: 'hat Feierabend', visit: ['essen'] },
      { hour: 20.5, text: 'schläft mit dem Zollstock unterm Kissen', at: 'heim', asleep: true },
    ] },
    { name: 'Kranführerin Haspel', home: 'gasthof', coat: 0.5, hat: 0.02, day: [
      { hour: 6.6, text: 'geht zum Kran', visit: 'streichholzwald/saegewerk:kran' },
      { hour: 18.5, text: 'hat Feierabend', visit: ['essen'] },
      { hour: 21, text: 'schläft. Im Traum hebt sie Wolken', at: 'heim', asleep: true },
    ] },
  ],
  offers: [
    { id: 'streichholzwald/saegewerk:pult', kind: 'helfen', node: 'halle', room: [PULT], ...ARBEIT, roofed: true, notes: ['tritt ans Pult'], script: pult },
    { id: 'streichholzwald/saegewerk:helfen', kind: 'helfen', node: 'halle', room: [FEGEN, { at: [-243.2, 6.5], face: LEISTEN }], ...ARBEIT, roofed: true, notes: ['packt mit an'], script: helfen },
    { id: 'streichholzwald/saegewerk:pause', kind: 'sitzen', node: 'sägehof', room: pause, ...ARBEIT, hold: 'becher', notes: ['macht Pause auf einem Zweig', 'trinkt kalten Tee und schaut dem Gatter bei der Arbeit zu'] },
    { id: 'streichholzwald/saegewerk:zusehen', kind: 'schauen', node: 'sägehof', room: zusehen, stay: [12, 26], hours: [6, 16], open: sägt, notes: ['schaut dem Gatter zu', 'zählt Hölzchen mit', 'hält respektvoll Abstand zum Sägemehl'] },
    { id: 'streichholzwald/saegewerk:rutsche', kind: 'spielen', node: 'hobel', room: [{ at: [-283.4, 16.9], face: [SPAN.x, SPAN.z] }], stay: [1, 2], hours: [8, 19.5], notes: ['nimmt Anlauf'], script: rutschen },
    { id: 'streichholzwald/saegewerk:span', kind: 'schauen', node: 'hobel', room: [[-288.5, 17.6], [-287, 18], [-280.6, 18]].map(([x, z]): Stand => ({ at: [x!, z!], face: [SPAN.x, SPAN.z] })), stay: [16, 34], hours: [8, 20], notes: ['sieht am Span hinauf und zählt die Windungen', 'hält die Mütze fest, schon beim Zusehen'] },
    { id: 'streichholzwald/saegewerk:haltebank', kind: 'sitzen', node: 'halt', room: [-245.6, -243.6].map((x): Stand => ({ at: [x, -31.2], face: [x, -40], via: [[-242.8, -33.2], [x, -32.3]], sitz: 0.73 })), stay: [25, 60], hours: [7, 21], notes: ['wartet auf den Zug und riecht am Holz', 'sitzt im Briefchen und zählt die Streichhölzer nach'] },
    { id: 'streichholzwald/saegewerk:kran', kind: 'helfen', node: 'halt', room: [{ at: [-233.7, -32.2], face: [-231.5, -32.1], via: [[-236.2, -32.6]], lift: 0.4 }], ...ARBEIT, notes: [WARTET[0]], script: laden },
    { id: 'streichholzwald/saegewerk:lade', kind: 'schauen', node: 'rampe', room: [[-223.3, -1.2], [-223.3, -0.2]].map(([x, z]): Stand => ({ at: [x!, z!], face: [-229, z!] })), stay: [10, 20], hours: [7, 20], notes: ['schaut in die Lade', 'schätzt, wie viele Hölzer hineinpassen'] },
  ],
};
