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
type Stand = { beginn: number; stoß: number; von: number; mal: number; tipps: readonly Tipp[]; sekunden: number };
/** So viele Tipps merkt sich ein Griff. Mehr spielt auch das Bild nicht nebeneinander. */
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

/** Stößt einen Griff an. Wer schnell tippt, hält ihn in Bewegung; `tut` wirkt nur einmal, bis er wieder ruht. */
export function fassAn(w: World, id: ThingId, at: Spot, g: Griff): string {
  const alt = buch(w).get(id), läuft = alt !== undefined && w.time - alt.stoß < alt.sekunden;
  const mal = läuft ? alt.mal + 1 : 1, tipps = [...(läuft ? alt.tipps.slice(1 - GEDÄCHTNIS) : []), { zeit: w.time, nr: mal, wo: at }];
  buch(w).set(id, läuft
    ? { ...alt, stoß: w.time, von: ausschlag(alt, w.time), mal, tipps }
    : { beginn: w.time, stoß: w.time, von: 0, mal, tipps, sekunden: g.sekunden });
  const wer = g.weit ? schauHin(w, at, g.weit) : [];
  if (!läuft) g.tut?.(w);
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

