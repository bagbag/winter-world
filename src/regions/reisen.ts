import type { NodeName } from './contract.ts';
import type { PlaceId } from '../contract.ts';
import type { XZ } from '../core/path.ts';

/** Halt am Großen Ring: Wegpunkt für Fußgänger und Name im Fahrplan */
export type Halt = { readonly node: NodeName; readonly place: PlaceId; /** Zwischenpunkte vom Wegpunkt zum letzten Wagen, wo etwas im Weg steht */ readonly via?: readonly XZ[] };
/** Jemand fährt mit der Ringbahn zu Besuch und übernachtet. `who` und `host` sind volle Namen; fehlt einer, weil seine Region aus ist, fällt die Reise weg. */
export type Trip = {
  readonly who: string; readonly host: string; readonly from: Halt; readonly to: Halt;
  /** Beim Aufbruch und im Haus der Gastgeber */
  readonly go: string; readonly there: string;
};

const KLEMMENAU: Halt = { node: 'klemmenau:halt', place: 'ort:klemmenau', via: [[295.3, 2.6], [296.2, 5.4]] }, GLUTWINKEL: Halt = { node: 'glutwinkel:halt', place: 'ort:glutwinkel', via: [[287.2, -141.7], [294.2, -141.7]] };
const MASCHE: Halt = { node: 'wollweiden:steig', place: 'ort:masche' };
/** Nur, wer daheim keinen Dienst hat. Beide Häuser müssen vom Halt aus zu Fuß erreichbar sein. */
export const trips: readonly Trip[] = [
  { who: 'Frau Toleranz', host: 'Ableserin Quecksilber', from: KLEMMENAU, to: GLUTWINKEL, go: 'fährt zu Ableserin Quecksilber und misst das Thermometer nach', there: 'vergleicht mit Quecksilber zwei Thermometer. Beide haben recht' },
  { who: 'Frau Fröstel', host: 'Herr Umlauf', from: GLUTWINKEL, to: KLEMMENAU, go: 'fährt zu Herrn Umlauf. Seine Spulen sollen warm sein', there: 'sitzt bei Herrn Umlauf und lässt den Mantel an' },
  { who: 'Nachbar Klamm', host: 'Lampenputzer Lumen', from: GLUTWINKEL, to: KLEMMENAU, go: 'fährt zu Lampenputzer Lumen. Dessen Lappen kommt ihm bekannt vor', there: 'prüft mit Lumen, ob der Lappen einmal eine Socke war' },
  { who: 'Oma Flausch', host: 'Opa Henkel', from: MASCHE, to: GLUTWINKEL, go: 'fährt zu Opa Henkel. Er wartet angeblich nur auf den Zug', there: 'strickt bei Opa Henkel einen Schal für die Teekanne' },
];
