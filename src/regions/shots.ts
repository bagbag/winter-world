import * as THREE from 'three';
import type { Ref, ThingId } from '../contract.ts';
import { lerp } from '../core/math.ts';
import type { Person } from '../sim/people.ts';
import type { OfferId } from '../sim/visit.ts';
import type { World } from '../sim/world.ts';

export type V = readonly [number, number, number];
export type Shot = {
  id: string; dur: number;
  /** Gewicht nach Lage der Dinge; 0 = gerade nicht drehen. Wo nichts geschieht oder leuchtet, gehört eine 0 hin: Ein kleines Gewicht gewinnt trotzdem, wenn eine Gegend sonst nichts hat. */
  want: (w: World) => number;
  frame: (u: number, w: World, pos: THREE.Vector3, look: THREE.Vector3) => void;
  /** Eigener Weg fürs Hochformat, wenn dort sonst etwas davorsteht oder das Bild leer wäre. Gemeint ist derselbe Ort. */
  hochkant?: Shot['frame'];
  /** Bilder vor derselben Kulisse sehen einander ähnlich: höchstens zwei davon je Besuch in der Gegend. */
  kulisse?: string;
  /** Kamera darf unter Dächern und Bäumen bleiben */
  free?: boolean; ap?: number;
  /** Ein Fernbild, das immer geht. Bei „Weniger Bewegung“ und nach einem Schnitt in eine Gegend beginnt sie damit, der gewöhnliche Rundgang lässt es aus. Sein Weg liegt in freier Luft (wie bei `free`). */
  auftakt?: true;
  /** Wovon die Bildunterschrift spricht. null: von nichts Einzelnem. Ohne Angabe gilt der Ort in Bildmitte. */
  about?: Ref | null;
  /** So viele Sekunden macht sie Pause, ehe sie wiederkommt. */
  pause?: number;
  /** Eignet sich als erster Blick, hinter dem Startbild. 1: auf dem Markt, 2: anderswo bei der Arbeit, beide nur, wenn wirklich jemand nah im Bild ist, 3: Tiere, die auch wach sind, wenn alle schlafen. Die kleinste Zahl, bei der gerade etwas geht, kommt dran. */
  erste?: 1 | 2 | 3;
  /** Ist noch da, weswegen die Kamera kommt? Ist es bei der Landung schon fort, geht es gleich weiter, sonst endet die Einstellung früher. */
  alive?: (w: World) => boolean;
  /** Seltenes: So viele Sekunden ist es noch zu sehen. Dafür verlässt der Rundgang, was er gerade zeigt, wenn der Flug dorthin noch lohnt. */
  noch?: (w: World) => number;
  /** Seltenes, das erst in so vielen Sekunden beginnt. Eher landet die Kamera nicht: Vorher steht sie vor einem leeren Platz. */
  bald?: (w: World) => number;
  /** Seltenes, das auf die Kamera warten kann: Gerufen in jedem Bild, solange sie noch hinwill, mit den Sekunden, nach denen sie nach dem laufenden oder dem nächsten Halt bei ihm landete und bis wann sie es höchstens hinauszögern kann. false: Es wartet gerade nicht. */
  warte?: (w: World, an: number, spät: number) => boolean;
  /** Bittet die Hauptfigur, noch so viele Sekunden zu bleiben: Die Kamera ist zu ihr unterwegs. */
  halte?: (w: World, sekunden: number) => void;
  /** Nur bei „Weniger Bewegung“ (true) oder nur sonst (false) */
  still?: boolean;
  /** Kurz nach der Landung antwortet dieses Ding von selbst, wie auf einen Tipp, ohne Zahl einmal, und wenn die Zeit reicht, danach noch einmal. Nichts, was schläft. So lebt auch ein Ort, an dem nachts niemand ist, und Kinder sehen, was sich antippen lässt. */
  zeigt?: readonly [ding: ThingId, mal?: number];
};
/** Nur die Kamera, für Blicke, die auch der erzählte Film benutzt (src/folge) */
export type Blick = Pick<Shot, 'frame' | 'free' | 'ap'> & { /** Öffnungswinkel in Grad, quer und hochkant. Ohne Angabe wie die freie Kamera, 5 und 7 wie durch ein Fernrohr. */ readonly fov?: readonly [quer: number, hochkant: number]; /** Im Wagen, in dem Herr Eilig sitzt (besideWindow): Er ist dann von innen eingerichtet. */ readonly innen?: true; /** Eigener Standort, wenn hochkant sonst Wichtiges aus dem Bild fiele. Ohne Angabe rückt die Hauptfigur in die Mitte. */ readonly hochkant?: Shot['frame'] };
/** Gewicht allein oder dazu, wie lange die Hauptfigur zu sehen ist */
type When = Shot['want'] | Pick<Shot, 'want' | 'alive' | 'noch' | 'halte'>;
const wann = (w: When): Pick<Shot, 'want' | 'alive' | 'noch' | 'halte'> => (typeof w === 'function' ? { want: w } : w);
const mix = (out: THREE.Vector3, a: V, b: V, t: number) => out.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
/** Kamera fährt von a nach b, der Blick von la nach lb. */
export const fahrt = (a: V, b: V, la: V, lb: V): Shot['frame'] => (u, _, p, l) => {
  const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
  mix(p, a, b, e);
  mix(l, la, lb, e);
};
export const dolly = (id: string, dur: number, a: V, b: V, la: V, lb: V, want: When, extra: Partial<Shot> = {}): Shot => ({ id, dur, ...wann(want), ...extra, frame: fahrt(a, b, la, lb) });
/** Kamera kreist im Abstand r um c, Höhe von h0 nach h1, Winkel von a0 nach a1. */
export const orbit = (id: string, dur: number, c: V, r: number, h0: number, h1: number, a0: number, a1: number, want: When, extra: Partial<Shot> = {}): Shot => ({
  id, dur, ...wann(want), ...extra,
  frame: (u, _, p, l) => {
    const a = lerp(a0, a1, u);
    p.set(c[0] + Math.sin(a) * r, c[1] + lerp(h0, h1, u), c[2] + Math.cos(a) * r);
    l.set(...c);
  },
});
/** Bleibt an jemandem, der bei seiner Arbeit herumgeht oder klettert. a und b sind Standorte von seinen Füßen aus. */
export const folge = (id: string, dur: number, offer: OfferId, a: V, b: V, k: number, extra: Partial<Shot> = {}): Shot => {
  const at = new THREE.Vector3();
  return {
    id, dur, ...nurMit(offer, k), ...extra,
    frame: (u, w, p, l) => {
      const [who] = dabei(w, offer);
      if (who) at.set(who.x, who.y, who.z);
      mix(p, a, b, u);
      p.add(at);
      l.copy(at);
      l.y += 0.9;
    },
  };
};
/** Uhrzeit zwischen a und b, auch über Mitternacht */
export const between = (w: World, a: number, b: number): boolean => (a < b ? w.hour >= a && w.hour < b : w.hour >= a || w.hour < b);

/** Punkte eines Bauwerks auf dem Tisch: quer, hoch und nach vorn von seinem Fuß aus */
export const an = (o: { readonly x: number; readonly y?: number; readonly z: number; readonly ry?: number }, y = o.y ?? 0) => (u: number, h: number, v: number): V => {
  const c = Math.cos(o.ry ?? 0), s = Math.sin(o.ry ?? 0);
  return [o.x + u * c + v * s, y + h, o.z - u * s + v * c];
};
/** Seltenes, das noch `noch` Sekunden zu sehen ist. Geschieht mehreres zugleich, gewinnt das größere `k`. */
export const selten = (k: number, noch: (w: World) => number): Pick<Shot, 'want' | 'alive' | 'noch'> => ({ want: (w) => (noch(w) > 0 ? k : 0), alive: (w) => noch(w) > 0, noch });
/** So lange dauern der längste Flug und das Bild danach, in s. Wer früher gehen muss, für den lohnt der Weg nicht. */
const ANFLUG = 38;
/** Wer an einem Angebot gerade seinen Platz hat, dort ist und noch so viele Sekunden bleiben kann. Wer schon geht, zählt nicht mehr. Leer auch, solange hier niemand lebt. */
export const dabei = (w: World, id: OfferId, noch = 0): readonly Person[] => (w.people.visits.rooms.has(id) ? w.people.visits.at(id).filter((p) => p.visible && w.people.visits.rest(p) > noch) : []);
type Leute = (w: World, noch?: number) => readonly Person[];
type Wenn = (w: World) => boolean;
const immer: Wenn = () => true;
/**
 * Nur solange die Leute da sind, die `wer` nennt: Losgeflogen wird nur, wenn sie bis nach der Landung bleiben können, und dann bittet die Kamera sie darum, auch wenn ihr Tagesplan schon weiter will.
 * `auch` muss gelten, solange das Bild läuft, `los` nur beim Losfliegen. Dorthin gehören Uhrzeiten, etwa wann jemand zu einem Gang aufbricht, und zwar eine Stunde früher: So lange dauern Flug und Halt.
 */
export const solange = (wer: Leute, k: number, auch = immer, los = immer): Pick<Shot, 'want' | 'alive' | 'halte'> => ({
  want: (w) => (auch(w) && los(w) && wer(w, ANFLUG).length ? k : 0),
  alive: (w) => auch(w) && wer(w).length > 0,
  halte: (w, sekunden) => { for (const p of wer(w)) w.people.visits.bleib(p, sekunden, true); },
});
/** Ist jemand vom Angebot jetzt an dieser Stelle? Wer bei seiner Arbeit herumkommt, ist oft anderswo. */
export const dort = (id: OfferId, x: number, z: number, r: number): Wenn => (w) => dabei(w, id).some((p) => Math.hypot(p.x - x, p.z - z) < r);
/** Für Einstellungen, die von einer Arbeit erzählen */
export const nurMit = (id: OfferId, k: number, auch?: Wenn, los?: Wenn): Pick<Shot, 'want' | 'alive' | 'halte'> => solange((w, noch) => dabei(w, id, noch), k, auch, los);
/** Steht, sitzt oder arbeitet bei dieser Stelle gerade jemand? Wer nur vorbeigeht, ist bei der Landung fort. */
export const jemand = (w: World, x: number, z: number, r: number): boolean => w.people.list.some((p) => p.visible && p.pose !== 'geh' && Math.hypot(p.x - x, p.z - z) < r);
/** Für Orte, an denen verschiedene Leute etwas tun. Es zählt nur, wer dort seinen Platz hat, und beim Losfliegen nur, wer nicht gerade geht. */
export const nurBei = (x: number, z: number, r: number, k: number, auch?: Wenn, los?: Wenn): Pick<Shot, 'want' | 'alive' | 'halte'> =>
  solange((w, noch = 0) => w.people.list.filter((p) => p.visible && (!noch || p.pose !== 'geh') && Math.hypot(p.x - x, p.z - z) < r && w.people.visits.rest(p) > noch), k, auch, los);
