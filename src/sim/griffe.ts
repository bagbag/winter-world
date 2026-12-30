import { smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { Spot, ThingId } from '../contract.ts';
import type { Griff } from '../regions/contract.ts';
import type { Person } from './people.ts';
import type { World } from './world.ts';

/** Wie weit ein Griff gerade ausschlägt */
export type Lage = {
  /** Sekunden seit dem Tipp, der ihn aus der Ruhe holte. In Ruhe unendlich. */ readonly seit: number;
  /** Ausschlag 0…1. Steigt weich, klingt weich ab und springt auch bei schnellem Tippen nie. */ readonly schwung: number;
  /** Tipps seit der Ruhe */ readonly mal: number;
  /** Die letzten Tipps seit der Ruhe, der jüngste zuletzt */ readonly tipps: readonly Tipp[];
};
/** `zeit` in `w.time`, `nr` zählt ab 1, `wo` ist die getroffene Stelle */
export type Tipp = { readonly zeit: number; readonly nr: number; readonly wo: Spot };
type Stand = { beginn: number; stoß: number; von: number; mal: number; tipps: readonly Tipp[]; sekunden: number; takt: Takt | null; /** Bis jetzt nur vorgeführt, noch kein Kind hat getippt */ vor: boolean };
/** Eine Bewegung, die sich wiederholt: ab wann, bis wann und wie lange ein Durchgang dauert */
type Takt = { readonly ab: number; readonly bis: number; readonly dauer: number };
/** So viele Tipps merkt sich ein Griff, dazu alle, deren Wirkung noch läuft. */
const GEDÄCHTNIS = 24;

/** Sekunden bis zum vollen Ausschlag */
const ANLAUF = 0.7;
/** Der Schall braucht je Einheit so lange, und niemand schaut zugleich. */
const JE_EINHEIT = 0.035, HINSEHEN = 3.4;
const RUHE: Lage = { seit: Infinity, schwung: 0, mal: 0, tipps: [] };
/** Nichts davon wird gespeichert: Nach dem Laden ruht alles. Gerechnet wird in `w.time`, damit Uhrstellen und Zeitraffer nichts verschieben. */
const buch = perWorld('griffe', () => new Map<ThingId, Stand>());

const ausschlag = (s: Stand, t: number): number => {
  const d = t - s.stoß;
  return (s.von + (1 - s.von) * smooth(0, ANLAUF, d)) * (1 - smooth(s.sekunden * 0.35, s.sekunden, d));
};
/** Was die Ansicht, der Ton und die Simulation von einem Griff wissen. Das Bild leitet daraus seine Stellung ab. */
export function griff(w: World, id: ThingId): Lage {
  const s = buch(w).get(id);
  return !s || w.time - s.stoß >= s.sekunden ? RUHE : { seit: w.time - s.beginn, schwung: ausschlag(s, w.time), mal: s.mal, tipps: s.tipps };
}

/** Stärkste Wirkung aller Tipps: Eine Bewegung läuft zu Ende, auch wenn schon der nächste Tipp kommt. `kurve` bekommt die Sekunden seit dem Tipp. */
export const wirkt = (tipps: readonly Tipp[], jetzt: number, kurve: (t: number) => number): number => tipps.reduce((m, p) => Math.max(m, kurve(jetzt - p.zeit)), 0);
/** Eine Bewegung, die sich wiederholt, solange getippt wird (`Griff.takt`): Sekunden im laufenden Durchgang, null in Ruhe. Jeder Durchgang geht zu Ende, auch bei schnellstem Tippen. */
export function imTakt(w: World, id: ThingId): number | null {
  const k = buch(w).get(id)?.takt;
  return k && w.time < k.bis ? (w.time - k.ab) % k.dauer : null;
}
/** Wer mitten in einem Durchgang tippt, bekommt danach noch einmal `mal` ganze. In Ruhe geht es sofort los. */
function weiter(k: Takt | null, jetzt: number, { dauer, mal = 1 }: NonNullable<Griff['takt']>): Takt {
  const ab = k && jetzt < k.bis ? k.ab : jetzt;
  return { ab, bis: ab + (Math.ceil((jetzt - ab) / dauer) + mal) * dauer, dauer };
}
/** Ganze Umdrehungen zusätzlich, je Tipp über `dauer` verteilt. Sind sie herum, steht alles wie zuvor. Schnelles Tippen zählt höchstens alle 0,6 s, sonst flimmert es. */
export const runden = (tipps: readonly Tipp[], jetzt: number, dauer: number, form: (u: number) => number): number =>
  tipps.reduce((s, p, i) => (i && Math.floor(p.zeit / 0.6) === Math.floor(tipps[i - 1]!.zeit / 0.6) ? s : s + form(Math.min(1, (jetzt - p.zeit) / dauer))), 0);

/** Hat ihn seit der Ruhe nur der Rundgang bewegt (`führVor`)? */
export const vorgeführt = (w: World, id: ThingId): boolean => griff(w, id).mal > 0 && buch(w).get(id)!.vor;
/** Stößt einen Griff an. Wer schnell tippt, hält ihn in Bewegung; `tut` wirkt nur einmal, bis er wieder ruht. Mit `vor` führt ihn der Rundgang nur vor: ohne `tut`, und der erste Tipp eines Kindes zählt danach als erster. */
export function fassAn(w: World, id: ThingId, at: Spot, g: Griff, vor = false): string {
  const alt = buch(w).get(id), läuft = alt !== undefined && w.time - alt.stoß < alt.sekunden;
  const folgt = läuft && (vor || !alt.vor), mal = folgt ? alt.mal + 1 : 1, tipps = [...(läuft ? alt.tipps.filter((p, i, alle) => i > alle.length - GEDÄCHTNIS || w.time - p.zeit < g.sekunden) : []), { zeit: w.time, nr: mal, wo: at }], takt = g.takt ? weiter(alt?.takt ?? null, w.time, g.takt) : null;
  buch(w).set(id, läuft
    ? { ...alt, stoß: w.time, von: ausschlag(alt, w.time), mal, tipps, takt, vor }
    : { beginn: w.time, stoß: w.time, von: 0, mal, tipps, sekunden: g.sekunden, takt, vor });
  const wer = g.weit ? schauHin(w, at, g.weit) : [];
  if (!folgt && !vor) g.tut?.(w);
  g.stets?.(w, mal);
  w.emit(id, mal);
  return g.sagt(w, { mal, wer });
}

/** Wer hier steht, dreht sich um, die Nächsten zuerst. Wer geht, sitzt oder arbeitet, lässt sich nicht stören. */
export function schauHin(w: World, at: Spot, weit: number): readonly Person[] {
  const wer: Person[] = [];
  for (const p of w.people.list) {
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    if (d > weit || !p.visible || p.kind === 'fuchs' || (p.pose !== 'steh' && p.pose !== 'schau')) continue;
    const von = w.time + 0.25 + d * JE_EINHEIT;
    p.blick = p.blick ? { ...p.blick, bis: von + HINSEHEN } : { x: at.x, z: at.z, von, bis: von + HINSEHEN };
    wer.push(p);
  }
  return wer.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
}
/** Wohin sich jemand gerade dreht. Sein Ablauf läuft weiter, nur der Kopf ist kurz woanders. */
export function richtung(w: World, p: Person): number {
  const b = p.blick;
  if (!b) return p.goal;
  if (w.time >= b.bis || !p.visible) {
    p.blick = null;
    return p.goal;
  }
  return w.time < b.von || (p.pose !== 'steh' && p.pose !== 'schau') ? p.goal : Math.atan2(b.x - p.x, b.z - p.z);
}

