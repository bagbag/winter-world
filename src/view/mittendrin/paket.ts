import { angleDamp, clamp, damp } from '../../core/math.ts';
import type { Parcel, ParcelState } from '../../sim/parcels.ts';
import { FARBEN } from '../../sim/wunsch.ts';
import type { Train } from '../../sim/rail.ts';
import { LEGS, NIGHT, legNo, stationTime, type ToyKind, type V3 } from '../../sim/workshop.ts';
import { within } from '../../sim/visit.ts';
import type { World } from '../../sim/world.ts';
import { crossingDefs, heightAt, houses } from '../../world/layout.ts';
import type { Eye, Source } from '../cabin/types.ts';
import { Neben } from './neben.ts';
import { funkeln, schau, type Bühne } from './quelle.ts';

/*
 * Ein Geschenk begleiten, vom Brief bis zur Haustür. Es ist immer dasselbe und immer im Bild.
 * Drei Einstellungen: die ganze Fabrik an einem Stück, der Zug, die Haustür. Geschnitten wird nur, wo der Ort wechselt.
 * Das Band im Stollen und das Warten auf den Zug vergehen hinter dem Schleier (`Bühne.eile`), die Uhr steht dabei.
 * Nach dem Zug kommt ein Schnitt vor die Haustür (`Parcels.zustellen`): Auf den Lieferwagen wartete man sonst mehrere Minuten.
 */
type Kapitel = {
  /** fabrik: vor der offenen Vorderseite mit ihm her. vorn: still vor einer Station. zug: neben dem Wagen her. tür: vor der Haustür */
  readonly blick: 'fabrik' | 'vorn' | 'zug' | 'tür';
  readonly ab: (w: World, p: Parcel) => boolean;
  readonly bis: (w: World, p: Parcel) => boolean;
  /** Länger bleibt man nicht, auch wenn sich etwas staut. */
  readonly dauer: number;
  /** vorn: Dort hält das Geschenk. */
  readonly halt?: V3;
};
const STATIONEN: readonly ParcelState[] = ['werk', 'band', 'waggon', 'halle', 'wagen', 'talstation', 'getragen', 'haustür', 'drinnen'];
/** Schon weiter als dieser Zustand */
const hinter = (p: Parcel, s: ParcelState): boolean => STATIONEN.indexOf(p.state) > STATIONEN.indexOf(s);
/** Auf einem Abschnitt der Fabrik: ab `vor` Einheiten vor seinem Ende, bis die Station so weit ist oder er verlassen wird */
const am = (id: string, vor: number, u = 0.95, dauer = 9): Kapitel => {
  const n = legNo(id), weiter = (p: Parcel): boolean => p.state !== 'werk' || p.leg > n;
  return { blick: 'vorn', dauer, halt: LEGS[n]!.track.at(LEGS[n]!.track.len), ab: (_, p) => weiter(p) || (p.leg === n && p.d >= LEGS[n]!.track.len - vor), bis: (_, p) => weiter(p) || (p.leg === n && p.u >= u) };
};
/** Wo dieses Spielzeug entsteht: die Station, an der am längsten daran gebaut wird */
const bau = (k: ToyKind): string => ['c1', 'c2', 'c3', 'c5', 'c6'].reduce((a, b) => (zeit(b, k) > zeit(a, k) ? b : a));
const zeit = (id: string, k: ToyKind): number => stationTime(LEGS[legNo(id)]!.station!, k);
/** So lange bleibt man an der Haustür: Das Kind kommt heraus und freut sich. */
const FREUDE = 9;

/** Hier fährt es aus der Packstube in den dunklen Gang zum Aufzug. */
const GANG = legNo('a5');
/** Der Päckchenzug. Erst hier ist auch die Kamera an Rampe, Kran und Bahnübergang vorbei: Davor führe alles durchs Bild. */
const zug = (w: World): Train => w.rail.trains[1]!, FREI = crossingDefs[0]!.x + 8;
/** Die ganze Fabrik an einem Stück, sobald jemand da ist, der den Brief liest. Nachts schlafen dort alle, und es bliebe bis zum Morgen liegen. */
const FABRIKFAHRT: Kapitel = { blick: 'fabrik', dauer: 200, ab: (w, p) => p.leg > legNo('d1') || w.workshop.besetzt('lesen'), bis: (w, p) => p.state !== 'werk' || p.leg > GANG || within(w.hour, NIGHT) };
/** Bei weniger Bewegung steht die Kamera still vor den Stationen, mit Schnitten dazwischen, und der Zug steht noch, wenn man ihn sieht. */
const reise = (k: ToyKind, ruhig: boolean): readonly Kapitel[] => [
  ...(ruhig ? ['d1', 'd2', bau(k), 'c8', 'a1', 'a2', 'a3'].map((id) => am(id, 0.6)) : [FABRIKFAHRT]),
  ruhig
    ? { blick: 'zug', dauer: 5, ab: (_, p) => hinter(p, 'waggon') || (p.state === 'waggon' && p.t >= 1), bis: (w, p) => hinter(p, 'waggon') || (p.state === 'waggon' && zug(w).v > 0.3) }
    : { blick: 'zug', dauer: 12, ab: (w, p) => hinter(p, 'waggon') || (p.state === 'waggon' && w.parcels.position(p)[0] > FREI), bis: (_, p) => hinter(p, 'waggon') },
  { blick: 'tür', dauer: Infinity, ab: () => true, bis: () => false },
];
const ZU = 0.35, DUNKEL = 0.18, AUF = 0.4;
/** Kommt es so viele Sekunden der Welt nicht weiter, etwa weil der Zug umgeleitet ist, geht es gleich zur Haustür. Eine Runde des Zugs dauert gut zwei Minuten. */
const GEDULD = 210;
const LOOK = { side: 0.9, up: 0.4, down: 0.35 }, AFTER = { x: -88, y: 3.5, z: 68, yaw: 0, pitch: 0.2, dist: 34, still: true } as const;
/** Still vor einer Station: zwischen den Pfosten der offenen Vorderseite, hochkant davor, sonst passte der Stern nicht ins Bild. Er steckt rechts hinten, `STERN` rückt ihn herein. */
const VORN = 74.35, VORN_HOCH = 76.4, STERN = 0.2;
/** Vor der ganzen Fabrik her: Abstand vom Band, hochkant weiter, und wie weit das Bild an den Seiten mitgeht. Quer sähe man sonst neben die Fabrik. */
const FABRIK = { weit: 8, hoch: 1.5, von: -110.5, bis: -68.5 } as const, FABRIK_HOCH = { weit: 13, hoch: 1.5, von: -110.5, bis: -67.9 } as const, BAND = 71;
/** Wo es hinabgeht, und wohin. Dort ist das Bild ein Stück voraus, sonst läge der Boden der oberen Etage davor. */
const HINAB: Readonly<Record<string, string>> = { rutsche1: 'c1', rutsche2: 'c1', ballon: 'c1', wendel: 'a1' }, VORAUS = 1.8;
const höhe = (id: string): number => LEGS[legNo(id)]!.track.at(0)[1];
/** Welche Höhe das Bild vor der Fabrik sucht. Der Brief fällt von oben hinein, darauf wartet es. */
function etage(p: Parcel, y: number): number {
  const nach = p.state === 'werk' ? HINAB[LEGS[p.leg]!.id] : undefined;
  return nach ? Math.max(höhe(nach), y - VORAUS) : Math.min(y, höhe('d1') + 0.8);
}
/** Teddy und Drachen warten oben an der Klappe auf ihren Ballon, genau hinter einem Pfosten. Dort steht das Bild schon weiter rechts und schaut daran vorbei. */
const KLAPPE = -96;
const quer = (p: Parcel, x: number): number => (p.state === 'werk' && ['rutsche1', 'ballon'].includes(LEGS[p.leg]!.id) && LEGS[legNo('rutsche1')]!.next(p.kind) === 'ballon' ? Math.max(x, KLAPPE) : x);
/** Schräg von vorn neben dem Wagen her. Auf dieser Seite steht hinter dem Bahnübergang bis zum Bahnhof nichts im Weg. */
const ZUG = { weit: 4.2, hoch: 1.5, schräg: 0.8 } as const;
/** An der Haustür näher heran, damit man die Freude sieht */
const TÜR = { weit: 3.3, hoch: 0.9, dist: 5 } as const, TÜR_HOCH = { weit: 4.4, hoch: 1.1, dist: 6 } as const;
/** Jede Reise ein anderes Spielzeug in einer anderen Farbe */
const FOLGE: readonly ToyKind[] = ['pferd', 'teddy', 'kreisel', 'drachen', 'bahn', 'haus', 'steine'];
let reisen = 0;

/** „Päckchenreise“: mit einem neuen Geschenk vom ersten Brief an */
export const paketreise = (b: Bühne): Source => mit(b, (w) => {
  // Das eigene Geschenk vom Wunschrad, wenn seine Reise gerade erst beginnt, sonst ein neues.
  const { wunsch } = w.workshop, { gift } = wunsch, frisch = gift !== wunsch.reist && gift?.state === 'werk' && gift.leg <= legNo('d1') && !gift.u;
  const p = frisch ? gift : wunsch.schick(FOLGE[reisen % FOLGE.length]!, FARBEN[(reisen * 3 + 4) % FARBEN.length]!);
  if (p) reisen++;
  return p;
});
/** Mit dem Geschenk vom Wunschrad mitgehen, wo immer es gerade ist. Auf jeden Tipp klingelt und funkelt es. */
export const amGeschenk = (b: Bühne): Source => mit(b, (w) => w.workshop.wunsch.gift, true);

function mit(b: Bühne, welches: (w: World) => Parcel | null, tippen = false): Source {
  const kamera = { x: 0, y: 0, zx: 0, zy: 0 }, wagen = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1 };
  let p: Parcel | null = null, plan: readonly Kapitel[] = [], nr = 0, offen = false, seit = 0, zu = 0, zuletzt = -1, neben = new Neben(), daheim = 0, kurs: number | null = null, danach: NonNullable<Eye['after']> = AFTER;
  return (w, out) => {
    const dt = zuletzt < 0 ? 0 : clamp(w.time - zuletzt, 0, 0.1), ruhig = b.calm();
    if (zuletzt < 0) seit = w.time;
    zuletzt = w.time;
    out.look = LOOK;
    out.after = danach;
    out.veil = 1;
    if (!p) {
      p = welches(w);
      schau(out, -67, 12, 76, -67, 11.5, 70);
      if (p) {
        plan = reise(p.kind, ruhig);
      } else {
        if (w.time - seit > GEDULD) return null;
        b.eile();
        return out;
      }
    }
    const ich = p, letztes = plan.length - 1;
    // Was schon vorbei ist, wird übersprungen, nachts auch die Fabrik: Dort schlafen alle.
    if (!offen) while (nr < letztes && (plan[nr]!.bis(w, ich) || w.time - seit > GEDULD || (ich.state === 'werk' && within(w.hour, NIGHT)))) nr++;
    const k = plan[nr]!;
    if (nr === letztes) w.parcels.zustellen(ich);
    const da = w.parcels.list.includes(ich), h = houses[ich.house]!;
    const [x, y, z] = da ? w.parcels.position(ich) : [h.door[0], h.y + 0.1, h.door[1]];
    if (!offen) {
      const los = (): boolean => k.ab(w, ich) || !w.parcels.list.includes(ich);
      if (!los()) b.eile(los);
      if (!los()) return Object.assign(out, { veil: 1 });
      offen = true;
      seit = w.time;
      neben = new Neben();
      const [nx, ny] = w.parcels.list.includes(ich) ? w.parcels.position(ich) : [x, y];
      const { von, bis } = b.hoch() ? FABRIK_HOCH : FABRIK, mx = clamp(quer(ich, nx), von, bis), my = etage(ich, ny);
      Object.assign(kamera, { x: mx, y: my, zx: mx, zy: my });
    }
    if (nr === letztes && !daheim && !da) daheim = w.time;
    const fertig = daheim ? w.time - daheim > FREUDE : k.bis(w, ich) || w.time - seit > k.dauer;
    if (fertig && !zu) zu = w.time;
    if (zu && w.time - zu > ZU + DUNKEL) {
      if (++nr > letztes) return null;
      [offen, zu, seit] = [false, 0, w.time];
      return out;
    }
    let lid = 0;
    if (k.blick === 'zug') {
      w.rail.carPose(zug(w), 1, wagen);
      const soll = Math.atan2(wagen.dx, wagen.dz) + ZUG.schräg, ziel = { x, y: y + 0.35, z };
      kurs = kurs === null ? soll : angleDamp(kurs, soll, 1.5, dt);
      const vx = x + Math.sin(kurs) * ZUG.weit, vz = z + Math.cos(kurs) * ZUG.weit;
      schau(out, vx, Math.max(ziel.y + ZUG.hoch, heightAt(vx, vz) + 0.6), vz, ziel.x, ziel.y, ziel.z);
      out.after = danach = { ...ziel, yaw: kurs, pitch: 0.24, dist: 6, still: true };
    } else if (k.blick === 'tür') {
      // Dort schaut man auf die Tür, zwischen Kind und Geschenk. Dessen Stern steht am weitesten außen.
      const { weit, hoch, dist } = b.hoch() ? TÜR_HOCH : TÜR, c = Math.cos(h.ry), n = Math.sin(h.ry);
      const mitte = { x: h.door[0] - c * 0.15 + n * 0.7, y: h.y + 0.5, z: h.door[1] + n * 0.15 + c * 0.7 };
      lid = neben.folge(b, out, mitte, Math.atan2(h.door[0] - h.x, h.door[1] - h.z), weit, hoch, dt);
      out.after = danach = { ...mitte, yaw: out.heading + Math.PI, pitch: 0.24, dist, still: true };
    } else if (k.blick === 'fabrik') {
      // Zweimal geglättet: Das Band hält und fährt ruckartig an, das Bild gleitet.
      const { weit, hoch, von, bis } = b.hoch() ? FABRIK_HOCH : FABRIK;
      kamera.zx = damp(kamera.zx, clamp(quer(ich, x), von, bis), 3.5, dt);
      kamera.zy = damp(kamera.zy, etage(ich, y), 3.5, dt);
      kamera.x = damp(kamera.x, kamera.zx, 3.5, dt);
      kamera.y = damp(kamera.y, kamera.zy, 3.5, dt);
      schau(out, kamera.x, kamera.y + hoch, BAND + weit, kamera.x, kamera.y + hoch - 0.3, BAND);
    } else {
      const [hx, hy, hz] = k.halt!;
      schau(out, hx + STERN, hy + 1, b.hoch() ? VORN_HOCH : VORN, hx + STERN, hy + 0.55, hz);
    }
    if (tippen) {
      // Ausgepackt sitzt es neben der Tür.
      const c = Math.cos(h.ry), n = Math.sin(h.ry), ziel = da ? { x, y: y + (ich.state === 'werk' ? 0.2 : 0.45), z } : { x: h.door[0] - c * 0.42 + n * 0.75, y: h.y + 0.3, z: h.door[1] + n * 0.42 + c * 0.75 };
      out.rat = 'Tipp auf dein Geschenk.';
      out.ziel = ziel;
      out.tipp = () => funkeln(b, ziel);
    }
    out.veil = Math.max(lid, zu ? clamp((w.time - zu) / ZU) : 1 - clamp((w.time - seit - DUNKEL) / AUF));
    return out;
  };
}
