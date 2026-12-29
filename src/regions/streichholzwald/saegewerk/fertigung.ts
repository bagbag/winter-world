import type { XZ } from '../../../core/path.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { Person, Pose } from '../../../sim/people.ts';
import type { Acting, Script } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import { geht, stürmt } from '../ablauf.ts';
import { LEINE, kopfende, zieh, type Schlitten } from './fuhre.ts';
import { ARM, DAHEIM, FASST, HÄNGT, LIEGT, MAST, PLOPP } from './tauchen.ts';

/*
 * Wie aus einer Leiste wieder ein Streichholz wird: Spreißel kurbelt es in den Topf, alle pusten, Splint pustet zu nah,
 * dann geht es auf dem Schlitten einmal ums Werk und auf den Stoß vor der Halle. Erna misst nach.
 * Morgens entsteht so eines für den Vorrat. Nichts davon wird gespeichert.
 */
export const GESELLE = 'Geselle Spreißel', LEHRLING = 'Lehrling Splint';
type Phase = 'ruht' | 'taucht' | 'trocknet' | 'lädt' | 'fährt' | 'hebt';
type Fertigung = {
  phase: Phase; seit: number; /** Beginn des Tauchens in Weltzeit */ beginn: number; tag: number;
  schlitten: Schlitten; /** wer ihn an der Leine hat */ zieht: Person | null; bereit: boolean; leine: number;
  /** an diesem Tag auf den Stoß gelegt */ stoß: number | null; erna: 'fern' | 'kommt' | 'da' | 'fertig';
  /** Es brennt, oder die Leute sind im Wald: Dann fängt hier nichts Neues an. */ pause: boolean; /** Das Vorratsholz steht jetzt im Wald und will ersetzt werden. */ fehlt: boolean;
};
export const PARK = { x: -241.4, z: 12.6, ry: Math.PI } as const;
const daheim = (): Schlitten => ({ x: PARK.x, z: PARK.z, ry: PARK.ry, schwenk: 0, dreht: 0 });
export const fertigung = perWorld('streichholzwald/saegewerk:fertigung', (): Fertigung => ({ phase: 'ruht', seit: 0, beginn: 0, tag: 0, schlitten: daheim(), zieht: null, bereit: false, leine: LEINE.leer, stoß: null, erna: 'fern', pause: false, fehlt: false }));
/** Hier liegt das fertige Holz auf dem Stoß: Mitte des Schlittens, wenn es noch darauf läge, Kopf nach Westen. Eine Nacht später ist es zersägt. */
export const STOSS = { x: -245.2, y: 1.41, z: 12.6, ry: Math.PI / 2 } as const;
export const HEBT = 1.7;
export const aufStoß = (w: World): boolean => { const { stoß } = fertigung(w); return stoß !== null && (w.day === stoß || (w.day === stoß + 1 && w.hour < 5)); };
/** Sekunden seit Beginn des Tauchens und des Verladens, sonst negativ */
export const uhr = (w: World): readonly [taucht: number, lädt: number] => {
  const f = fertigung(w);
  return f.phase === 'ruht' ? [-1, -1] : [w.time - f.beginn, f.phase === 'lädt' ? w.time - f.seit : f.phase === 'fährt' || f.phase === 'hebt' ? DAHEIM + 1 : -1];
};
/** Gehört der Topf gerade dem großen Holz? */
export const tauchtGroß = (w: World): boolean => fertigung(w).phase === 'taucht' || fertigung(w).phase === 'trocknet';

const wechselt = (w: World, phase: Phase): void => void Object.assign(fertigung(w), { phase, seit: w.time });
/** Bricht jemand ab, etwa weil die Uhr springt, ist die Arbeit getan und alles steht an seinem Platz. */
function räumt(w: World): void {
  const f = fertigung(w);
  if (f.phase !== 'ruht') f.stoß = f.tag;
  Object.assign(f, { phase: 'ruht', seit: w.time, schlitten: daheim(), zieht: null, bereit: false, leine: LEINE.leer, erna: 'fern' });
}

/** Beginn am Vormittag, wenn beide da sind und das Wetter hält */
export const VON = 8.4, BIS = 10.2;
/** Ging das Vorratsholz in den Wald, kommt am selben Tag ein neues, bis zu dieser Stunde. */
const NACHSCHUB = 17;
const dran = (w: World): boolean => { const f = fertigung(w); return !f.pause && !stürmt(w) && w.hour >= VON && (f.fehlt ? w.hour < NACHSCHUB : f.tag !== w.day && w.hour < BIS); };
/** Das Holz vom Stoß geht in den Wald. */
export const gibtHer = (w: World): void => void Object.assign(fertigung(w), { stoß: null, fehlt: true });
/** Der Arbeitsgang, der jetzt auf ihn wartet. `beide`: Geselle und Lehrling stehen in der Halle und haben die Hände frei. */
export function arbeitsgang(w: World, p: Person, beide: boolean): ((p: Person, a: Acting) => Script) | null {
  const f = fertigung(w);
  if (p.name === GESELLE) return f.phase === 'ruht' && !f.zieht && beide && dran(w) ? kurbeln : null;
  return p.name === LEHRLING && tauchtGroß(w) && !f.zieht && !f.bereit ? schleppen : null;
}
/** Ruft das Holz gerade nach Erna? */
export const zumMessen = (w: World): boolean => { const f = fertigung(w); return f.erna === 'fern' && f.phase === 'taucht'; };

/* ----------------------------------------------------------------- Bewegung */
/** Läuft Punkte ab, in eigener Haltung. `je` geschieht nach jedem Schritt. */
function* läuft(p: Person, w: World, pts: readonly XZ[], tempo: number, pose: Pose, je?: (dt: number) => void): Script {
  let vor = w.time;
  p.pose = pose;
  for (const [x, z] of pts) for (;;) {
    const dt = w.time - vor, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = tempo * dt;
    vor = w.time;
    p.speed = tempo;
    if (d > 0.01) p.goal = Math.atan2(dx, dz);
    const da = s >= d;
    if (da) [p.x, p.z] = [x, z];
    else p.x += (dx / d) * s, p.z += (dz / d) * s;
    je?.(dt);
    if (da) break;
    yield;
  }
  p.speed = 0;
  p.pose = 'steh';
}
function* bis(p: Person, a: Acting, note: string, pose: Pose, face: XZ, gilt: () => boolean): Script {
  while (!gilt()) yield* a.stay(p, 0.2, note, pose, face);
}

/* ----------------------------------------------------------------- Plätze */
const HALLE: XZ = [-244.8, 9.2], HOF: XZ = [-240.7, 9.4];
/** Unter der Klammer, wenn sie über dem Topf und wenn sie über dem Schlitten steht */
const KOPF: XZ = [MAST[0], MAST[2] + ARM], ABLAGE: XZ = [MAST[0] + ARM, MAST[2]];
const KURBEL: XZ = [MAST[0] + 1.05, MAST[2] + 0.45], PUSTET: XZ = [MAST[0] + 0.95, MAST[2] + 0.85], NAH: XZ = [MAST[0] - 1.45, MAST[2] + 2.9], ZU_NAH: XZ = [MAST[0] - 1.2, MAST[2] + 2.72], ERNA: XZ = [MAST[0] + 0.75, MAST[2] + 3.75];
/** Zwischen Schachtel und Mast hindurch, vom Schlitten zum Topf */
const GASSE: readonly XZ[] = [[-236.3, 1.3], [-237.8, 3.3], [-237.8, 6], [-238.5, 6.4]];
/** Bis der Schlitten unter dem Arm steht, das Holz liegt dann mit dem Kopf nach Süden. */
const HOLT: readonly XZ[] = [[-241.2, 10.1], [-235.6, 9.9], [-234.6, 7.6], [ABLAGE[0], ABLAGE[1] - 1.95 - LEINE.leer]];
/** Die Ehrenrunde: hinter dem Werk vorbei, am Kopf-ab-Häuschen herum, vorn am Weg entlang */
const RUNDE: readonly XZ[] = [[-235.7, -1.4], [-237.2, -3.6], [-240, -4.9], [-244.5, -4.9], [-249.5, -3.9], [-254.6, -2.8], [-257.6, -0.4], [-258.1, 4], [-258, 9.6], [-257, 13.6], [-253.6, 15.4], [-247, 15.4], [STOSS.x + LEINE.voll, 15.1]];
const HEIM: readonly XZ[] = [[-240.9, 15.1], [PARK.x, 13.4], [PARK.x, PARK.z - LEINE.leer]];
export const TEMPO = 2.7;
/** So lange bleibt die Nase rot: bis nach der Pause */
const ROT = 150;

/* ----------------------------------------------------------------- Spreißel */
function* kurbeln(p: Person, a: Acting): Script {
  const w = a.world, f = fertigung(w), t = (): number => w.time - f.beginn;
  let fertig = false;
  Object.assign(f, { tag: w.day, beginn: Infinity, erna: 'fern', bereit: false, fehlt: false });
  wechselt(w, 'taucht');
  try {
    yield* geht(p, a, 'geht zum Tauchtopf. Heute fehlt noch ein Kopf', [HALLE, HOF, [-236.2, 9.5], [-235.7, 6.4], KURBEL], 2.6);
    // Erst muss der Schlitten vorbei sein, sonst verpasst Splint das Eintauchen.
    yield* bis(p, a, 'dreht die Kurbel einmal leer. Zur Probe', 'arbeit', [MAST[0], MAST[2]], () => w.time - f.seit > 10.2);
    f.beginn = w.time;
    for (const [ab, laut] of [[FASST, 'taucherei/klack'], [PLOPP, 'taucherei/plopp'], [HÄNGT, '']] as const) {
      yield* bis(p, a, ab === FASST ? 'kurbelt. Aus der Schachtel wächst eine Leiste, und sie hört nicht auf' : 'kurbelt sie kopfüber in den Topf. Plopp', 'arbeit', [MAST[0], MAST[2]], () => t() >= ab);
      if (laut) w.emit(laut, 1);
    }
    wechselt(w, 'trocknet');
    yield* geht(p, a, 'pustet mit', [PUSTET]);
    const seit = f.seit;
    // Gepustet wird mindestens so lange, und auf Erna wird gewartet, solange sie unterwegs ist.
    yield* bis(p, a, 'pustet den neuen Kopf trocken. Dicke Backen gehören zum Beruf', 'bläst', KOPF, () => w.time - seit > 5.5 && f.erna !== 'kommt' && f.erna !== 'da' && f.bereit);
    yield* geht(p, a, 'kurbelt das Holz auf den Schlitten', [KURBEL]);
    wechselt(w, 'lädt');
    yield* bis(p, a, 'kurbelt das Holz auf den Schlitten. Es ist länger als der Schlitten', 'arbeit', [MAST[0], MAST[2]], () => w.time - f.seit >= LIEGT);
    w.emit('taucherei/rums', 1);
    yield* bis(p, a, 'nickt. Passt fast', 'schau', ABLAGE, () => f.phase !== 'lädt');
    yield* begleiten(p, a);
    yield* geht(p, a, 'geht zurück in die Halle', [[-242.2, 9.9], HALLE]);
    fertig = true;
  } finally {
    if (!fertig) räumt(w);
  }
}
/** Läuft dem roten Ende nach. Kommt es herum, bindet er sich im richtigen Augenblick den Schuh, höchstens einmal je Kurve. */
function* begleiten(p: Person, a: Acting): Script {
  const w = a.world, f = fertigung(w), s = f.schlitten;
  let vor = w.time, unten = 0, wieder = 0;
  while (f.phase === 'fährt') {
    const dt = w.time - vor, [kx, kz] = kopfende(s);
    vor = w.time;
    if (w.time > wieder && Math.abs(s.dreht) > 0.12 && Math.hypot(kx - p.x, kz - p.z) < 1.75) {
      unten = w.time + 0.7;
      wieder = w.time + 5;
    }
    if (w.time < unten) {
      p.pose = 'schuh';
      p.speed = 0;
      p.note = 'bindet sich genau im richtigen Moment den Schuh';
      p.goal = s.ry;
    } else {
      const c = Math.cos(s.ry), n = Math.sin(s.ry), dx = s.x - n * 5.1 - c * 0.7 - p.x, dz = s.z - c * 5.1 + n * 0.7 - p.z, d = Math.hypot(dx, dz), v = d < 0.12 ? 0 : Math.min(4.4, 1 + d * 2.2);
      p.speed = v;
      p.pose = v ? 'geh' : 'steh';
      p.rush = v > 2.2;
      p.note = 'passt auf das hintere Ende auf. Das hintere Ende passt nicht auf ihn auf';
      p.goal = v ? Math.atan2(dx, dz) : s.ry;
      if (v) p.x += (dx / d) * Math.min(d, v * dt), p.z += (dz / d) * Math.min(d, v * dt);
    }
    yield;
  }
  p.rush = false;
  yield* geht(p, a, 'fasst hinten an', [[s.x - 3.2, s.z + 0.75]], 2.2);
  yield* bis(p, a, 'hebt hinten. Vorn hebt es sich angeblich leichter', 'arbeit', [s.x - 3.2, STOSS.z], () => f.phase !== 'hebt');
}

/* ----------------------------------------------------------------- Splint */
function* schleppen(p: Person, a: Acting): Script {
  const w = a.world, f = fertigung(w), s = f.schlitten, mit = (dt: number): void => zieh(s, [p.x, p.z], f.leine, dt);
  let fertig = false;
  try {
    f.zieht = p;
    yield* geht(p, a, 'holt den Schlitten', [HALLE, [-241.4, 9.9], [PARK.x, PARK.z - LEINE.leer]]);
    p.note = 'zieht den Schlitten unter den Kran';
    yield* läuft(p, w, HOLT, 1.9, 'zieh', mit);
    // Die letzten Handbreit rückt er ihn gerade.
    const [x, z, ry] = [s.x, s.z, s.ry + 2 * Math.PI * Math.round((Math.PI - s.ry) / (2 * Math.PI))], ab = w.time;
    for (let k = 0; k < 1; ) {
      k = Math.min(1, (w.time - ab) / 0.6);
      Object.assign(s, { x: x + (ABLAGE[0] - x) * k, z: z + (ABLAGE[1] - 1.95 - z) * k, ry: ry + (Math.PI - ry) * k, schwenk: 0, dreht: 0 });
      yield;
    }
    f.zieht = null;
    f.bereit = true;
    yield* geht(p, a, 'will beim Tauchen ganz vorn stehen', [...GASSE, NAH], 2);
    p.mood = 'staunt';
    yield* bis(p, a, 'schaut zu, wie die Leiste in die Farbe taucht', 'schau', KOPF, () => f.phase !== 'taucht');
    p.mood = 'froh';
    yield* bis(p, a, 'pustet mit, so fest er kann', 'bläst', KOPF, () => f.phase !== 'trocknet' || w.time - f.seit > 2.6);
    if (f.phase === 'trocknet') {
      yield* geht(p, a, 'pustet noch ein bisschen näher', [ZU_NAH]);
      yield* a.stay(p, 0.5, 'pustet noch ein bisschen näher', 'bläst', KOPF);
      p.farbnase = { von: w.time, bis: w.time + ROT };
      w.emit('taucherei/stups', 1);
      p.mood = 'staunt';
      yield* a.stay(p, 1.1, 'war zu nah dran. Jetzt ist die Nase auch rot', 'verdutzt', [KOPF[0], KOPF[1] + 6]);
      p.mood = 'lacht';
      yield* bis(p, a, 'trägt jetzt Rot auf der Nase. Steht einem Lehrling gut', 'lach', [KOPF[0], KOPF[1] + 6], () => f.phase !== 'trocknet');
      p.mood = 'froh';
    }
    yield* geht(p, a, 'nimmt die Leine', [...[...GASSE].reverse(), [ABLAGE[0], ABLAGE[1] - 1.95 - LEINE.voll]], 2.2);
    f.zieht = p;
    yield* bis(p, a, 'hält den Schlitten fest. Von oben kommt Holz', 'schau', ABLAGE, () => f.phase === 'lädt' && w.time - f.seit > LIEGT + 1.2);
    f.leine = LEINE.voll;
    wechselt(w, 'fährt');
    p.note = 'zieht das neue Streichholz einmal ums Werk. In den Kurven bitte ducken';
    yield* läuft(p, w, RUNDE, TEMPO, 'zieh', mit);
    // Es schwingt noch aus.
    for (const ende = w.time + 1; w.time < ende; ) {
      const vor = w.time;
      yield;
      mit(w.time - vor);
    }
    wechselt(w, 'hebt');
    yield* a.stay(p, HEBT, 'hebt das Holz auf den Stoß. Hau ruck', 'arbeit', [s.x + 3, STOSS.z]);
    w.emit('taucherei/rums', 2);
    f.stoß = f.tag;
    wechselt(w, 'ruht');
    f.erna = 'fern';
    // Mit leerem Schlitten ist die Leine kurz.
    yield* läuft(p, w, [[s.x + LEINE.leer, s.z]], 1.6, 'geh');
    f.leine = LEINE.leer;
    p.note = 'bringt den Schlitten heim. Leer fährt er viel braver';
    yield* läuft(p, w, HEIM, 1.9, 'zieh', mit);
    Object.assign(s, daheim());
    f.zieht = null;
    f.bereit = false;
    yield* geht(p, a, 'geht zurück in die Halle', [[-241.4, 9.9], HALLE]);
    fertig = true;
  } finally {
    p.mood = 'ruhig';
    if (!fertig) räumt(w);
  }
}

/* ----------------------------------------------------------------- Erna */
/** Kommt vom Pult herüber, pustet einmal und misst nach. Das Gatter läuft so lange allein. */
export function* nachmessen(p: Person, a: Acting, halle: XZ, pult: XZ, lift: number): Script {
  const w = a.world, f = fertigung(w);
  p.lift = 0;
  try {
    f.erna = 'kommt';
    yield* geht(p, a, 'kommt herüber und will es genau wissen', [halle, HALLE, HOF, [-238.2, 9.3], ERNA], 2);
    f.erna = 'da';
    yield* bis(p, a, 'wartet mit dem Zollstock', 'schau', KOPF, () => f.phase !== 'taucht');
    if (f.phase === 'trocknet') {
      yield* a.stay(p, 2.6, 'pustet einmal. Das muss reichen', 'bläst', KOPF);
      yield* bis(p, a, 'sieht Splint an und sagt nichts', 'schau', NAH, () => f.phase !== 'trocknet' || w.time - f.seit > 5.6);
      p.mood = 'grantig';
      yield* a.stay(p, 2.2, 'misst das neue Holz nach. Zu kurz', 'arbeit', KOPF);
      p.mood = 'ruhig';
    }
  } finally {
    f.erna = 'fertig';
  }
  yield* geht(p, a, 'geht zurück ans Gatter', [[-238.2, 9.3], HOF, HALLE, halle, pult]);
  p.lift = lift;
}
