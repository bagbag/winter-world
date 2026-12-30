import type { World } from '../../sim/world.ts';
import { LETZTE } from '../../regions/gipsgebirge/reissverschlussbahn/fahrplan.ts';
import { zipfahrt } from '../../regions/gipsgebirge/reissverschlussbahn/platz.ts';
import { hinein } from '../../regions/stadt/modellbauklub/platz.ts';
import { amOkularSitzen } from '../../regions/stadt/sternwarte/okular.ts';
import { gondelfahrt } from '../../regions/stadt/seilbahn-piste/platz.ts';
import { stürmt } from '../../regions/vorlaeufig/land/bank.ts';
import { radfahrt } from '../../regions/vorlaeufig/land/platz.ts';
import { MAUS } from '../../regions/harzmeer/kante/zustand.ts';
import { mausImNest } from '../../sim/maus.ts';
import { within } from '../../sim/visit.ts';
import type { BoardEntry, Order, PlaceId, Ref, Seat, ThingId, VehicleId } from '../../contract.ts';
import type { Source } from '../cabin/types.ts';
import { imBallon } from './ballon.ts';
import { amFeuer } from './feuer.ts';
import { amGleis, bisAusguck } from './gleis.ts';
import { inDerBank } from './kirche.ts';
import { amBaum } from './baum.ts';
import { beiJemandem, jemandDa } from './begleiten.ts';
import { amWunschrad } from './geschenk.ts';
import { anDerWeiche } from './weiche.ts';
import { paketreise } from './paket.ts';
import type { Bühne } from './quelle.ts';
import { anDerKatzenwarte } from './verstecken.ts';
import { imSchlitten } from './schlitten.ts';
import { amSchneemann } from './schneeball.ts';

type Mittendrin = {
  /** Beschriftung des Knopfs */
  readonly verb: string;
  /** Tagesstunden, in denen es sich lohnt; `ab`: dorthin stellt man die Uhr, wenn man nicht warten will. */
  readonly zeit?: { readonly von: readonly [number, number]; readonly ab: number; /** Dann gilt die Zeit nicht. */ readonly außer?: (w: World) => boolean };
  /** Was außer der Stunde noch stimmen muss. Sonst steht `why` da, und der Knopf führt zu `hin`. */
  readonly braucht?: { readonly da: (w: World) => boolean; readonly why: string; readonly hin: (w: World) => Ref };
  /** Jede Fahrt braucht eine neue Quelle, sie merkt sich, wie weit sie ist. */
  readonly los: (b: Bühne) => Source;
};

const auto = (w: World, kind: 'elektro' | 'bus', tour = false): VehicleId => `fahrzeug:auto-${(w.traffic.cars.find((c) => c.kind === kind && (!tour || c.tour)) ?? w.traffic.cars.find((c) => c.kind === kind)!).id}`;
/** Ab hier lohnt sich eine Reise mit dem Geschenk nicht mehr: Durch die Fabrik braucht es vier bis fünf Stunden der Uhr, und um zehn schlafen die Wichtel. Eine Stunde bleibt Luft, auch fürs Aussuchen am Wunschrad. */
const REISEZEIT = [6, 16] as const;
/** Erlebnisse an einem Ort, nach Ortskennung */
const ORTE: Readonly<Partial<Record<PlaceId, Mittendrin>>> = {
  'ort:werkstatt': { verb: 'Mit dem Päckchen mitreisen', zeit: { von: REISEZEIT, ab: 9 }, los: paketreise },
  'ort:kirche': { verb: 'Hineinsetzen', zeit: { von: [8.8, 20], ab: 9 }, los: inDerBank },
  'ort:schneemann': { verb: 'Schneemann bauen', los: amSchneemann },
  // Es gibt nur eine Katze. Sitzt sie gerade am Pult, ist sie schon gefunden.
  'ort:katzenwarte': { verb: 'Katze suchen', braucht: { da: (w) => w.events.t.katze! < 0, why: 'Die Katze ist gerade zu Besuch. Da ist sie!', hin: () => 'ort:schaltpult' }, los: anDerKatzenwarte },
  'ort:klub': { verb: 'Hineinsinken', los: hinein },
  'ort:waldlichtung': { verb: 'Baum schütteln', los: amBaum },
  'ort:bahnhof': { verb: 'Wohin fährt der Zug?', los: anDerWeiche },
  // Wie bei der Fabrik: Nachts bliebe der Wunsch bis zum Morgen liegen. Wessen Geschenk schon unterwegs ist, darf immer hin.
  'ort:wunschrad': { verb: 'Geschenk aussuchen', zeit: { von: REISEZEIT, ab: 9, außer: (w) => !!w.workshop.wunsch.gift }, los: amWunschrad },
  // Tief in der Nacht schläft fast jeder.
  'ort:nebenan': { verb: 'Hallo sagen', zeit: { von: [6.5, 22.5], ab: 9 }, braucht: { da: jemandDa, why: 'Gerade ist kaum jemand draußen.', hin: () => 'ort:markt' }, los: beiJemandem },
  // Vorher ist Lupe bei den Kindern auf der Terrasse. Wer spät kommt, soll nicht vom Morgen überrascht werden.
  'ort:sternwarte': { verb: 'Durchs Fernrohr schauen', zeit: { von: [19.5, 4], ab: 20 }, los: amOkularSitzen },
  'ort:burgruine': { verb: 'Dazusetzen', zeit: { von: [16.6, 20], ab: 17 }, los: amFeuer },
  // Vor sieben steht der Wagen nur im Tal.
  'ort:reissverschlussbahn': { verb: 'Mit einsteigen', zeit: { von: [6.5, LETZTE], ab: 7 }, los: (b) => zipfahrt(b) },
  // Ohne Strom steht das Seil. Solange kann man der Elektrikerin zusehen.
  'ort:seilbahn': { verb: 'Mit einsteigen', braucht: { da: (w) => w.power.level[4]! > 0.5, why: 'Kein Strom. Elektrikerin Volta repariert schon.', hin: (w) => auto(w, 'elektro') }, los: (b) => gondelfahrt(b) },
  // Bei Sturm liegen Deckel auf den Bechern, und die Kinder warten daneben. Selbst gewähltes Wetter bleibt, deshalb steht da, wo man es ändert.
  'ort:klebebandrad': { verb: 'Mit einsteigen', braucht: { da: (w) => !stürmt(w), why: 'Bei Sturm kommt der Deckel drauf. Anderes Wetter gibt es bei der Uhr.', hin: () => 'ort:klebebandrad' }, los: (b) => radfahrt(b) },
};
/** Klein im Schnee stehen, bis dieser Zug vorbeikommt. `id` ist seine Nummer in `w.rail.trains`. */
const gleis = (id: number): Mittendrin => ({ verb: 'Auf den Zug warten', braucht: { da: (w) => bisAusguck(w, id) < Infinity, why: 'Der Zug kommt gleich.', hin: () => `${ZUG}${id}` }, los: (b) => amGleis(id, b) });
const ZUG = 'fahrzeug:zug-', BALLON = 'fahrzeug:ballon';
const mitflug: Mittendrin = { verb: 'Mitfliegen', zeit: { von: [8.6, 16.3], ab: 8.7 }, los: imBallon };

const schlitten: Mittendrin = { verb: 'Mitfliegen', los: imSchlitten };
const imSchlittenflug = (w: World): Seat => platz(w, schlitten, { kind: 'mitfahren', on: 'ort:schlitten', who: null, train: 'ort:bauhof' });

/** Alle Plätze für `places` (view/cabin/places.ts). Das Warten am Gleis hat je Zug einen eigenen. */
export const plätze = (b: Bühne): Partial<Record<PlaceId, () => Source>> => Object.fromEntries(
  [...Object.entries(ORTE), ['ort:ballon', mitflug] as const, ['ort:schlitten', schlitten] as const, ...[0, 1, 2].map((id) => [`ort:gleis-${id}`, gleis(id)] as const)].map(([id, m]) => [id, () => m!.los(b)]));
/** Jetzt oder später: die einzige Stelle, die entscheidet, ob ein Platz gerade geht */
function platz(w: World, { verb, zeit, braucht }: Mittendrin, order: Order): Seat {
  if (zeit && !within(w.hour, zeit.von) && !zeit.außer?.(w)) return { verb, order, later: { hour: zeit.ab } };
  if (braucht && !braucht.da(w)) return { verb, order: { kind: 'reisen', to: braucht.hin(w) }, later: { why: braucht.why } };
  return { verb, order };
}
const amZug = (w: World, id: number): Seat => platz(w, gleis(id), { kind: 'mitfahren', on: `ort:gleis-${id}`, who: null, train: `${ZUG}${id}` });
const imFlug = (w: World): Seat => platz(w, mitflug, { kind: 'mitfahren', on: 'ort:ballon', who: null, train: BALLON });
const amOrt = (w: World, id: PlaceId): Seat => platz(w, ORTE[id]!, { kind: 'mitfahren', on: id, who: null });

/** Was die Oberfläche bei diesem Ort oder Zug anbieten kann; null: nichts. Ein Zug, der gerade nicht vorbeikommt, hat keinen Ausguck. */
export function angebot(w: World, ref: Ref): Seat | null {
  if (ref === BALLON) return imFlug(w);
  if (ref === 'ort:bauhof') return imSchlittenflug(w);
  if (!ref.startsWith(ZUG)) return ORTE[ref as PlaceId] ? amOrt(w, ref as PlaceId) : null;
  const a = amZug(w, Number(ref.slice(ZUG.length)));
  return a.later ? null : a;
}
/** Was man selbst ausprobieren kann, in fester Reihenfolge */
export function zumTun(w: World): readonly BoardEntry[] {
  const tun = (picture: BoardEntry['picture'], name: string, id: PlaceId, train?: PlaceId): BoardEntry => ({ picture, name, group: 'tun', ...platz(w, ORTE[id]!, { kind: 'mitfahren', on: id, who: null, ...(train && { train }) }) });
  return [
    // Auf der Karte steht die Fabrik, in der das Rad hängt.
    tun('geschenk', w.workshop.wunsch.gift ? 'Mein Geschenk' : 'Geschenk aussuchen', 'ort:wunschrad', 'ort:werkstatt'),
    tun('schneeball', 'Schneemann bauen', 'ort:schneemann'),
    tun('baum', 'Baum schütteln', 'ort:waldlichtung'),
    tun('weiche', 'Wohin fährt der Zug?', 'ort:bahnhof'),
    tun('fernrohr', 'Durchs Fernrohr schauen', 'ort:sternwarte'),
    tun('begleiten', 'Hallo sagen', 'ort:nebenan'),
    tun('katze', 'Katze suchen', 'ort:katzenwarte'),
  ];
}
/** Alle Fahrten und Besuche, immer dieselben in derselben Reihenfolge */
export function tafel(w: World): readonly BoardEntry[] {
  const bus = auto(w, 'bus', true), fährt = w.traffic.cars.some((c) => c.kind === 'bus' && c.tour);
  const nah = w.rail.trains.map((_, id) => id).reduce((a, b) => (bisAusguck(w, b) < bisAusguck(w, a) ? b : a));
  const ein = (group: 'mitfahren' | 'besuchen') => (picture: BoardEntry['picture'], name: string, s: Seat): BoardEntry => ({ picture, name, group, ...s });
  const fahrt = ein('mitfahren'), besuch = ein('besuchen'), mit = (on: VehicleId): Seat => ({ verb: 'Mit einsteigen', order: { kind: 'mitfahren', on, who: null } });
  const bei = (was: ThingId, verb: string): Seat => ({ verb, order: { kind: 'besuchen', was } });
  return [
    fahrt('zug', 'Zug', mit(`${ZUG}0`)),
    fahrt('schlitten', 'Mit dem Weihnachtsmann fliegen', imSchlittenflug(w)),
    besuch('kleinewelt', 'Kleine Welt', amOrt(w, 'ort:klub')),
    fahrt('ballon', 'Ballon', imFlug(w)),
    besuch('kirche', 'Kirche', amOrt(w, 'ort:kirche')),
    besuch('feuer', 'Lagerfeuer', amOrt(w, 'ort:burgruine')),
    fahrt('zipper', 'Reißverschlussbahn', amOrt(w, 'ort:reissverschlussbahn')),
    fahrt('gondel', 'Gondel', amOrt(w, 'ort:seilbahn')),
    fahrt('riesenrad', 'Riesenrad', amOrt(w, 'ort:klebebandrad')),
    fahrt('paket', 'Päckchenreise', amOrt(w, 'ort:werkstatt')),
    fahrt('bus', 'Postbus', fährt ? mit(bus) : { ...mit(bus), order: { kind: 'reisen', to: bus }, later: { why: 'Der Postbus macht Pause. Gleich fährt er weiter.' } }),
    besuch('gleis', 'Zug schauen', amZug(w, nah)),
    besuch('schafe', 'Hüpfende Schafe', bei('ding:schafherde', 'Ein Schaf anstupsen')),
    // Ist sie unterwegs, wäre nur das Nest da.
    besuch('maus', 'Große Maus', mausImNest(w) < 1 ? { verb: 'Maus kitzeln', order: { kind: 'reisen', to: 'ort:nest' }, later: { why: 'Die Maus ist gerade unterwegs. Gleich kommt sie zurück.' } } : bei(MAUS, 'Maus kitzeln')),
    besuch('glaskugel', 'Glaskugel pusten', bei('ding:glaskugel', 'Die Kugel aufpusten')),
    besuch('papierdrache', 'Drache im Buch', bei('ding:papierdrache', 'Drachen kitzeln')),
  ];
}
