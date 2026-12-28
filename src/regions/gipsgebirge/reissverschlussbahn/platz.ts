import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Source } from '../../../view/cabin/types.ts';
import { stand } from './fahrplan.ts';
import { ABTEIL, AUSWEICHE, PUNKTE, STEIG } from './masse.ts';
import { gleis } from './gleis.ts';
import { haelt, imWagen, schieber, type Platz } from './mitfahren.ts';

const bahn = gleis(PUNKTE, AUSWEICHE);
/** Man steht immer an dem Ende, das vorausfährt: hinauf neben Haken über dem Schieber, der die Zähne auseinanderdrückt, hinunter hinten über der Rückwand, vor sich das Tal. */
const VORN: Platz = { abteil: 0, at: [0.34, STEIG + 1.27, 0.5], ry: 0 }, HINTEN: Platz = { abteil: 2, at: [-0.22, STEIG + 1.42, -0.72], ry: Math.PI };
/** Auf diesen Punkt der Strecke vor sich schaut man, gemessen vom Schieber. */
const VORAUS = 7, ZURUECK = -20;
const LOOK = { side: 2.4, up: 0.6, down: 0.6 } as const;
/** Oben öffnet sich der Blick: Auf diesem Stück der Fahrt wandert er von den Zähnen hinaus zur Stadt. Dabei tritt man hinter Haken an die offene Seite, sonst stünde er davor. */
const WEITE = [0.68, 0.88] as const, STADT = { x: -20, z: -60 } as const, OFFEN = [0.1, -0.36] as const;
/** Ausgestiegen steht man am Fuß der Bahnsteigtreppe und sieht zur Station zurück. */
const TREPPE = {
  tal: { x: 45.6, y: 8.9, z: -156.4, yaw: 1.05, pitch: 0.1, dist: 7 },
  berg: { x: 7.4, y: 39.7, z: -190.2, yaw: 0.95, pitch: 0.1, dist: 7 },
} as const;
/** Ab diesem Anteil vor dem Ende der Fahrt kommt die Ansage. */
const NAH = 0.14;
/** So viele Sekunden schaut man nach der Ankunft noch, dann geht man ans andere Ende; so schnell schließt sich dafür der Schleier. */
const BLEIBT = 6, BLENDE = 0.45;
const dreh = (from: number, to: number, k: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

/** Mitfahren in Hakens Wagen. Er fährt nach seinem Tagesplan; wer bleibt, fährt wieder mit zurück. */
export const zipfahrt = (calm: () => boolean): Source => {
  let vorn: boolean | null = null, seit = 0;
  return (w, out) => {
    const f = stand(w.hour), ort = haelt(w.hour), { at } = schieber(w.hour), soll = ort ? ort === 'tal' : f.seite === -1;
    // Der Schleier ist beim Einsteigen und nach einem Zeitsprung schon zu.
    if (vorn === null || !ort) vorn = soll;
    if (vorn === soll) seit = w.time;
    let wartet = w.time - seit;
    if (wartet > BLEIBT + BLENDE || wartet < 0) vorn = soll, wartet = 0;
    const weit = vorn && !calm() ? smooth(WEITE[0], WEITE[1], f.weg) : 0, [u, hoch, v] = VORN.at;
    const p = imWagen(w.hour, vorn ? { ...VORN, at: [lerp(u, OFFEN[0], weit), hoch, lerp(v, OFFEN[1], weit)] } : HINTEN), o = bahn.ort(at + ABTEIL[vorn ? 0 : 2], f.seite), ziel = bahn.ort(clamp(at + (vorn ? VORAUS : ZURUECK), 0, bahn.len), f.seite);
    const bahnhin = Math.atan2(ziel.x - p.x, ziel.z - p.z);
    Object.assign(out, {
      x: p.x, y: p.y, z: p.z, heading: dreh(bahnhin, Math.atan2(STADT.x - p.x, STADT.z - p.z), weit),
      pitch: lerp(vorn ? o.steigung * 0.75 - 0.2 : -o.steigung * 0.6 - 0.14, -0.14, weit), seated: true, way: at, look: LOOK, veil: smooth(BLEIBT, BLEIBT + BLENDE, wartet),
    });
    out.stop = { name: (ort ? ort === 'tal' : f.seite === 1) ? 'Talstation' : 'Bergstation', here: ort !== null, near: ort === null && (f.seite === 1 ? f.weg : 1 - f.weg) < NAH };
    if (ort) out.after = TREPPE[ort];
    else delete out.after;
    return out;
  };
};
