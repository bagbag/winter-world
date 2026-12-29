import { perWorld } from '../../../core/per-world.ts';
import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import { hub, type Acting, type Script } from '../../../sim/visit.ts';
import { von } from '../ort.ts';

/** Sack auf Rutschs Rundrutsche: 0 oben, 1 unten, -1 keiner. Wanda schickt ihn los, die Ansicht zeigt ihn. */
export const rutsche = perWorld('wollweiden/muehlen/rutsche', () => ({ sack: -1 }));
/** Unter diesem Wind steht alles, siehe `pace` in zustand.ts. */
const FLAUTE = 0.13;
const FAHRT = 5;

/** Arbeitet, solange die Mühle läuft. Bei Flaute wartet sie und nimmt es dem Wind übel. */
export function* mahlen(p: Person, a: Acting, face: XZ, notes: readonly [string, ...string[]]): Script {
  while (!a.over(p)) {
    const still = a.world.weather.wind < FLAUTE;
    p.mood = still ? 'grantig' : 'ruhig';
    yield* a.stay(p, 6, still ? 'wartet auf den Wind. Er weiß Bescheid' : p.circle.visit.pick(notes), still ? 'steh' : 'arbeit', face);
  }
}
/** Ruft, und ein Sack kommt die Rutsche herunter, dann wird das Kissen zurechtgeklopft. */
export function* säcke(p: Person, a: Acting, kissen: XZ, oben: XZ): Script {
  const r = rutsche(a.world), w = a.world;
  try {
    while (!a.over(p)) {
      yield* a.stay(p, 2.5, 'ruft „Rutsch“', 'schau', oben);
      for (const from = w.time; w.time < from + FAHRT; ) {
        r.sack = (w.time - from) / FAHRT;
        p.pose = 'schau';
        yield;
      }
      r.sack = 1;
      if (a.over(p)) break;
      yield* a.stay(p, 7, 'klopft den Sack zurecht. Er hat es gut gemacht', 'arbeit', kissen);
      r.sack = -1;
      if (!a.over(p)) yield* a.stay(p, 2, 'schreibt einen Strich an', 'steh', kissen);
    }
  } finally {
    r.sack = -1;
  }
}

/* ---------------------------------------------------------- Wohnung über Rutsch */
const innen = von(-158, 124, -0.16);
/** Fuß der Leiter und Kopf in der Luke, Höhe über dem Boden im Fingerhut */
const FUSS = innen(-1.15, 1.85), LUKE = innen(-1.15, 0.95), HOCH = 2.83;
export const LEITER = { at: FUSS, face: innen(-1.15, 0) } as const;
function* klettern(p: Person, a: Acting, auf: boolean): Script {
  const w = a.world, from = w.time, [A, B] = auf ? [FUSS, LUKE] : [LUKE, FUSS];
  p.goal = -0.16 + Math.PI;
  p.pose = 'geh';
  for (let k = 0; k < 1; ) {
    k = Math.min(1, (w.time - from) / 4);
    p.x = A[0] + (B[0] - A[0]) * k;
    p.z = A[1] + (B[1] - A[1]) * k;
    p.lift = HOCH * (auf ? k : 1 - k);
    yield;
  }
  p.pose = 'steh';
}
/** Steigt hinauf, isst am Tisch zu Abend und kommt wieder herunter. */
export function* feierabend(p: Person, a: Acting): Script {
  const tisch = innen(1.45, 1.05);
  yield* klettern(p, a, true);
  yield* a.line(p, innen(-0.2, 1.6));
  yield* a.line(p, innen(0.62, 1.22));
  p.lift = HOCH + hub({ sitz: 0.46 });
  while (!a.over(p)) {
    yield* a.stay(p, 12, 'isst Brot. Es ist gut, sie sagt es Krume aber nicht', 'sitz', tisch);
    if (!a.over(p)) yield* a.stay(p, 8, 'hört, welche Mühle gerade lügt', 'sitz', innen(1.2, 4));
  }
  p.lift = HOCH;
  yield* a.line(p, innen(-0.2, 1.6));
  yield* a.line(p, LUKE);
  yield* klettern(p, a, false);
}
