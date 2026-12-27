import type { Model } from '../../model.ts';
import { allee } from './allee.ts';
import { drahtrand } from './draht.ts';
import { ENTWUERFE } from './entwurf.ts';
import { bauplatz, type Bauplatz } from './haus.ts';
import { bauwagen, kleinteile, leimtopf, lieferplatz, zeichentisch, type LagerState, type LeimState, type TischState } from './hof.ts';
import { kran, type KranState, type Lage } from './kran.ts';
import { letzterPlatz, type LetzterState } from './letzter.ts';

/** Areal vorlaeufig/bauplaetze. Alle Lagen in Tischkoordinaten; das Gelände ist hier eben und bleibt rohe Platte. */
/** Mitte der Allee. Die Ringbahn läuft bei z = 150, Haus 7 und 8 liegen dazwischen. Alles hier hängt an dieser Zahl. */
export const ACHSE = 172;
export const BAUPLAETZE: readonly { readonly platz: Bauplatz; readonly lage: Lage }[] = ENTWUERFE.map((e, i) => ({
  platz: bauplatz(e),
  lage: i < 6 ? { x: 254 + i * 14.8, z: ACHSE + 12, ry: Math.PI } : { x: 313.5 + (i - 6) * 14.8, z: ACHSE - 12, ry: 0 },
}));
type Standort<S = void> = { readonly model: Model<S>; readonly lage: Lage };
const at = <S>(model: Model<S>, x: number, z: number, ry = 0): Standort<S> => ({ model, lage: { x, z, ry } });

export const STANDORTE: {
  readonly allee: Standort; readonly kran: Standort<KranState>; readonly bauwagen: Standort; readonly zeichentisch: Standort<TischState>; readonly leimtopf: Standort<LeimState>;
  readonly lieferplatz: Standort<LagerState>; readonly kleinteile: Standort; readonly letzterPlatz: Standort<LetzterState>; readonly drahtrand: Standort;
} = {
  allee: at(allee, 292, ACHSE),
  kran: at(kran, 283.6, ACHSE),
  bauwagen: at(bauwagen, 236.5, ACHSE + 11, 0.12),
  zeichentisch: at(zeichentisch, 301.2, ACHSE - 8.5, -0.1),
  leimtopf: at(leimtopf, 238, ACHSE + 24.5, 0.3),
  lieferplatz: at(lieferplatz, 238, ACHSE + 18.6),
  kleinteile: at(kleinteile, 226.5, ACHSE + 16, 0.5),
  letzterPlatz: at(letzterPlatz, 345.5, ACHSE),
  drahtrand: at(drahtrand, 364, ACHSE - 2, -Math.PI / 2),
};
export const MODELLE = [allee, kran, bauwagen, zeichentisch, leimtopf, lieferplatz, kleinteile, letzterPlatz, drahtrand, ...BAUPLAETZE.map((b) => b.platz)] as const;
export { GLASS, LIGHTS, NEAR_PARTS, STREET } from './haus.ts';
export { HALT, begins, ends, stepAt, within, type Step } from './ablauf.ts';
export { kranFuer } from './kran.ts';
export { montage } from './montage.ts';
