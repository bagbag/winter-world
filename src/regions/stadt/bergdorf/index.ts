import { smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Model, V3 } from '../../model.ts';
import { alm, almDach, almRaum, feuerzeit } from './alm.ts';
import { HANG, hang, heuschober, holzmiete } from './hang.ts';
import { kapelle, kapelleOffen, kapelleRaum, laeuten } from './kapelle.ts';
import type { Ground, Raum } from './kit.ts';
import { DUCKT, kitz, nacht, ruft, springt, type Kitz, type Orte } from './kitz.ts';
import { SCHIRM, backofen, brunnen, hornschlitten, packstation, schlittenplatz, sonnenterrasse } from './platz.ts';
import { FELL, hüpft, type Ziege } from './ziegen.ts';

export { Herde, hüpft, ziege, ziegenPose, FELL, type Haltung, type Ziege } from './ziegen.ts';
export { SITZE } from './platz.ts';
export { WEGE } from './hang.ts';
export { laeuten } from './kapelle.ts';

/** Was die Bauwerke von der Welt wissen müssen. */
export type Lage = { readonly hour: number; readonly time: number; /** Sekunden seit dem letzten Anläuten */ readonly glocke: number; /** Ausschlag der Glocke von fremder Hand in rad */ readonly zug?: number; /** Was das Kitz gerade anstellt */ readonly kitz?: Kitz; /** Wie laut die Ziegen meckern, der Reihe in `ziegen` nach */ readonly rufe?: readonly number[]; readonly ruhig?: boolean; /** Wie hoch die Ziege auf dem Dach gerade springt, 0…1 */ readonly dach?: number };
export type Place = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
/** Ein Bauwerk an seinem Ort. `pose` ist bereits mit dem Tageslauf verbunden. */
export type Placed = Place & { readonly model: Omit<Model<never>, 'pose'>; readonly pose: (l: Lage) => ReturnType<Model['pose']>; readonly raum?: Raum };

const put = <S>(model: Model<S>, x: number, z: number, ry: number, state: (l: Lage) => S, y = heightAt(x, z)): Placed => ({ model, x, y, z, ry, pose: (l) => model.pose(state(l)) });
const between = (h: number, a: number, b: number): number => (h > a && h < b ? 1 : 0);
/** Weich zwischen 0 und 1 pendeln, mit Pausen an beiden Enden */
const swing = (t: number, period: number): number => Math.min(1, Math.max(0, 0.5 + 0.9 * Math.sin((t / period) * Math.PI * 2)));
const slope = (x: number, y: number, z: number, ry: number): Ground => (lx, lz) => heightAt(x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)) - y;
const stadel = (x: number, y: number, z: number, ry: number): Placed => put(heuschober(slope(x, y, z, ry)), x, z, ry, () => ({ tor: 1 }), y);

export const ALM = { x: 71.8, z: -20.88 } as const;
const TERRASSE = { x: 67.75, z: -20.53 } as const;
/** Neigung des Almdachs und die Stelle, an der die eine Ziege steht */
const DACHZ = 0.62, NEIGT = Math.atan2(0.95, 1.725);
/** Die Hufe sinken um `tief` in den Schnee. */
const aufDach = (x: number, tief = 0.06): V3 => [ALM.x + x, heightAt(ALM.x, ALM.z) + almDach(DACHZ) - tief, ALM.z + DACHZ];
/** Der Weg des Kitzes: auf dem Platz vor der Alm, wo es jeder sieht, an der Terrasse, auf dem Schirm, vorn auf dem Dach, neben der anderen */
export const KITZORTE: Orte = {
  boden: [68.6, heightAt(68.6, -17.95), -17.95], kante: [68.05, heightAt(68.05, -18.85), -18.85],
  schirm: [TERRASSE.x + SCHIRM.x, heightAt(TERRASSE.x, TERRASSE.z) + SCHIRM.y, TERRASSE.z + SCHIRM.z], first: aufDach(-1.75), dach: aufDach(0.62),
};
/** Der Schirm federt nach, wenn das Kitz darauf landet. */
const drückt = (k: Kitz): number => (k.ort === 'schirm' && k.steht >= 0 && k.steht < 90 ? 0.1 + 0.28 * Math.exp(-k.steht * 2.2) * Math.sin(Math.min(k.steht * 13, 60)) : 0);
/** Lagen in Tischkoordinaten. Alles liegt im Grundstück 53 bis 75,5 / −37 bis −19. */
export const BERGDORF: readonly Placed[] = [
  { ...put(kapelle, 66.8, -25.2, 0, (l) => ({ glocke: laeuten(l.glocke) + (l.zug ?? 0), tuer: kapelleOffen(l.hour) })), raum: kapelleRaum },
  { ...put(alm, ALM.x, ALM.z, 0, (l) => ({ ruehren: l.time * 1.9, kessel: between(l.hour, 6, 11) || between(l.hour, 16, 20) ? 0 : 1, feuer: feuerzeit(l.hour) * (0.85 + 0.15 * Math.sin(l.time * 9)), gatter: between(l.hour, 8, 17), laibe: 7 + (Math.floor(l.time / 660) % 5) })), raum: almRaum },
  put(brunnen, 63.5, -23.7, 0, (l) => ({ bart: 1, t: l.time })),
  put(backofen, 62.35, -29.05, 0, (l) => ({ glut: between(l.hour, 5, 19), tuer: between(l.hour, 6, 18), schieber: swing(l.time, 9), brote: Math.floor(Math.min(6, Math.max(0, (l.hour - 6) * 1.2))) })),
  put(packstation, 60.4, -24.2, -Math.PI / 2, (l) => ({ fach: [0, 1, 2, 3, 4, 5].map((i) => l.hour > 9 + i * 0.7 && l.hour < 15 + ((i * 5) % 6)), fahne: between(l.hour, 9, 20) })),
  put(hornschlitten, 62.9, -21.9, Math.PI / 2, (l) => ({ last: l.hour > 9 && l.hour < 17 ? 4 : 0 })),
  put(schlittenplatz, 57.0, -19.55, 0, () => ({ frei: 3 })),
  put(sonnenterrasse, TERRASSE.x, TERRASSE.z, 0, (l) => { const n = l.kitz ? 1 - smooth(1.1, 2.2, Math.hypot(...KITZORTE.schirm.map((v, i) => v - l.kitz!.at[i]!))) : 0; return { schirm: Math.max(between(l.hour, 9, 16.5), n), druck: l.kitz ? drückt(l.kitz) : 0 }; }),
  put(holzmiete, 66.35, -29.8, 0, () => undefined),
  stadel(62.15, 14.75, -36.1, 0.05),
  stadel(73.85, 14.0, -29.5, 0.25),
  { ...put(hang, HANG.x, HANG.z, 0, () => undefined, HANG.y) },
];

/** Vier Ziegen und ein Kitz über den Tag. */
export function ziegen(l: Lage): Ziege[] {
  // Wer steht, hüpft beim Meckern. Die auf dem Dach sieht man am besten, sie springt zweimal hoch.
  return herde(l).map((q, i) => { const ruft = l.rufe?.[i] ?? 0; return { ...q, ruft, y: q.y + (q.haltung === 'liegt' || i === 4 ? 0 : l.ruhig ? 0.05 * ruft : i === 2 && !nacht(l.hour) ? 0.55 * (l.dach ?? 0) : 0.26 * ruft) }; });
}
/** Das Kitz hat die Farbe der Ziege auf dem Dach. Zu ihr will es hinauf. */
const GROSS = 0.68, VOR = 4;
/** Kitz und Meckern aus den Tipps. Die Plätze in der Reihe: Das Kitz fängt an, das Dach antwortet, dann der Stall. */
export function antwort(tipps: readonly Tipp[], { hour, time }: { hour: number; time: number }, ruhig: boolean): Pick<Lage, 'kitz' | 'rufe' | 'ruhig' | 'dach'> {
  const erster = tipps[0];
  if (!erster) return {};
  const { boden } = KITZORTE, rufe = [2, 3, 1, 4, 0].map((platz) => ruft(tipps, time, platz, nacht(hour)));
  return { rufe, ruhig, dach: springt(tipps, time, 1), ...(!nacht(hour) && { kitz: kitz(tipps, time, KITZORTE, [boden[0], boden[1] + hüpft(erster.zeit + DUCKT + VOR) * GROSS, boden[2]], ruhig) }) };
}
/** Das Kitz unterwegs. Zu Hause wartet es, bis es wieder in seinen Takt findet. */
function tollt(k: Kitz, time: number, sonst: Ziege): Ziege {
  const takt = ((time - k.steht + VOR) * 1.1) % 1, warten = (((0.7 - takt + 1) % 1) / 1.1);
  if (k.ort === 'boden' && (k.steht > warten || k.steht === Infinity)) return sonst;
  const [x, y, z] = k.at, dach = k.ort === 'dach' || k.ort === 'first', da = k.flug < 0;
  const ry = da ? (k.ort === 'dach' ? 0.7 : k.ort === 'schirm' ? 1 : k.ry ?? sonst.ry) : k.ry ?? sonst.ry;
  return { ...sonst, x, y: y - drückt(k), z, ry, haltung: da ? 'schaut' : 'fliegt', t: da ? time : k.flug, neigung: dach && da ? -NEIGT * Math.cos(ry) : 0 };
}
function herde({ hour, time, kitz: k }: Lage): Ziege[] {
  const F = heightAt(ALM.x, ALM.z) + 0.36, in_ = (x: number, z: number) => ({ x: ALM.x + x, y: F, z: ALM.z + z }), on = (x: number, z: number) => ({ x, y: heightAt(x, z), z });
  if (nacht(hour)) return [
    { ...in_(0.75, -0.25), ry: 0.4, haltung: 'liegt', t: time, groesse: 1, fell: FELL.weiss },
    { ...in_(1.45, -0.3), ry: -0.5, haltung: 'liegt', t: time + 3, groesse: 1, fell: FELL.falb },
    { ...in_(0.72, 0.62), ry: 1.2, haltung: 'liegt', t: time + 5, groesse: 0.95, fell: FELL.braun },
    { ...in_(1.4, 0.45), ry: 2.6, haltung: 'steht', t: time + 8, groesse: 0.95, fell: FELL.grau },
    { ...in_(1.15, 0.95), ry: 0.2, haltung: 'liegt', t: time + 9, groesse: GROSS, fell: FELL.falb },
  ];
  const [dx, dy, dz] = aufDach(1.55, 0.11), klein: Ziege = { ...on(KITZORTE.boden[0], KITZORTE.boden[2]), ry: 0.9, haltung: 'springt', t: time + VOR, groesse: GROSS, fell: FELL.falb };
  return [
    { ...in_(0.85, -0.42), ry: Math.PI, haltung: 'frisst', t: time, groesse: 1, fell: FELL.weiss },
    { ...in_(1.6, 0.5), ry: -0.7, haltung: 'liegt', t: time + 3, groesse: 1, fell: FELL.braun },
    // Eine steht immer auf dem Dach. Wie sie hinaufkommt, zeigt das Kitz, wenn man die Ziegen antippt.
    { x: dx, y: dy, z: dz, ry: 0.25, neigung: -NEIGT, haltung: 'schaut', t: time + 7, groesse: 1, fell: FELL.falb },
    { ...on(74.62, -20.45), ry: 1.35, haltung: 'klettert', t: time + 1, groesse: 0.95, fell: FELL.grau },
    k ? tollt(k, time, klein) : klein,
  ];
}
