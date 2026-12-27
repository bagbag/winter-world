import { approach } from '../core/math.ts';
import type { Path } from '../core/path.ts';

/** Was ein Übergang von seiner Bahn wissen muss. `Line` erfüllt das, jede andere Bahn kann es ebenso. */
export interface Track {
  /** Sekunden, bis der nächste Zug vor dem Bereich `s` ± `half` spätestens bremsen müsste. 0: gleich oder schon darauf. Infinity: Es kommt keiner, oder er hält vorher. */
  margin(s: number, half: number): number;
}
/** Ein Übergang: Stelle `s` auf einer Bahn. `peds` zählen die Fußgänger selbst hoch und herunter. */
export type Gate = { readonly track: Track; readonly s: number; closed: boolean; bar: number; warn: number; peds: number; busy: boolean };
/**
 * Übergang `gate` liegt `d` vor der Fahrzeugfront; negativ, wenn die Front schon vorbei ist.
 * Ein überquerter Übergang muss in der Liste bleiben, bis das Heck auch den letzten seiner Gruppe verlassen hat (GROUP).
 * Nur daran ist zu erkennen, dass ein Auto zwischen zwei Schranken steckt und hinausfahren muss.
 */
export type OnRoute = { readonly gate: Gate; readonly d: number };

/** Hier hält die Zugspitze, wenn nicht gesichert ist. */
const TRAIN_HALF = 3.3;
/** Hier hält ein Auto, und so weit muss sein Heck hinaus sein. */
const CAR_STOP = 3.2;
const CAR_CLEAR = 2.2;
/** Übergänge, die näher beieinander liegen, nimmt ein Auto nur gemeinsam. Im Westen sind es 14 Einheiten. */
const GROUP = 20;
const WARN = 1.6;
const LOWER = 1.6;
const RAISE = 1.8;
/** Die Schranke schließt so früh, dass ein Auto noch hinauskommt und der Zug nicht bremsen muss. */
const LEAD = 5;

/** Schnittpunkte zweier Wege mit den Bogenlängen auf beiden, in der Reihenfolge von `a`. Brücken und Tunnel sortiert der Aufrufer aus. */
export function meets(a: Path, b: Path): { sa: number; sb: number; x: number; z: number }[] {
  const out: { sa: number; sb: number; x: number; z: number }[] = [];
  for (let i = 0; i < a.n - 1; i++) {
    const ax = a.xs[i]!, az = a.zs[i]!, ux = a.xs[i + 1]! - ax, uz = a.zs[i + 1]! - az;
    for (let k = 0; k < b.n - 1; k++) {
      const qx = b.xs[k]! - ax, qz = b.zs[k]! - az, vx = b.xs[k + 1]! - b.xs[k]!, vz = b.zs[k + 1]! - b.zs[k]!;
      const det = ux * vz - uz * vx;
      if (det === 0) continue;
      const t = (qx * vz - qz * vx) / det, r = (qx * uz - qz * ux) / det;
      if (t >= 0 && t < 1 && r >= 0 && r < 1) out.push({ sa: (i + t) * a.step, sb: (k + r) * b.step, x: ax + ux * t, z: az + uz * t });
    }
  }
  return out;
}

export class Crossings {
  readonly gates: readonly Gate[];
  constructor(pairs: readonly { readonly track: Track; readonly s: number }[]) {
    this.gates = pairs.map(({ track, s }) => ({ track, s, closed: false, bar: 0, warn: 0, peds: 0, busy: false }));
  }

  /** Vor den Zügen und Autos desselben Schritts aufrufen. `cars`: je Auto seine Länge und seine Übergänge, auch die eben überquerten (siehe OnRoute). */
  step(dt: number, cars: Iterable<{ readonly len: number; readonly route: readonly OnRoute[] }>): void {
    for (const g of this.gates) g.busy = g.peds > 0;
    for (const c of cars)
      for (const group of groups(c.route))
        // Wer in der Gruppe steckt, braucht auch die Übergänge, die noch vor ihm liegen.
        if (inside(group)) for (const { gate, d } of group) if (d + CAR_CLEAR + c.len > 0) gate.busy = true;
    for (const g of this.gates) {
      g.closed = g.track.margin(g.s, TRAIN_HALF) < LEAD;
      g.warn = g.closed ? g.warn + dt : 0;
      // Die Schranke senkt sich erst, wenn niemand mehr darunter steht.
      if (!g.closed) g.bar = approach(g.bar, 0, dt / RAISE);
      else if (g.warn > WARN && !g.busy) g.bar = approach(g.bar, 1, dt / LOWER);
    }
  }

  /** Wie weit eine Zugspitze auf `track` darf. `ahead` liefert ihren Weg bis zu einer Stelle, negativ für Stellen unter dem Zug. */
  trainLimit(track: Track, ahead: (s: number) => number): number {
    let room = Infinity;
    for (const g of this.gates) {
      if (g.track !== track || (g.closed && g.bar > 0.95 && !g.busy)) continue;
      const d = ahead(g.s) - TRAIN_HALF;
      if (d > -0.2) room = Math.min(room, Math.max(0, d));
    }
    return room;
  }
}

/**
 * Wie weit eine Autofront darf. `route` nennt die Übergänge entlang des Wegs von hinten nach vorn, auch die eben überquerten (siehe OnRoute).
 * `free` ist ihr freier Weg bis zur Stelle, an der sie sicher zum Stehen kommen darf: Heck des Vordermanns samt Abstand, Kreuzung, Fahrtziel.
 */
export function carLimit(route: readonly OnRoute[], len: number, free: number): number {
  for (const group of groups(route)) {
    // Wer schon darin ist, fährt hinaus, egal was die Schranken tun.
    if (inside(group)) continue;
    if (free < group.at(-1)!.d + CAR_CLEAR + len || group.some(({ gate }) => gate.closed || gate.bar > 0.15)) return Math.max(0, group[0]!.d - CAR_STOP);
  }
  return Infinity;
}
const inside = (group: readonly OnRoute[]): boolean => group[0]!.d < CAR_STOP - 0.3;
function groups(route: readonly OnRoute[]): OnRoute[][] {
  const out: OnRoute[][] = [];
  for (const r of route) {
    const g = out.at(-1);
    if (g && r.d - g.at(-1)!.d <= GROUP) g.push(r);
    else out.push([r]);
  }
  return out;
}
