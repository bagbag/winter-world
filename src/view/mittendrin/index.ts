import type { World } from '../../sim/world.ts';
import { abfahrt } from '../../regions/gipsgebirge/reissverschlussbahn/fahrplan.ts';
import { zipfahrt } from '../../regions/gipsgebirge/reissverschlussbahn/platz.ts';
import { gondelfahrt } from '../../regions/stadt/seilbahn-piste/platz.ts';
import { within } from '../../sim/visit.ts';
import type { Order, PlaceId, Ref } from '../../contract.ts';
import type { Source } from '../cabin/types.ts';
import { ballonDa, imBallon } from './ballon.ts';
import { amFeuer } from './feuer.ts';
import { amGleis, kommtVorbei } from './gleis.ts';
import { inDerBank } from './kirche.ts';
import { imPaket } from './paket.ts';
import type { Bühne } from './quelle.ts';

type Mittendrin = {
  /** Beschriftung des Knopfs */
  readonly verb: string;
  /** false: Der Knopf erscheint gerade nicht. */
  readonly offen: (w: World) => boolean;
  /** Jede Fahrt braucht eine neue Quelle, sie merkt sich, wie weit sie ist. */
  readonly los: (b: Bühne) => Source;
};

/** Erlebnisse an einem Ort, nach Ortskennung */
const ORTE: Readonly<Partial<Record<PlaceId, Mittendrin>>> = {
  'ort:werkstatt': { verb: 'Als Päckchen mitfahren', offen: (w) => within(w.hour, [7, 21]) && w.parcels.count('werk') > 3, los: imPaket },
  'ort:kirche': { verb: 'Hineinsetzen', offen: (w) => within(w.hour, [8.8, 20]), los: inDerBank },
  'ort:burgruine': { verb: 'Dazusetzen', offen: (w) => within(w.hour, [16.6, 22.4]), los: amFeuer },
  'ort:reissverschlussbahn': { verb: 'Mit einsteigen', offen: (w) => abfahrt(w.hour) !== null, los: (b) => zipfahrt(b.calm) },
  // Ohne Strom steht das Seil.
  'ort:seilbahn': { verb: 'Mit einsteigen', offen: (w) => w.power.level[4]! > 0.5, los: () => gondelfahrt() },
};
/** Klein im Schnee stehen, bis dieser Zug vorbeikommt. `id` ist seine Nummer in `w.rail.trains`. */
const gleis = (id: number): Mittendrin => ({ verb: 'Auf den Zug warten', offen: (w) => kommtVorbei(w, id), los: (b) => amGleis(id, b) });
const ZUG = 'fahrzeug:zug-', BALLON = 'fahrzeug:ballon';
const mitflug: Mittendrin = { verb: 'Mitfliegen', offen: ballonDa, los: imBallon };

/** Alle Plätze für `places` (view/cabin/places.ts). Das Warten am Gleis hat je Zug einen eigenen. */
export const plätze = (b: Bühne): Partial<Record<PlaceId, () => Source>> => Object.fromEntries(
  [...Object.entries(ORTE), ['ort:ballon', mitflug] as const, ...[0, 1, 2].map((id) => [`ort:gleis-${id}`, gleis(id)] as const)].map(([id, m]) => [id, () => m!.los(b)]));
/** Was die Oberfläche bei diesem Ort oder Zug anbieten kann; null: gerade nichts */
export function angebot(w: World, ref: Ref): { readonly verb: string; readonly order: Order } | null {
  if (ref === BALLON) return ballonDa(w) ? { verb: mitflug.verb, order: { kind: 'mitfahren', on: 'ort:ballon', who: null, train: BALLON } } : null;
  const id = ref.startsWith(ZUG) ? Number(ref.slice(ZUG.length)) : -1, m = id >= 0 ? gleis(id) : ORTE[ref as PlaceId];
  if (!m?.offen(w)) return null;
  return { verb: m.verb, order: id >= 0 ? { kind: 'mitfahren', on: `ort:gleis-${id}`, who: null, train: ref as `fahrzeug:${string}` } : { kind: 'mitfahren', on: ref as PlaceId, who: null } };
}
