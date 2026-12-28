import { clamp, damp } from '../../core/math.ts';
import { paketblick, type Blick } from '../../regions/stadt/werkstatt/paketblick.ts';
import { BELT_LEN, type Parcel, type ParcelState } from '../../sim/parcels.ts';
import { FARBEN } from '../../sim/wunsch.ts';
import { LEGS, legNo, stationTime, type ToyKind } from '../../sim/workshop.ts';
import type { World } from '../../sim/world.ts';
import { houses } from '../../world/layout.ts';
import type { Eye, Source } from '../cabin/types.ts';
import { Neben } from './neben.ts';
import { schau, type Bühne } from './quelle.ts';

/*
 * Ein Geschenk sein, vom Brief bis zur Haustür. Es ist immer dasselbe, und seine Kapitel kommen in der Reihenfolge der Fabrik.
 * In echt dauert das über fünf Minuten. Darum läuft die Welt zwischen zwei Kapiteln hinter dem Schleier vor (`Bühne.eile`),
 * die Uhr steht dabei. Zu sehen sind gut anderthalb Minuten.
 */
type Kapitel = {
  /** innen: Augen im Karton. vorn: durch die offene Vorderseite der Fabrik. draußen: daneben her */
  readonly blick: 'innen' | 'vorn' | 'draußen';
  readonly ab: (w: World, p: Parcel) => boolean;
  readonly bis: (w: World, p: Parcel) => boolean;
  /** Länger bleibt man nicht, auch wenn sich etwas staut. */
  readonly dauer: number;
};
const STATIONEN: readonly ParcelState[] = ['werk', 'band', 'waggon', 'halle', 'wagen', 'talstation', 'getragen', 'haustür', 'drinnen'];
/** Schon weiter als dieser Zustand */
const hinter = (p: Parcel, s: ParcelState): boolean => STATIONEN.indexOf(p.state) > STATIONEN.indexOf(s);
/** Auf einem Abschnitt der Fabrik: ab `vor` Einheiten vor seinem Ende, bis die Station so weit ist oder er verlassen wird */
const am = (id: string, blick: 'innen' | 'vorn', vor: number, u = 0.95, dauer = 13): Kapitel => {
  const n = legNo(id), weiter = (p: Parcel): boolean => p.state !== 'werk' || p.leg > n;
  return { blick, dauer, ab: (_, p) => weiter(p) || (p.leg === n && p.d >= LEGS[n]!.track.len - vor), bis: (_, p) => weiter(p) || (p.leg === n && p.u >= u) };
};
/** Wo dieses Spielzeug entsteht: die Station, an der am längsten daran gebaut wird */
const bau = (k: ToyKind): string => ['c1', 'c2', 'c3', 'c5', 'c6'].reduce((a, b) => (zeit(b, k) > zeit(a, k) ? b : a));
const zeit = (id: string, k: ToyKind): number => stationTime(LEGS[legNo(id)]!.station!, k);
/** Ein Stück des Bands draußen, bevor es an der Rampe wartet */
const RAMPE = BELT_LEN - 13;
/** So lange bleibt man an der Haustür: Das Kind kommt heraus und freut sich. */
const FREUDE = 10;

/**
 * Alle Kapitel, in der Reihenfolge des Wegs: Wunsch gelesen, gezeichnet, hinunter, gebaut, angemalt, geprüft, eingepackt, Schleife,
 * hinaus, mit dem Zug, vor die Tür. Die Wendelrutsche fehlt, sie dreht sich zu schnell. Beim Einpacken schaut man von außen zu, sonst führe der Stempel durch die Kamera.
 * Bei weniger Bewegung steht die Kamera vor den Stationen, und die Rutsche fehlt.
 */
const reise = (k: ToyKind, ruhig: boolean): readonly Kapitel[] => (ruhig ? [...['d1', 'd2', bau(k), 'c8', 'a1', 'a2', 'a3'].map((id) => am(id, 'vorn', 0.6, 0.95, 9)), ...draußen(true)] : [
  am('d1', 'innen', 4, 0.9), am('d2', 'innen', 2.5, 0.9),
  // Teddy und Drachen schweben am Ballon hinunter, was aus Holz ist, rutscht.
  zeit('c5', k) ? { ...am('ballon', 'vorn', 99), dauer: 5 } : { ...am('rutsche2', 'innen', 99), bis: (_, p) => p.state !== 'werk' || p.leg > legNo('rutsche2') || p.d >= 10.5, dauer: 6 },
  am(bau(k), 'vorn', 1.2, 0.98, 9), am('c8', 'innen', 3.5, 0.9, 11), am('a1', 'innen', 5, 0.55, 14), am('a2', 'vorn', 99, 0.98, 8), am('a3', 'innen', 99, 0.95, 9), ...draußen(false),
]);
const draußen = (ruhig: boolean): readonly Kapitel[] => [
  { blick: 'draußen', dauer: 8, ab: (_, p) => hinter(p, 'band') || (p.state === 'band' && p.belt >= RAMPE), bis: (_, p) => hinter(p, 'band') || p.belt >= BELT_LEN - 0.5 },
  // Bei weniger Bewegung steht der Zug noch, wenn man ihn sieht.
  { blick: 'draußen', dauer: ruhig ? 5 : 9, ab: (w, p) => hinter(p, 'waggon') || (p.state === 'waggon' && (ruhig || w.rail.trains[1]!.v > 1.5)), bis: (_, p) => hinter(p, 'waggon') },
  { blick: 'draußen', dauer: FREUDE + 4, ab: (_, p) => hinter(p, 'talstation'), bis: () => false },
];
const ZU = 0.35, DUNKEL = 0.08, AUF = 0.4;
/** Kommt es so lange nicht weiter, etwa ohne Strom, ist Schluss. */
const GEDULD = 15;
/** So schnell dreht sich der Blick höchstens, in Bogenmaß je Sekunde. Auf Rutschen und in Ecken kehrt die Bahn schlagartig um. */
const DREHUNG = 0.6;

/** Augen im Karton: Sie folgen ihm genau, nur ihr Abstand davon und der Blick folgen weich. */
function sitz() {
  const blick: Blick = { at: [0, 0, 0], to: [0, 0, 0] }, sanft = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, dreh: 0 };
  let frisch = true;
  return {
    neu: () => void (frisch = true),
    folge(w: World, p: Parcel, out: Eye, dt: number): void {
      const [x, y, z] = w.workshop.position(p);
      if (!paketblick(w, p, blick)) return;
      schau(out, ...blick.at, ...blick.to);
      const ziel = { x: out.x - x, y: out.y - y, z: out.z - z };
      if (frisch) Object.assign(sanft, ziel, { heading: out.heading, pitch: out.pitch, dreh: 0 });
      frisch = false;
      for (const k of ['x', 'y', 'z'] as const) sanft[k] = damp(sanft[k], ziel[k], 3, dt);
      sanft.pitch = damp(sanft.pitch, out.pitch, 2, dt);
      const rest = Math.atan2(Math.sin(out.heading - sanft.heading), Math.cos(out.heading - sanft.heading));
      sanft.dreh = damp(sanft.dreh, clamp(rest * 1.6, -DREHUNG, DREHUNG), 4, dt);
      sanft.heading += sanft.dreh * dt;
      Object.assign(out, { x: x + sanft.x, y: y + sanft.y, z: z + sanft.z, heading: sanft.heading, pitch: sanft.pitch });
    },
  };
}
const LOOK = { side: 0.9, up: 0.4, down: 0.35 }, AFTER = { x: -88, y: 3.5, z: 68, yaw: 0, pitch: 0.2, dist: 34 };
/** Knapp hinter den Pfosten der offenen Vorderseite. Davor zöge jeder von ihnen durchs Bild. */
const VORN = 74.35;
const DRAUSSEN = { weit: 4.2, hoch: 1.5 } as const;
/** Jede Reise ein anderes Spielzeug in einer anderen Farbe */
const FOLGE: readonly ToyKind[] = ['pferd', 'teddy', 'kreisel', 'drachen', 'bahn', 'haus', 'steine'];
let reisen = 0;

export function imPaket(b: Bühne): Source {
  const platz = sitz(), kamera = { x: 0, y: 0 };
  let p: Parcel | null = null, plan: readonly Kapitel[] = [], nr = 0, offen = false, seit = 0, zu = 0, zuletzt = -1, neben = new Neben(), daheim = 0, danach: NonNullable<Eye['after']> = AFTER;
  return (w, out) => {
    const { wunsch } = w.workshop, dt = zuletzt < 0 ? 0 : clamp(w.time - zuletzt, 0, 0.1), ruhig = b.calm();
    if (zuletzt < 0) seit = w.time;
    zuletzt = w.time;
    out.look = LOOK;
    out.after = danach;
    out.veil = 1;
    if (!p) {
      // Das eigene Geschenk vom Wunschrad, wenn seine Reise gerade erst beginnt, sonst ein neues.
      const eigen = wunsch.gift, neu = eigen?.state === 'werk' && eigen.leg <= legNo('d1') && !eigen.u;
      p = neu ? eigen : wunsch.schick(FOLGE[reisen % FOLGE.length]!, FARBEN[(reisen * 3 + 4) % FARBEN.length]!);
      schau(out, -67, 12, 76, -67, 11.5, 70);
      if (p) {
        reisen++;
        plan = reise(p.kind, ruhig);
      } else {
        if (w.time - seit > GEDULD * 4) return null;
        b.eile();
        return out;
      }
    }
    const ich = p, k = plan[nr]!, da = w.parcels.list.includes(ich), h = houses[ich.house]!;
    const [x, y, z] = da ? w.parcels.position(ich) : [h.door[0], h.y + 0.1, h.door[1]];
    if (!offen) {
      const los = (): boolean => k.ab(w, ich) || !w.parcels.list.includes(ich);
      if (!los()) {
        if (w.time - seit > GEDULD * 30) return null;
        b.eile(los);
      }
      if (!los()) return Object.assign(out, { veil: 1 });
      offen = true;
      seit = w.time;
      platz.neu();
      neben = new Neben();
      const [nx, ny] = w.parcels.list.includes(ich) ? w.parcels.position(ich) : [x, y];
      Object.assign(kamera, { x: nx, y: ny });
    }
    if (nr === plan.length - 1 && !daheim && (!da || ich.state === 'haustür')) daheim = w.time;
    const fertig = daheim ? w.time - daheim > FREUDE : k.bis(w, ich) || w.time - seit > k.dauer;
    if (fertig && !zu) zu = w.time;
    if (zu && w.time - zu > ZU + DUNKEL) {
      if (++nr >= plan.length) return null;
      [offen, zu, seit] = [false, 0, w.time];
      return out;
    }
    let lid = 0;
    if (k.blick === 'draußen') {
      // Aufs Band schaut man dem Geschenk entgegen, an der Tür auf die Tür.
      const vorn = ich.state === 'band' ? Math.PI / 2 : nr === plan.length - 1 ? Math.atan2(h.door[0] - h.x, h.door[1] - h.z) : null;
      lid = neben.folge(b, out, { x, y: y + 0.35, z }, vorn, DRAUSSEN.weit, DRAUSSEN.hoch, dt);
      out.after = danach = { x, y: y + 0.6, z, yaw: out.heading + Math.PI, pitch: 0.35, dist: 15 };
    } else if (k.blick === 'innen') {
      platz.folge(w, ich, out, dt);
      b.rider(ich.id);
    } else {
      const k = ruhig ? 0 : 2.5;
      kamera.x = damp(kamera.x, x, k, dt);
      kamera.y = damp(kamera.y, y, k, dt);
      schau(out, kamera.x, kamera.y + 1, VORN, kamera.x, kamera.y + 0.55, z);
    }
    out.veil = Math.max(lid, zu ? clamp((w.time - zu) / ZU) : 1 - clamp((w.time - seit - DUNKEL) / AUF));
    return out;
  };
}
