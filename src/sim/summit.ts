import type { XZ } from '../core/path.ts';
import { PEAK, floorAt, poi, walk } from '../world/layout.ts';
import { PULPIT_FOOT, climb, descend, onPulpit } from './cableway.ts';
import { island, path } from './paths.ts';
import { amRohr, auge, bild } from './sternbilder.ts';
import type { People, Person } from './people.ts';
import type { Acting, Offer, Script, Stand } from './visit.ts';

/** Maße der Sternwarte gelten ab der Kuppelmitte (regions/stadt/sternwarte). Terrasse und Stube haben denselben Boden. */
const HILL: XZ = [86.4, -45.4], FLOOR = PEAK.y + 0.32, EYEPIECE = PEAK.y + 1.35;
const at = (x: number, z: number): XZ => [HILL[0] + x, HILL[1] + z];
const STEPS: readonly XZ[] = [at(1.9, 3.08), at(2.75, 2.95)], TUBE = at(4.35, 2.55), DOORWAY = at(1.4, 3.1);

island('gipfelbahn', onPulpit(PULPIT_FOOT));
path('sternwarte', [at(-1.6, 3.2), at(0.6, 3.3), at(1.4, 3.1)], 'gipfelbahn');

/** Geht auf gleicher Höhe, auch wo darunter der Hang abfällt. */
function* level(P: People, p: Person, y: number, points: readonly XZ[]): Script {
  for (const _ of P.line(p, points, Math.min(p.pace, 1.2))) {
    P.float(p, y);
    yield;
  }
}
/** Steigt auf dem Weg nach `to` gleichmäßig auf die Höhe `y`. */
function* steps(P: People, p: Person, to: XZ, y: number): Script {
  const from = p.y, whole = Math.hypot(to[0] - p.x, to[1] - p.z) || 1;
  for (const _ of P.line(p, [to], Math.min(p.pace, 1.2))) {
    P.float(p, y + ((from - y) * Math.hypot(to[0] - p.x, to[1] - p.z)) / whole);
    yield;
  }
}
/** Über die Stufen auf die Terrasse, dort `act`, dann zurück zum Wegpunkt */
function* terrace(P: People, p: Person, spot: XZ, act: () => Script): Script {
  const n = walk[poi.sternwarte!]!;
  yield* steps(P, p, STEPS[0]!, FLOOR);
  yield* level(P, p, FLOOR, [STEPS[1]!, spot]);
  yield* act();
  yield* level(P, p, FLOOR, [STEPS[1]!, STEPS[0]!]);
  yield* steps(P, p, DOORWAY, floorAt(...DOORWAY));
  p.lift = 0;
  yield* P.line(p, [[n.x, n.z]], p.pace);
}

/** Wer bei Stromausfall oben festsitzt, wartet bei der Astronomin im Warmen. Hinaus geht es nacheinander. */
export function* refuge(P: People, p: Person, until: () => boolean): Script {
  const inside: XZ[] = [at(3.7, 0.2), at(3.9, -1.2), at(3.95, -2.6)], home = p.node;
  p.note = 'geht in die Sternwarte, bis wieder Gondeln fahren';
  yield* P.walkTo(p, poi.sternwarte!);
  yield* terrace(P, p, inside[0]!, function* () {
    yield* level(P, p, FLOOR, inside);
    p.visible = false;
    p.within = 'sternwarte';
    p.note = 'trinkt Tee in der Sternwarte und wartet auf den Strom';
    while (!until()) yield;
    yield* P.w.wait((p.id % 7) * 2);
    p.within = '';
    p.visible = true;
    p.note = 'bedankt sich für den Tee';
    yield* level(P, p, FLOOR, [...inside].reverse());
  });
  yield* P.walkTo(p, home);
}

/** Ein Platz über dem Hang. Der Kern führt nur bis `from`, den Aufstieg macht das Skript. */
type Perch = Stand & { readonly spot: XZ };
const perch = (from: XZ, spot: XZ, face: XZ): Perch => ({ at: from, spot, face });
const FOOT = onPulpit(PULPIT_FOOT);

export function summit(P: People): Offer[] {
  const w = P.w;
  let peeking: Person | null = null;
  /** Reihum ans Kinderfernrohr. Wer wartet, schaut mit bloßem Auge hinauf. */
  function* peek(p: Person, a: Acting, s: Stand | null): Script {
    const { spot } = s as Perch;
    yield* terrace(P, p, spot, function* () {
      while (!a.over(p)) {
        yield* P.stay(p, 5 + (p.id % 4) * 2, s!.face, 'schau');
        if (peeking || a.over(p)) continue;
        peeking = p;
        try {
          const az = w.viewer.azimuth(...TUBE);
          yield* level(P, p, FLOOR, [[TUBE[0] - Math.sin(az) * 0.55, TUBE[1] - Math.cos(az) * 0.55]]);
          p.mood = 'staunt';
          yield* P.stay(p, 9, TUBE, 'schau');
          yield* level(P, p, FLOOR, [spot]);
        } finally {
          peeking = null;
          p.mood = 'ruhig';
        }
      }
    });
  }
  const east = (p: XZ): Perch => perch(DOORWAY, p, [p[0] + 5, p[1]]);
  const lean = (p: Person, a: Acting, s: Stand | null): Script => terrace(P, p, (s as Perch).spot, () => P.stay(p, () => a.over(p), s!.face, 'schau'));
  /** Oft ist die Begleitung zuerst oben. Gezählt wird erst, wenn jemand zum Zählen da ist. */
  const chaperon = (p: Person, a: Acting, s: Stand | null): Script => terrace(P, p, (s as Perch).spot, function* () {
    while (!a.over(p)) {
      p.note = P.visits.at('stadt/sternwarte:kinderrohr').length ? 'zählt die Kinder. Es sind noch alle da' : 'hält den Kindern das kleine Fernrohr frei';
      yield* P.stay(p, 2, s!.face, 'schau');
    }
  });
  return [
    { id: 'stadt/seilbahn-piste:kanzel', kind: 'schauen', node: 'gipfelbahn', stay: [25, 50], hours: [8, 19], notes: ['sieht die ganze Welt. Sie hat einen Rand', 'schreibt sich ins Gipfelbuch'],
      room: [perch(FOOT, [3.3, 0.12], onPulpit([3.36, 4])), perch(FOOT, [2.75, 0.45], onPulpit([2.6, 4]))],
      script: function* (p, a, s) {
        yield* climb(P, p, (s as Perch).spot);
        yield* P.stay(p, () => a.over(p), s!.face, 'schau');
        yield* descend(P, p);
        p.lift = 0;
      } },
    { id: 'stadt/sternwarte:kinderrohr', kind: 'schauen', node: 'sternwarte', stay: [900, 900], hours: [12, 19.4], notes: ['will auch einmal durchsehen', 'hat ein Auge gesehen. Ein sehr großes'], appeal: () => 0, script: peek,
      room: [at(3.35, 1.85), at(3.05, 1.05), at(3.8, 0.8), at(4.55, 0.75)].map((p) => perch(DOORWAY, p, at(p[0] - HILL[0], 9))) },
    { id: 'stadt/sternwarte:terrasse', kind: 'schauen', node: 'sternwarte', stay: [45, 80], hours: [9, 19.4], notes: ['lehnt an der Brüstung und schaut übers Harzmeer', 'sucht den Himmel nach dem Großen Auge ab'],
      room: [at(5.05, -0.6), at(5.05, 0.2)].map(east), script: lean },
    { id: 'stadt/sternwarte:begleitung', kind: 'helfen', node: 'sternwarte', stay: [900, 900], hours: [12, 19.4], notes: ['zählt die Kinder. Es sind noch alle da'], appeal: () => 0, room: [east(at(5.05, 1.4))], script: chaperon },
  ];
}

type Post = 'okular' | 'bett' | 'tee' | 'tafel' | 'terrasse';
/** Näher als so weckt das Große Auge die Astronomin (regions/stadt/sternwarte/build.ts). */
const WAKES = 15;

/** Lupe: nachts am Okular, vormittags im Feldbett, nachmittags an der Tafel, abends bei den Gästen. */
export function* astronomer(P: People, p: Person): Script {
  const w = P.w, v = w.viewer, door = at(3.9, -1.2), room = at(3.95, -2.6);
  const due = (): Post => {
    const h = w.hour;
    if (amRohr(w)) return 'okular';
    if (h >= 6.5 && h < 12.5) return Math.hypot(v.x - HILL[0], v.y - PEAK.y, v.z - HILL[1]) < WAKES ? 'okular' : 'bett';
    return h >= 12.5 && h < 13.5 ? 'tee' : h >= 13.5 && h < 16 ? 'tafel' : h >= 18 && h < 19.5 ? 'terrasse' : 'okular';
  };
  const spot: Record<Exclude<Post, 'okular' | 'bett'>, { via: XZ[]; at: XZ; note: string }> = {
    tee: { via: [], at: at(4.35, -1.8), note: 'trinkt Tee. Der zweite Becher steht immer bereit' },
    tafel: { via: [room], at: at(3.85, -4), note: 'zeichnet das Große Auge, zum neunten Mal' },
    terrasse: { via: [door, at(3.7, 0.2)], at: at(2.95, 2.05), note: 'zeigt den Kindern das Große Auge' },
  };
  const hide = (yes: boolean): void => {
    p.visible = !yes;
    p.within = yes ? 'sternwarte' : '';
  };
  for (let now = due(), inside = false; ; now = due()) {
    if (now === 'okular') {
      // Hinter dem Turm die Treppe hinauf
      if (inside) {
        hide(true);
        yield* w.wait(3);
      }
      hide(false);
      inside = false;
      let az = v.azimuth(...HILL);
      while (due() === 'okular') {
        const gast = amRohr(w);
        if (gast) {
          // Neben dem Gast: Sie hält ihm das Glas und schaut mit.
          [p.x, p.z] = at(...gast);
          P.float(p, EYEPIECE);
          const { lebt } = bild(w), da = auge(w);
          p.goal = da > 1.6 ? 0.1 : lebt < 0 ? 0.35 : 0.2;
          // Mit offenem Mund sähe ihr Staunen im Halbdunkel wie Schreck aus: Solange das Bild lebt, strahlt sie nur.
          p.pose = da < 0 ? 'handlinks' : da < 1.6 ? 'arbeit' : 'wink';
          p.mood = 'froh';
          p.note = 'schaut mit dir durch das große Rohr';
          yield;
          p.mood = 'ruhig';
          continue;
        }
        const want = v.azimuth(...HILL), d = Math.atan2(Math.sin(want - az), Math.cos(want - az));
        az += Math.max(-0.9 * P.dt, Math.min(0.9 * P.dt, d));
        [p.x, p.z] = at(-Math.sin(az) * 1.55, -Math.cos(az) * 1.55);
        P.float(p, EYEPIECE);
        p.goal = az;
        p.pose = 'schau';
        p.note = v.dist < 40 && v.active ? 'sieht dich an. Durch das große Rohr' : P.inTurn(p, ['vermisst das Große Auge. Also dich', 'putzt die Linse. Du bist jetzt schärfer', 'zählt Sterne und fängt bei jeder Wolke von vorn an']);
        yield;
      }
    } else if (now === 'bett') {
      hide(true);
      inside = true;
      [p.x, p.z] = at(4.6, -3.1);
      P.float(p, FLOOR);
      p.note = 'schläft, den Schal über den Augen';
      while (due() === 'bett') yield;
    } else {
      const s = spot[now];
      if (!inside) {
        hide(true);
        yield* w.wait(3);
        [p.x, p.z] = room;
        inside = true;
      }
      hide(false);
      P.float(p, FLOOR);
      p.note = s.note;
      yield* level(P, p, FLOOR, [...s.via, s.at]);
      while (due() === now) {
        const look = v.azimuth(p.x, p.z), near = v.dist < 40 && v.active;
        p.goal = now === 'tafel' ? (near && w.time % 9 < 3 ? look : Math.PI) : now === 'tee' ? Math.PI / 2 : look;
        p.pose = now === 'tafel' ? 'arbeit' : now === 'terrasse' && near ? 'wink' : now === 'tee' ? 'steh' : 'schau';
        yield;
      }
      yield* level(P, p, FLOOR, [...[...s.via].reverse(), room]);
    }
  }
}
