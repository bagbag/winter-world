import type { ThingId } from '../../../contract.ts';
import { clamp, lerp } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import { perWorld } from '../../../core/per-world.ts';
import { griff, imTakt } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { heightAt } from '../../../world/layout.ts';
import { HÜGEL_GRIFF } from '../land/miene.ts';
import { HÜPFER, KRÜMEL, MITTE, TAGSÜBER, TOR } from './masse.ts';

/*
 * Krümel reißt aus: unter dem Gatter durch, in einer Schleife über die Wiese und oben auf den Zählrahmen. Dort hopst er, auch über Zwirns Kopf, wenn der gerade zählt, bis ihn jemand ruft oder die Zeit um ist.
 * Sein Garn bleibt am Gatter hängen und zieht eine Spur bis zu ihm. Gerechnet wird in `w.time`, damit er auch bei angehaltener Uhr weiterhopst.
 * Nur in der eigenen Welt: Im Film führt ihn die Regie, in den übrigen Folgen bleibt er daheim.
 */
export const AUSREISSER: ThingId = 'ding:ausreißer', HERDE_GRIFF: ThingId = 'ding:schafherde';
/** Von Stunde bis Stunde. Dazwischen geht Zwirn durchs Gatter. */
export const FENSTER = [[8.8, 10.6], [12.95, 14.1], [15.05, 16.1]] as const;
/** Auf dem oberen Holz des Zählrahmens, rechts vom Schemel */
export const AUSGUCK: XZ = [9.6, 16.53];
const HOLZ = 2.1;

type Punkt = readonly [x: number, y: number, z: number];
const am = ([x, z]: XZ, hoch = 0): Punkt => [MITTE[0] + x, heightAt(MITTE[0] + x, MITTE[1] + z) + hoch, MITTE[1] + z];
const HEIM = TAGSÜBER[KRÜMEL]!;
/** Auf der Weide, lokal zu MITTE. Draußen eine Schleife, damit das Garn von Weitem auffällt; der rote Faden bei z 19,5 bleibt davor. */
const DRINNEN: readonly XZ[] = [HEIM.at, [5.5, 10.7], [4.2, 10.9]];
const DRAUSSEN: readonly XZ[] = [[4.1, 13.7], [3.3, 15.2], [1.9, 16.2], [0.9, 17.5], [2.3, 18.5], [4, 18.2], [5.1, 16.9], [5.9, 15.5], [7.3, 14.8], [8.9, 15]];
export const WEG: readonly Punkt[] = [...[...DRINNEN, ...DRAUSSEN].map((p) => am(p)), am(AUSGUCK, HOLZ)];
/** Von diesem Punkt an geht es geduckt unter dem Gatter durch, am letzten ist er oben. */
const GATTER = DRINNEN.length - 1, OBEN = WEG.length - 1;
/** Schritt `i` liegt zwischen den Punkten `i` und `i + 1`. Der Satz hinauf dauert länger. */
const dauer = (i: number): number => (i === GATTER ? 1.7 : i === OBEN - 1 ? 1.35 : HÜPFER);
/** So lange braucht er bis hinauf. */
export const HIN = WEG.slice(1).reduce((s, _, i) => s + dauer(i), 0);
/** Heim geht es schneller. */
const EILIG = 1.25;
/** Oben: drei Hopser, dann schaut er sich um. */
const HOPSER = 3, RUNDE = HOPSER * HÜPFER + 1.5;

/** Welcher Schritt `t` Sekunden nach dem Start bei Punkt `ab` läuft, und seit wann. null: Er ist am Ende. */
function läuft(t: number, ab: number, vor: 1 | -1): { readonly i: number; readonly t: number } | null {
  for (let i = vor > 0 ? ab : ab - 1; i >= 0 && i < OBEN; i += vor) {
    if (t < dauer(i)) return { i, t };
    t -= dauer(i);
  }
  return null;
}
const richtung = (a: Punkt, b: Punkt): number => Math.atan2(b[0] - a[0], b[2] - a[2]);
const dreht = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * clamp(k);
/** Nach jedem Hopser oben schaut er woandershin, immer etwa nach Süden, wo der Zuschauer meistens steht. */
const obenRy = (n: number): number => (n % 2 ? 0.55 : -0.45);
/** Der wievielte Hopser oben, wie weit, und ob er gerade nur schaut */
const oben = (t: number): { readonly nr: number; readonly u: number; readonly schaut: number } => {
  const runde = Math.floor(t / RUNDE), k = t - runde * RUNDE, n = Math.floor(k / HÜPFER);
  return n < HOPSER ? { nr: runde * HOPSER + n, u: k / HÜPFER - n, schaut: 0 } : { nr: (runde + 1) * HOPSER, u: 0, schaut: k - HOPSER * HÜPFER };
};

/** `um`: ab wann er heimläuft, `ab`: von welchem Punkt, `ry`: wohin er dort schaut */
type Umkehr = { readonly um: number; readonly ab: number; readonly ry: number; readonly gerufen: number | null };
type Stand = { /** Weltzeit, seit der er fort ist */ raus: number | null; kehrt: Umkehr | null; /** Seit wann er wieder daheim ist */ heim: number; /** Das Zeitfenster, in dem er zuletzt fort war */ war: string };
const stand = perWorld('wollweiden/schafweide/ausreißer', (): Stand => ({ raus: null, kehrt: null, heim: -Infinity, war: '' }));
/** Mitten im Sprung kehrt keiner um: erst landen. */
function kehrtUm(raus: number, jetzt: number, gerufen: number | null): Umkehr {
  const q = läuft(jetzt - raus, 0, 1);
  if (q) return { um: jetzt + dauer(q.i) - q.t, ab: q.i + 1, ry: q.i + 1 === OBEN ? obenRy(0) : richtung(WEG[q.i]!, WEG[q.i + 1]!), gerufen };
  const o = oben(jetzt - raus - HIN), landet = o.u > 0;
  return { um: landet ? jetzt + (1 - o.u) * HÜPFER : jetzt, ab: OBEN, ry: obenRy(o.nr + (landet ? 1 : 0)), gerufen };
}
/** Tippt jemand auf den leeren Ausguck, hüpft Krümel daheim auf der Weide: Sekunden im laufenden Hüpfer, sonst null. Jeder Hüpfer geht zu Ende. */
export function hüpftDaheim(w: World): number | null {
  const { raus, heim } = stand(w), t = imTakt(w, AUSREISSER);
  // Kommt er gerade erst heim, wartet er, bis ein ganzer Hüpfer beginnt.
  return t === null || raus !== null || w.time - t < heim ? null : t;
}
/** Zieht nach, was seit dem letzten Hinsehen geschah. */
function lies(w: World): Stand {
  const s = stand(w), t = w.time;
  if (!w.events.auto) return s;
  const i = FENSTER.findIndex(([a, b]) => w.hour >= a && w.hour < b), fenster = i < 0 || w.weather.kind === 'sturm' ? '' : `${w.day}/${i}`;
  if (s.raus !== null && !s.kehrt) {
    // Ein Tipp auf den leeren Ausguck ruft niemanden, auch wenn Krümel genau in dem Augenblick losläuft.
    const { raus } = s, tipp = griff(w, AUSREISSER).tipps.find((q) => q.zeit > raus);
    if (tipp || !fenster) s.kehrt = kehrtUm(raus, tipp?.zeit ?? t, tipp?.zeit ?? null);
  }
  if (s.kehrt && t >= s.kehrt.um && !läuft((t - s.kehrt.um) * EILIG, s.kehrt.ab, -1)) Object.assign(s, { raus: null, kehrt: null, heim: t });
  // Während die Uhr über Stunden vorspult, bleibt er daheim, und auch, solange die Herde noch auf einen Tipp hüpft.
  if (s.raus === null && fenster && fenster !== s.war && w.dayRate < 7 && hüpftDaheim(w) === null && griff(w, HERDE_GRIFF).seit === Infinity && griff(w, HÜGEL_GRIFF).seit === Infinity) Object.assign(s, { raus: t, war: fenster });
  return s;
}

/** Wie `Regie.lage`: `seit` und `u` gelten für den Hüpfer oder Weg, der gerade läuft. */
export type Ausflug = {
  readonly x: number; readonly y: number; readonly z: number; readonly ry: number; readonly da: boolean; readonly seit: number; readonly u: number; readonly haltung: 'hüpfen' | 'schleicht' | 'schauen';
  /** So viele Stücke von `SPUR` liegen ganz, das nächste reicht bis zu ihm. */ readonly gelegt: number;
  /** Zählt, wie oft er oben gelandet ist. */ readonly landung: number;
};
/** Der Weg liegt in der Zeit, in der er in der Luft ist. */
const flug = (u: number): number => clamp((u - 0.2) / 0.62);
const bogen = (k: number, hoch: number): number => 4 * hoch * k * (1 - k);

/** Wo Krümel gerade ausreißt. null: Er ist daheim. */
export function ausflug(w: World): Ausflug | null {
  const { raus, kehrt } = lies(w), t = w.time;
  if (raus === null) return null;
  const heim = kehrt && t >= kehrt.um ? kehrt : null, q = heim ? läuft((t - heim.um) * EILIG, heim.ab, -1) : läuft(t - raus, 0, 1);
  if (!q) {
    const { nr, u, schaut } = oben(t - raus - HIN), f = flug(u), [x, y, z] = WEG[OBEN]!;
    return { x, y: y + bogen(f, 0.6), z, ry: dreht(obenRy(nr), obenRy(nr + 1), f), da: true, seit: t - (schaut || u * HÜPFER), u: 1, haltung: schaut ? 'schauen' : 'hüpfen', gelegt: OBEN - GATTER, landung: nr + (u > 0.82 ? 1 : 0) };
  }
  const { i } = q, [von, nach] = heim ? [WEG[i + 1]!, WEG[i]!] : [WEG[i]!, WEG[i + 1]!], geduckt = i === GATTER, u = q.t / dauer(i), k = geduckt ? u : flug(u), hin = richtung(von, nach);
  // Am Boden dreht er sich in die neue Richtung, am Ende dorthin, wo er dann steht.
  const vorher = heim ? (i + 1 === heim.ab ? heim.ry : richtung(WEG[i + 2]!, WEG[i + 1]!)) : i ? richtung(WEG[i - 1]!, WEG[i]!) : HEIM.ry, zuletzt = heim ? (i ? hin : HEIM.ry) : i + 1 === OBEN ? obenRy(0) : hin;
  const x = lerp(von[0], nach[0], k), z = lerp(von[2], nach[2], k), hinauf = i + 1 === OBEN;
  return {
    // Am Boden liegt die Schwelle des Gatters, darüber steigt er.
    x, z, y: (hinauf ? lerp(von[1], nach[1], k) : heightAt(x, z)) + (geduckt ? 0.14 * Math.max(0, 1 - ((z - MITTE[1] - TOR.z) / 0.55) ** 2) : bogen(k, hinauf ? 0.9 : 0.15)),
    ry: u < 0.55 ? dreht(vorher, hin, u / (i + 1 === heim?.ab ? 0.5 : 0.22)) : dreht(hin, zuletzt, (u - 0.8) / 0.2),
    da: false, seit: t - u * (geduckt ? dauer(i) : HÜPFER), u, haltung: geduckt ? 'schleicht' : 'hüpfen', gelegt: i - GATTER, landung: 0,
  };
}
/** War er zu dieser Weltzeit fort? Gilt für die letzten Sekunden. */
export const warFort = (w: World, zeit: number): boolean => { const { raus, heim } = lies(w); return raus === null ? zeit < heim : zeit >= raus; };
/** Sekunden, seit er wieder daheim ist */
export const daheimSeit = (w: World): number => w.time - lies(w).heim;
/** Hat ihn eben dieser Tipp gerufen, läuft er schon heim, oder war er gar nicht fort? */
export function ruft(w: World): 'gerufen' | 'läuft' | 'daheim' {
  const { raus, kehrt } = lies(w);
  return raus === null ? 'daheim' : kehrt?.gerufen === w.time ? 'gerufen' : 'läuft';
}
/** Über diese Punkte läuft sein Garn, vom Gatter bis auf den Rahmen. */
export const SPUR: readonly Punkt[] = [am([TOR.x + 0.15, TOR.z], 0.08), ...WEG.slice(GATTER + 1)];
