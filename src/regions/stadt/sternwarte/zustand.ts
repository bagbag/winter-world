import { TAU, clamp, damp, lerp, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';
import type { V3 } from '../../model.ts';

/** Was die Sternwarte gerade tut. Alle Stellungen folgen allein hieraus. */
export type Stand = {
  /** Azimut des Großen Auges ab +z, fortlaufend ohne Sprung bei ±π, und Höhe über dem Horizont */
  readonly az: number;
  readonly el: number;
  /** Lider: 0 zu, das Rohr ist eingefahren … 1 offen */
  readonly spalt: number;
  /** Kinderfernrohr, ebenso */
  readonly kindAz: number;
  readonly kindEl: number;
  /** 0 … 24, stellt die Lampe im Planetenmodell */
  readonly stunde: number;
  /** Fassung der Tafelzeichnung, 1 … `FASSUNGEN` */
  readonly fassung: number;
  /** Lichtzeichen der Linse in G10, 0 … 1 */
  readonly blitz: number;
  /** Der Schneemann mit dem Papprohr: Arm gehoben 0 … 1, hin und her −1 … 1, Höhe über dem Boden */
  readonly winkt: { readonly hoch: number; readonly hin: number; readonly hopst: number };
};
export const STILL: Stand['winkt'] = { hoch: 0, hin: 0, hopst: 0 };

/** Drehpunkt des Kuppelbodens, Rohrachse und Kinderfernrohr in den Maßen des Bauwerks */
export const KUPPEL: V3 = [0, 2.7, 0];
export const ROHR: V3 = [0, 3.15, 0];
export const KINDERROHR: V3 = [4.35, 1.06, 2.55];
/** Schild am Geländer in den Maßen des Bauwerks, und der Kasten um die Terrasse in Tischkoordinaten */
export const WINKSCHILD: V3 = [3.75, 0.84, 3.75];
export const WINKER = { x: 90.3, z: -44.1, halb: 2.6 } as const;
export const EL_MIN = 0.12, EL_MAX = 1.4;

export const FASSUNGEN = 7;
/** Tag, ab dem die jeweilige Fassung an der Tafel steht. Die letzte bleibt. */
const AB_TAG = [1, 2, 3, 4, 6, 8, 11] as const;
/** Lupe wischt und zeichnet neu, im Halbschlaf: Die Tafel wechselt um halb neun hinter geschlossenen Lidern. */
export const fassungAmTag = (tag: number, stunde: number): number => Math.max(1, AB_TAG.filter((t) => (stunde < 8.5 ? tag - 1 : tag) >= t).length);

/** Näher als so weckt das Große Auge die Astronomin. */
const WECKT = 15;
export const geweckt = ({ viewer: v }: World, [x, y, z]: V3): boolean => Math.hypot(v.x - x, v.y - y, v.z - z) < WECKT;
/** Lupe schläft vormittags. */
export const schlaeft = (stunde: number): boolean => stunde >= 6.5 && stunde <= 12.5;
/** Bei dichten Wolken macht sie die Lider halb zu. */
export function lider(stunde: number, wolken: number, auf: boolean): number {
  return auf ? 1 : (schlaeft(stunde) ? 0 : 1) * lerp(1, 0.35, smooth(0.7, 0.95, wolken));
}
/** Drei Blitze in 2,4 s, `t` seit Beginn */
export const dreimal = (t: number): number => (t < 0 || t > 2.4 ? 0 : Math.max(0, Math.sin((t / 0.8) * Math.PI * 2)) ** 3);

export const RUHE: Stand = { az: 0, el: 0.5, spalt: 0, kindAz: 0, kindEl: 0.4, stunde: 12, fassung: 1, blitz: 0, winkt: STILL };
/** Stellung, die gerade zu sehen ist. Die Ansicht führt sie nach, der Ton liest sie. */
export const blick = perWorld('stadt/sternwarte', (): { stand: Stand } => ({ stand: RUHE }));
/** Zähne am Kranz der Kuppel und wie viele davon seit Azimut 0 am Ritzel vorbei sind */
export const KRANZ = 72;
export const zaehne = (s: Stand): number => (s.az / TAU) * KRANZ;

const richtung = (von: V3, auge: V3): [az: number, el: number] => {
  const x = auge[0] - von[0], y = auge[1] - von[1], z = auge[2] - von[2];
  return [Math.atan2(x, z), clamp(Math.atan2(y, Math.hypot(x, z)), EL_MIN, EL_MAX)];
};
const nach = (jetzt: number, ziel: number, tempo: number, dt: number): number => {
  const d = ((((ziel - jetzt + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return jetzt + clamp(d, -1, 1) * Math.min(1, dt * tempo);
};
/** Führt Kuppel und Rohre dem Großen Auge nach. `auge` ist die Kamera, gerechnet vom Ursprung des Bauwerks. */
export function folge(s: Stand, auge: V3, ziel: Pick<Stand, 'spalt' | 'stunde' | 'fassung' | 'blitz' | 'winkt'>, dt: number): Stand {
  const [az, el] = richtung(ROHR, auge), [kaz, kel] = richtung(KINDERROHR, auge);
  return {
    ...ziel,
    az: nach(s.az, az, 0.9, dt), el: damp(s.el, el, 1, dt), spalt: damp(s.spalt, ziel.spalt, 1.1, dt),
    kindAz: nach(s.kindAz, kaz, 1.6, dt), kindEl: damp(s.kindEl, kel, 1.8, dt),
  };
}
