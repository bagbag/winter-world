import { clamp, makeRng, smooth } from '../core/math.ts';
import { BESUCH } from '../regions/klemmenau/katzenwarte/haltungen.ts';
import { TREE } from '../world/layout.ts';
import { besuchsart } from './stories/katze.ts';
import type { World } from './world.ts';

export type EventName = 'katze' | 'polarlicht' | 'sternschnuppe' | 'feuerwerk' | 'schlitten' | 'laternen' | 'stromausfall' | 'schneesturm' | 'nebel';
const DUR: Record<string, number> = { polarlicht: 75, sternschnuppe: 2.6, feuerwerk: 32, schlitten: 26 };

/** Seltene Momente. Jeder hat eine Laufzeit in Sekunden; die Ansicht liest nur `t`. */
export class Events {
  readonly w: World;
  /** Laufzeit in Sekunden oder -1 */
  t: Record<string, number> = { katze: -1, polarlicht: -1, sternschnuppe: -1, feuerwerk: -1, schlitten: -1 };
  procession = false;
  /** false: Von selbst geschieht nichts, nur was `trigger` auslöst. */
  auto = true;
  private due: Record<string, number>;
  private rng = makeRng(99);
  private last = -1;

  constructor(w: World) {
    this.w = w;
    this.due = { katze: 250, polarlicht: 330, sternschnuppe: 40, schlitten: 700 };
  }
  /** Ohne die Katze: Wie lange sie bleibt, steht in ihrem Ablauf. */
  static duration(n: string): number {
    return DUR[n]!;
  }
  get aurora(): number {
    const t = this.t.polarlicht!;
    return t < 0 ? 0 : smooth(0, 10, t) * (1 - smooth(DUR.polarlicht! - 14, DUR.polarlicht!, t));
  }
  /** Leuchten unter dem Eis: nur tief in der Nacht. */
  get deep(): number {
    const h = this.w.hour;
    return smooth(0.6, 1.4, h) * (1 - smooth(4, 4.8, h));
  }

  trigger(n: EventName): boolean {
    const w = this.w;
    if (n === 'stromausfall') return w.power.blackout();
    if (n === 'schneesturm') {
      w.weather.set('sturm', 60);
      return true;
    }
    if (n === 'nebel') {
      w.weather.set('nebel', 70);
      return true;
    }
    if (n === 'laternen') {
      if (this.procession) return false;
      this.procession = true;
      w.chronicle.log('laternen', 'Laternenumzug um den Markt. Singfreude hoch, Tonhöhe Ansichtssache.', 5);
      return true;
    }
    if (this.t[n]! >= 0) return false;
    this.t[n] = 0;
    const say: Partial<Record<EventName, [string, number]>> = {
      katze: ['Eine Katze von der Größe eines Rathauses schaute über den Tellerrand. Sie blinzelte. Wir auch.', 9],
      polarlicht: ['Polarlicht über dem Tisch. Der Pfarrer spricht von einem Wunder, der Modellbauklub von LEDs.', 6],
      sternschnuppe: ['Sternschnuppe gesichtet. Achtzehn Wünsche, elf davon Schokolade.', 2],
      feuerwerk: ['Feuerwerk über dem Markt. Hund Bruno verbrachte es unter dem Sofa.', 6],
      schlitten: ['Unbekanntes Gefährt mit Glöckchen überfliegt die Stadt ohne Genehmigung. Die Behörden winken.', 8],
    };
    const s = say[n];
    if (s) w.chronicle.log(n, s[0], s[1]);
    w.emit(n, 0);
    return true;
  }

  step(dt: number): void {
    const w = this.w, cat = BESUCH[besuchsart(w)];
    for (const n of Object.keys(this.t)) {
      if (this.t[n]! < 0) continue;
      const before = this.t[n]!;
      this.t[n] = before + dt;
      if (n === 'katze' && before < cat.schreck && this.t[n]! >= cat.schreck && w.power.blackout())
        w.chronicle.log('strom', 'Stromausfall! Am Schaltpult wurden Abdrücke gefunden. Vier Zehen, sehr weich.', 8);
      if (this.t[n]! > (n === 'katze' ? cat.dauer : DUR[n]!)) this.t[n] = -1;
    }
    const night = w.daylight < 0.08;
    if (this.auto) for (const n of Object.keys(this.due)) {
      this.due[n]! -= dt;
      const ok = n === 'katze' ? w.hour > 17 && w.hour < 22 : n === 'schlitten' ? w.hour > 22.5 || w.hour < 1 : night && w.weather.cloud < 0.4;
      if (this.due[n]! <= 0 && ok) {
        this.trigger(n as EventName);
        this.due[n] = { katze: 900, polarlicht: 600, sternschnuppe: 60, schlitten: 1300 }[n]! * this.rng.range(0.8, 1.4);
      }
    }
    const h = Math.floor(w.hour);
    if (h !== this.last) {
      if (this.last >= 0) {
        w.emit('stunde', h);
        if (h === 17 && w.day % 2 === 0 && this.auto) this.trigger('laternen');
        if (h === 21 && w.parcels.complete) {
          w.chronicle.log('bescherung', 'Alle Päckchen sind da! In jedem Fenster steht ein leuchtender Baum.', 10);
          if (this.auto) this.trigger('feuerwerk');
        }
        if (h === 5 && w.parcels.complete) w.parcels.newRound();
      }
      this.last = h;
    }
  }

  /** Flugbahn des Schlittens, u ∈ [0,1] */
  static sleigh(u: number): { x: number; y: number; z: number } {
    const a = -2.7 + u * 4.6;
    return { x: TREE[0] + 6 + Math.cos(a) * 105 * (1 - 0.25 * Math.sin(u * Math.PI)), y: 34 + Math.sin(u * Math.PI) * 14 + Math.sin(u * 19) * 0.8, z: -8 + Math.sin(a) * 58 };
  }
  /** Heißluftballon: tagsüber eine große, ruhige Runde. */
  static balloon(hour: number): { x: number; y: number; z: number; on: number } {
    const u = clamp((hour - 8.2) / 8.6);
    const lift = smooth(0, 0.12, u) * (1 - smooth(0.88, 1, u));
    const a = 2.5 + u * Math.PI * 2;
    return { x: -52 + Math.cos(a) * 46, y: 1.2 + lift * (23 + Math.sin(u * 14) * 2.5), z: 8 + Math.sin(a) * 40, on: hour > 8 && hour < 17 ? 1 : 0 };
  }
}
