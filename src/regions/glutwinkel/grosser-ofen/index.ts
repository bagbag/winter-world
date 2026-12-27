import { TAU, clamp, smooth } from '../../../core/math.ts';
import type { Model, Pose, V3 } from '../../model.ts';
import { polar, type Fired } from './kit.ts';
import { WARM_SEATS, ofen, type OfenState } from './ofen.ts';
import { schmiede, type SchmiedeState } from './schmiede.ts';
import { kamine, rohrbogen, verteiler, waescheWind, warmleitung, type VerteilerState, type WaescheState } from './siedlung.ts';
import { celsius, thermometer, type ThermometerState } from './thermometer.ts';
import { aschelager, blasebalg, sandbunker, werkzeugwand, type BalgState, type BunkerState } from './werkshof.ts';

/** Areal Großer Ofen im Glutwinkel: Ofen mit Werkshof, Thermometerturm, Einzelstücke der Werkssiedlung. */
export { DECK, FLOOR, WARM_SEATS } from './ofen.ts';
export { celsius, waescheWind };

/** Alles, was die Bauwerke dieses Areals bewegt, in einem Zustand */
export type Werk = OfenState & BalgState & BunkerState & SchmiedeState & ThermometerState & VerteilerState & WaescheState & { readonly asche: number };

/** Bauwerk an seinem Platz. `pose`, `bright` und `lampLevel` nehmen den Zustand des ganzen Areals. */
export type Placed = {
  readonly id: string;
  readonly model: Omit<Model, 'pose'>;
  readonly at: V3; readonly ry: number;
  readonly pose: (w: Werk) => Readonly<Record<string, Pose>>;
  /** Helligkeit der Glutteile; sie brauchen je ein eigenes Material, siehe `Fired` */
  readonly bright?: (w: Werk) => Readonly<Record<string, number>>;
  /** Kraft je Eintrag in `model.lamps`. Fehlt sie oder ist sie `null`, folgt die Lampe der Nacht und dem Strom. */
  readonly lampLevel?: (w: Werk) => readonly (number | null)[];
};
const isFired = <S>(m: Model<S>): m is Fired<S> => 'bright' in m;
const place = <S>(id: string, m: Model<S>, at: V3, ry: number, state: (w: Werk) => S): Placed => ({
  id, model: m, at, ry, pose: (w) => m.pose(state(w)),
  ...(isFired(m) ? { bright: (w: Werk) => m.bright(state(w)), lampLevel: (w: Werk) => m.lampLevel(state(w)) } : {}),
});

/* ------------------------------------------------ Lage in Tischkoordinaten */
/** Mitte des Ofens. Etwas nordöstlich des Entwurfs (300, −165), damit der Große Ring am Halt (285, −150) frei bleibt. */
export const OFEN = { x: 308, z: -178, ry: -0.35 } as const;
const SIEDLUNG = { x: 351, z: -148, ry: 0 } as const;
type Origin = { readonly x: number; readonly z: number; readonly ry: number };
/** Punkt im Koordinatensystem eines Ursprungs → Tisch */
export const toTable = (o: Origin, x: number, z: number): readonly [x: number, z: number] => [o.x + x * Math.cos(o.ry) + z * Math.sin(o.ry), o.z - x * Math.sin(o.ry) + z * Math.cos(o.ry)];
const near = (o: Origin, x: number, z: number): V3 => { const [a, b] = toTable(o, x, z); return [a, 0, b]; };

const BELLOWS = -1.62, [bx, , bz] = polar(22.4, 0, BELLOWS);
const all = (w: Werk): Werk => w, none = (): void => {};
const pieces: readonly (readonly [id: string, m: Model<WaescheState>, x: number, z: number, ry: number])[] = [
  ['leitung-ost', warmleitung('socken'), 10, 0, 0], ['leitung-west', warmleitung('decken'), -20, 0, 0],
  ['leitung-sued', warmleitung('leer'), 0, 10, Math.PI / 2], ['leitung-nord', warmleitung('decken'), 0, -10, -Math.PI / 2],
];
const chimneys: readonly (readonly [x: number, z: number, ry: number])[] = [[7.5, 6.5, 0.3], [-8, -7, -0.2], [9, -8, 2.6]];

export const placements: readonly Placed[] = [
  place('ofen', ofen, [OFEN.x, 0, OFEN.z], OFEN.ry, all),
  place('blasebalg', blasebalg, near(OFEN, bx, bz), OFEN.ry + Math.atan2(Math.cos(BELLOWS), -Math.sin(BELLOWS)), all),
  place('sandbunker', sandbunker, near(OFEN, 13.6, 21.8), OFEN.ry, all),
  place('aschelager', aschelager, near(OFEN, -9.5, 22.8), OFEN.ry + 0.35, all),
  place('werkzeugwand', werkzeugwand, near(OFEN, 21.5, 7.5), OFEN.ry - 0.75, none),
  place('schmiede', schmiede, near(OFEN, -21.5, 17), OFEN.ry + 0.5, all),
  place('thermometer', thermometer, [345, 0, -200], OFEN.ry, all),
  place('verteiler', verteiler, near(SIEDLUNG, 0, 0), 0, all),
  place('rohrbogen', rohrbogen, near(SIEDLUNG, -10, 0), 0, none),
  ...pieces.map(([id, m, x, z, ry]) => place(id, m, near(SIEDLUNG, x, z), ry, all)),
  ...kamine.map((m, i) => { const [x, z, ry] = chimneys[i]!; return place(`kamin-${i + 1}`, m, near(SIEDLUNG, x, z), ry, none); }),
];

/** Sitzplätze auf den Wärmebänken in Tischkoordinaten */
export const warmSeats = WARM_SEATS.map((s) => ({ at: toTable(OFEN, ...s.at), y: s.y, face: [OFEN.x, OFEN.z] as const }));

/** Vorschlag für den Tageslauf nach Rußmanns Schicht (22–6 Uhr). Allein aus Stunde und Zeit. */
export function betrieb(hour: number, zeit: number, wind = 0.15): Omit<Werk, 'celsius' | 'gestern' | 'sand' | 'asche' | 'haengt'> {
  const h = (hour + 12) % 24, shift = smooth(8.5, 10.5, h) * (1 - smooth(17.8, 19.5, h)), work = smooth(6.5, 7.5, hour) * (1 - smooth(17, 18, hour));
  const trip = (zeit / 40) % 1, beat = (zeit / 2.4) % 1;
  return {
    glut: 0.5 + 0.5 * shift, tuer: 0.25 + 0.75 * shift, klappe: 0.35 + 0.35 * shift, zeit,
    hub: shift > 0.5 ? 0.5 + 0.5 * Math.sin((zeit / 5) * TAU) : 0.15,
    fahrt: smooth(0.1, 0.35, trip) * (1 - smooth(0.6, 0.85, trip)), ladung: trip < 0.45 ? 'sand' : trip < 0.95 ? 'glas' : 'leer',
    esse: 0.15 + 0.85 * work, hammer: work > 0.5 ? smooth(0, 0.75, beat) * (1 - smooth(0.88, 0.96, beat)) : 0,
    druck: clamp(0.55 + 0.35 * shift), rad: 0.4 * Math.sin(zeit * 0.05), ...waescheWind(wind, zeit),
  };
}
