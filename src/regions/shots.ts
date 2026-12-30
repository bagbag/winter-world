import * as THREE from 'three';
import type { Ref } from '../contract.ts';
import { lerp } from '../core/math.ts';
import type { Person } from '../sim/people.ts';
import type { OfferId } from '../sim/visit.ts';
import type { World } from '../sim/world.ts';

export type V = readonly [number, number, number];
export type Shot = {
  id: string; dur: number;
  /** Gewicht nach Lage der Dinge; 0 = gerade nicht drehen */
  want: (w: World) => number;
  frame: (u: number, w: World, pos: THREE.Vector3, look: THREE.Vector3) => void;
  /** Kamera darf unter Dächern und Bäumen bleiben */
  free?: boolean; ap?: number;
  /** Damit beginnt der Film eine Gegend: ein Fernbild, das immer geht. Sein Weg liegt in freier Luft (wie bei `free`), weil die Kamera dorthin fliegt. */
  auftakt?: true;
  /** Wovon die Bildunterschrift spricht. null: von nichts Einzelnem. Ohne Angabe gilt der Ort in Bildmitte. */
  about?: Ref | null;
  /** So viele Sekunden macht sie Pause, ehe sie wiederkommt. */
  pause?: number;
  /** Eignet sich als erster Blick: nah, mit jemandem, der etwas tut */
  erste?: true;
  /** Ist die Hauptfigur noch im Bild? Sonst endet die Einstellung früher. */
  alive?: (w: World) => boolean;
  /** Seltenes: So viele Sekunden ist es noch zu sehen. Dafür verlässt der Rundgang, was er gerade zeigt, wenn der Flug dorthin noch lohnt. */
  noch?: (w: World) => number;
  /** Bittet die Hauptfigur, noch so viele Sekunden zu bleiben: Die Kamera ist zu ihr unterwegs. */
  halte?: (w: World, sekunden: number) => void;
  /** Nur bei „Weniger Bewegung“ (true) oder nur sonst (false) */
  still?: boolean;
  /** So schnell ist die Hauptfigur selbst, wenn die Kamera bei ihr ankommt, in Einheiten je s. Der Flug zu ihr lässt sich dafür Zeit. */
  flott?: (w: World) => number;
};
/** Nur die Kamera, für Blicke, die auch der erzählte Film benutzt (src/folge) */
export type Blick = Pick<Shot, 'frame' | 'free' | 'ap'> & { /** Öffnungswinkel in Grad, quer und hochkant. Ohne Angabe wie die freie Kamera, 5 und 7 wie durch ein Fernrohr. */ readonly fov?: readonly [quer: number, hochkant: number]; /** Im Wagen, in dem Herr Eilig sitzt (besideWindow): Er ist dann von innen eingerichtet. */ readonly innen?: true; /** Eigener Standort, wenn hochkant sonst Wichtiges aus dem Bild fiele. Ohne Angabe rückt die Hauptfigur in die Mitte. */ readonly hochkant?: Shot['frame'] };
/** Gewicht allein oder dazu, wie lange die Hauptfigur zu sehen ist */
type When = Shot['want'] | Pick<Shot, 'want' | 'alive' | 'noch' | 'halte'>;
const wann = (w: When): Pick<Shot, 'want' | 'alive' | 'noch' | 'halte'> => (typeof w === 'function' ? { want: w } : w);
const mix = (out: THREE.Vector3, a: V, b: V, t: number) => out.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
/** Kamera fährt von a nach b, der Blick von la nach lb. */
export const dolly = (id: string, dur: number, a: V, b: V, la: V, lb: V, want: When, extra: Partial<Shot> = {}): Shot => ({
  id, dur, ...wann(want), ...extra,
  frame: (u, _, p, l) => {
    const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
    mix(p, a, b, e);
    mix(l, la, lb, e);
  },
});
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
/** Wer an einem Angebot gerade seinen Platz hat und dort ist. Leer auch, solange hier niemand lebt. */
export const dabei = (w: World, id: OfferId): readonly Person[] => (w.people.visits.rooms.has(id) ? w.people.visits.at(id).filter((p) => p.visible) : []);
/** Bittet alle an einem Angebot, noch zu bleiben, auch wenn ihr Tagesplan schon weiter will. */
export const bleibt = (id: OfferId) => (w: World, sekunden: number): void => { for (const p of dabei(w, id)) w.people.visits.bleib(p, sekunden, true); };
/** Nur solange dort jemand ist: `want`, `alive` und `halte` für Einstellungen, die von einer Arbeit erzählen */
export const nurMit = (id: OfferId, k: number, auch: (w: World) => boolean = () => true): Pick<Shot, 'want' | 'alive' | 'halte'> => {
  const da = (w: World) => dabei(w, id).length > 0 && auch(w);
  return { want: (w) => (da(w) ? k : 0), alive: da, halte: bleibt(id) };
};
