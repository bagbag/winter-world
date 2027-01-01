import type { BoardPicture, Happening, Later, Look, Order, PersonId, Prefs, Ref, Seat, Sign, SoundPort, StoryId, Target, UiHost, ViewPort, WorldPort } from '../contract.ts';
import type { IconName } from './icons.ts';
import type { Memory } from './memory.ts';

export type PanelName = 'uhr' | 'karte' | 'heft' | 'pult' | 'spiel';
export type Notice = {
  text: string; title?: string; icon?: IconName; sec?: number;
  /** Knopf „Hinreisen“ dazu */
  go?: Ref | Happening;
  /** Nur Antworten auf eigene Eingaben werden angesagt. */
  quiet?: boolean;
  /** Bleibt stehen, wenn dabei jemand ausgewählt wird: der Satz hinter einer Kalendertür. */
  stays?: boolean;
};
/** Was die einzelnen Flächen voneinander brauchen. Zusammengesetzt wird in mount.ts. */
export interface Ui {
  readonly world: WorldPort; readonly view: ViewPort; readonly sound: SoundPort; readonly memory: Memory;
  /** Was die Fahrkarte zeigt */
  readonly sel: Ref | null; readonly also: readonly Ref[];
  readonly panel: PanelName | null;
  readonly calm: boolean;
  readonly credits: UiHost['credits']; readonly grafik: UiHost['grafik'];
  /** Etwas Neues im Heft */
  readonly news: boolean;
  open(p: PanelName | null, focus?: 'suche'): void;
  say(n: Notice): void;
  prefs(p: Partial<Omit<Prefs, 'v'>>): void;
  setSound(on: boolean): void;
  /** Vollbild an oder aus. Fehlt, wo der Browser es nicht hergibt. */
  readonly vollbild: (() => void) | undefined;
  /** Fehlt, solange es nur eine Sprache gibt */
  readonly language: ((l: Prefs['sprache']) => void) | undefined;
  photo(motiv?: boolean): void;
  /** Kachel „Film“: zeigt die Geschichten zur Wahl. */
  film(): void;
  /** Kachel „Tour“ und Leertaste: Die Kamera fliegt von allein durch die Welt, oder sie hält an. */
  rundgang(): void;
  hide(): void;
  surprise(): void;
  readPaper(): void;
  /** Bringt auf diesen Platz und stellt dafür nötigenfalls die Uhr. Der einzige Weg dorthin, für Tafel, Karte und Fahrkarte. */
  play(s: Seat & { readonly picture?: BoardPicture }): void;
  /** Welches Bild der Spieltafel gerade gespielt wird */
  readonly spielt: BoardPicture | 'foto' | null;
  /** Das nächste Bild der Tafel, ohne Umweg über sie */
  weiter(): void;
  /** Zu jemandem wechseln: wer begleitet, begleitet weiter, sonst Reise mit Fahrkarte */
  visit(r: Ref): void;
  reveal(): void;
}
export interface Panel {
  readonly el: HTMLElement;
  /** Viermal je Sekunde, nur solange offen */
  tick(): void;
  opened(): void;
}

export const clockText = (hour: number): string => {
  const m = Math.floor(hour * 60 + 1e-6) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
/** Wann ein Platz geht, kurz genug für einen Knopf */
export const openFrom = (l: Later): string => ('hour' in l ? `ab ${Math.round(l.hour)} Uhr` : 'gleich wieder');
/** Setzt auf diesen Platz und stellt dafür nötigenfalls die Uhr. Gibt zurück, wohin es wirklich ging: Zur neuen Stunde kann noch etwas anderes fehlen. */
export function takeSeat(world: WorldPort, view: ViewPort, s: Seat): Seat {
  const { order, later } = s;
  let now = s;
  // Eine Überraschung stellt die Uhr selbst: Sie weiß, was dabei noch läuft.
  if (later && 'hour' in later && order.kind !== 'überraschung') {
    world.ask({ kind: 'stunde', hour: later.hour });
    if (order.kind === 'mitfahren') {
      // Am Gleis und im Ballon kennt nur das Fahrzeug den Platz. Sonst gilt der Platz selbst, `train` ist nur, was auf der Karte steht.
      const { train } = order, platz = view.seat(order.on as Ref);
      now = platz ? { ...platz, order: train && platz.order.kind === 'mitfahren' ? { ...platz.order, train } : platz.order } : (train && view.seat(train as Ref)) || s;
    }
  }
  view.order(now.order);
  return now;
}
/** Die Reise zu etwas, das gerade geschieht. Ist es inzwischen vorbei, startet sie es nicht noch einmal. */
export const dorthin = (view: ViewPort, q: Happening): Order => (q.zeigt && view.board().some((e) => e.picture === q.zeigt && e.läuft) ? { kind: 'überraschung', was: q.zeigt } : { kind: 'reisen', to: q.at });
export const isPerson = (r: Target | null): r is PersonId => !!r?.startsWith('person:');
export type Face = { ref: Ref; name: string; now: string; picture: Look | Sign };
/** Name, Bild und Augenblick zu einer Kennung. `null`, wenn es sie nicht mehr gibt. */
export function face(w: WorldPort, r: Ref): Face | null {
  if (r.startsWith('person:')) {
    const p = w.person(r as PersonId);
    return p && { ref: r, name: p.name, now: p.now, picture: p.look };
  }
  if (r.startsWith('fahrzeug:')) {
    const v = w.vehicle(r as `fahrzeug:${string}`);
    return v && { ref: r, name: v.name, now: v.now, picture: v.sign };
  }
  const q = w.atlas.places.find((p) => p.id === r) ?? w.atlas.regions.find((p) => p.id === r) ?? w.atlas.things.find((p) => p.id === r);
  return q ? { ref: r, name: q.name, now: 'text' in q ? q.text : '', picture: q.sign } : null;
}
export const WEATHER = [['auto', 'Wechselhaft', 'wechselhaft'], ['klar', 'Klar', 'klar'], ['wolken', 'Wolken', 'wolken'], ['schnee', 'Schnee', 'schnee'], ['sturm', 'Sturm', 'sturm'], ['nebel', 'Nebel', 'nebel']] as const;
/** Fäden, die man lesen darf: jemand darin wurde gesehen oder davon wurde gelesen. */
export function openStories(ui: Ui) {
  const b = ui.memory.book, seen = new Set<Ref>([...b.known, ...b.recent, ...b.finds.map((f) => f.ref)]);
  return ui.world.stories().filter((s) => s.beats.length && (b.met.includes(s.id) || s.who.some((r) => seen.has(r))));
}
export const meet = (ui: Ui, id: StoryId | null): boolean => id !== null && ui.memory.add('met', id);
