import { clamp, makeRng, smooth } from '../core/math.ts';
import { BESUCH } from '../regions/klemmenau/katzenwarte/haltungen.ts';
import { AUFTRITTE, type AuftrittName } from '../regions/klemmenau/katzenwarte/auftritte.ts';
import type { XZ } from '../core/path.ts';
import { heightAt } from '../world/layout.ts';
import { besuchsart } from './stories/katze.ts';
import { schauHin } from './griffe.ts';
import { versteckspiel } from './versteck.ts';
import { gangtempo, tritt } from './katzengang.ts';
import { winktNach } from './katzenpublikum.ts';
import { DAUER, FLOSS, type Rakete } from './feuerwerk.ts';
import type { Takt } from './takt.ts';
import { SZENEN, type Szene, type SzenenName } from './szenen.ts';
import type { World } from './world.ts';

export type EventName = 'katze' | 'polarlicht' | 'sternschnuppe' | 'feuerwerk' | 'schlitten' | 'laternen' | 'stromausfall' | 'schneesturm' | 'nebel';
const DUR: Record<string, number> = { polarlicht: 75, sternschnuppe: 2.6, feuerwerk: DAUER };

/** Sekunden, die es Sternschnuppen regnet */
const REGEN = 42;
/** Sekunden, die ein Viertel feiert */
const FEST = 16;

/** So weit weg dreht sich noch jemand nach der Katze um. */
const SEHWEITE = 110;

/** Seltene Momente. Jeder hat eine Laufzeit in Sekunden; die Ansicht liest nur `t`. */
export class Events {
  readonly w: World;
  /** Laufzeit in Sekunden oder -1 */
  t: Record<string, number> = { katze: -1, polarlicht: -1, sternschnuppe: -1, feuerwerk: -1, schlitten: -1 };
  /** Kurzer Auftritt der Katze an einer anderen Tischseite. Nie zugleich mit ihrem Besuch, und ohne Folgen für G9. `ab`: Bis dahin wartet sie noch außer Sicht. */
  auftritt: { readonly was: AuftrittName; t: number; ab?: number } | null = null;
  /** Kleine Schauspiele am Tag, siehe szenen.ts. Jedes für sich, sie stören einander nicht. */
  readonly szenen = new Map<SzenenName, { t: number; ab?: number }>();
  procession = false;
  /** Kleines Feuerwerk über einem Viertel, in dem alle Päckchen da sind */
  fest: { readonly at: XZ; t: number } | null = null;
  /** Raketen, die jemand in dieser Vorführung selbst gestartet hat, siehe `eigene` in feuerwerk.ts */
  readonly eigene: Rakete[] = [];
  /** Sternschnuppenregen: Laufzeit in Sekunden und die wievielte gerade fällt */
  regen: { t: number; n: number } | null = null;
  /** Viertel, die in dieser Runde schon gefeiert haben */
  readonly gefeiert = new Set<number>();
  /** Nur in der eigenen Welt: Er bestimmt, wann Katze, Polarlicht und Laternen kommen. */
  takt: Takt | null = null;
  /** false: Von selbst geschieht nichts, nur was `trigger` auslöst. */
  auto = true;
  private due: Record<string, number>;
  private rng = makeRng(99);
  private last = -1;
  /** Die Bescherung dieser Runde war schon */
  private beschert = false;

  constructor(w: World) {
    this.w = w;
    this.due = { katze: 250, polarlicht: 330, sternschnuppe: 40 };
  }
  /** Ohne die Katze und den Weihnachtsmann: Wie lange sie dauern, steht in ihrem Ablauf. */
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

  /** false: Sie ist gerade woanders. */
  zeigt(was: AuftrittName): boolean {
    if (this.auftritt || this.t.katze! >= 0 || versteckspiel(this.w)) return false;
    this.auftritt = { was, t: 0 };
    this.w.emit('auftritt', 0);
    return true;
  }
  spielt(was: SzenenName): boolean {
    if (this.szenen.has(was)) return false;
    this.szenen.set(was, { t: 0 });
    return true;
  }
  /** Was gerade erst begann, wartet noch so viele Sekunden, bis jemand hinschaut. */
  wartet(was: 'auftritt' | SzenenName, sek: number): void {
    const a = was === 'auftritt' ? this.auftritt : this.szenen.get(was);
    if (a) a.ab = this.w.time + sek;
  }
  regnet(): boolean {
    if (this.regen) return false;
    this.regen = { t: 0, n: 0 };
    this.w.chronicle.log('sternregen', 'Es regnete Sternschnuppen. Den Kindern gingen die Wünsche aus, dem Pfarrer nicht.', 6);
    return true;
  }
  feiert(q: number, at: XZ): boolean {
    if (this.fest || this.t.feuerwerk! >= 0) return false;
    this.fest = { at, t: 0 };
    this.gefeiert.add(q);
    this.w.chronicle.log('viertelfest', 'Ein ganzes Viertel hat seine Päckchen. Es gab ein kleines Feuerwerk und großes Gejohle.', 5);
    this.w.emit('fest', 0);
    return true;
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
    // Der große Besuch geht vor. Eine Katze kann nur an einem Ort sein.
    if (n === 'katze') {
      if (versteckspiel(w)) return false;
      this.auftritt = null;
    }
    this.t[n] = 0;
    if (n === 'schlitten') w.weihnachtsmann.start();
    if (n === 'feuerwerk') this.eigene.length = 0;
    const say: Partial<Record<EventName, [string, number]>> = {
      katze: ['Eine Katze von der Größe eines Rathauses schaute über den Tellerrand. Sie blinzelte. Wir auch.', 9],
      polarlicht: ['Polarlicht über dem Tisch. Der Pfarrer spricht von einem Wunder, der Modellbauklub von LEDs.', 6],
      sternschnuppe: ['Sternschnuppe gesichtet. Achtzehn Wünsche, elf davon Schokolade.', 2],
      feuerwerk: ['Feuerwerk über dem Meer. Hund Bruno verbrachte es unter dem Sofa.', 6],
      schlitten: ['Der Weihnachtsmann holte in der Fabrik Päckchen ab. Er fliegt ohne Genehmigung. Die Behörden winken.', 8],
    };
    const s = say[n];
    if (s) w.chronicle.log(n, s[0], s[1]);
    w.emit(n, 0);
    return true;
  }

  private spielen(dt: number): void {
    for (const [was, s] of this.szenen) {
      if (this.w.time < (s.ab ?? 0)) continue;
      const { dauer, wo, meldung } = SZENEN[was] as Szene, vorher = s.t;
      s.t += dt;
      if (Math.floor(s.t / 2) !== Math.floor(vorher / 2)) schauHin(this.w, wo(s.t, Events.balloon(this.w.hour)), SEHWEITE);
      if (s.t < dauer) continue;
      this.szenen.delete(was);
      this.w.chronicle.log('schauspiel', meldung, 5);
    }
  }
  private auftreten(dt: number): void {
    const a = this.auftritt;
    if (!a || this.w.time < (a.ab ?? 0)) return;
    const { dauer, kopf, meldung } = AUFTRITTE[a.was], vorher = a.t;
    a.t += a.was === 'tischgang' ? dt * gangtempo(this.w, dt) : dt;
    if (a.was === 'tischgang') {
      tritt(this.w);
      winktNach(this.w, vorher, a.t);
    }
    // Wer in der Gegend herumsteht, dreht sich nach ihr um.
    if (Math.floor(a.t / 2) !== Math.floor(vorher / 2)) {
      const [x, y, z] = kopf(a.t);
      schauHin(this.w, { x, y, z }, SEHWEITE);
    }
    if (a.t < dauer) return;
    this.auftritt = null;
    this.w.chronicle.log('katzengang', meldung, 6);
  }
  step(dt: number): void {
    const w = this.w, cat = BESUCH[besuchsart(w)];
    this.auftreten(dt);
    this.spielen(dt);
    for (const n of Object.keys(this.t)) {
      if (this.t[n]! < 0) continue;
      const before = this.t[n]!;
      if (n === 'schlitten' && w.weihnachtsmann.hält(before, dt)) continue;
      this.t[n] = before + dt;
      // Wer am Südrand herumsteht, dreht sich zum Meer.
      if (n === 'feuerwerk' && Math.floor(before / 2) !== Math.floor((before + dt) / 2)) schauHin(w, { x: FLOSS.x, y: 45, z: FLOSS.z }, SEHWEITE);
      if (n === 'katze' && before < cat.schreck && this.t[n]! >= cat.schreck && w.power.blackout())
        w.chronicle.log('strom', 'Stromausfall! Am Schaltpult wurden Abdrücke gefunden. Vier Zehen, sehr weich.', 8);
      if (this.t[n]! > (n === 'katze' ? cat.dauer : n === 'schlitten' ? w.weihnachtsmann.fahrt?.dauer ?? 0 : DUR[n]!)) this.t[n] = -1;
    }
    if (this.fest && (this.fest.t += dt) > FEST) this.fest = null;
    // Die Wolken brauchen einen Augenblick, dann fällt eine nach der anderen.
    if (this.regen) {
      this.regen.t += dt;
      if (this.regen.t > REGEN) this.regen = null;
      else if (this.regen.t > 7 + this.regen.n * 3.2 && this.t.sternschnuppe! < 0) {
        this.regen.n++;
        this.t.sternschnuppe = 0;
        w.emit('sternschnuppe', 0);
      }
    }
    if (this.auto) this.takt?.step(dt);
    const night = w.daylight < 0.08;
    if (this.auto) for (const n of Object.keys(this.due)) {
      if (this.takt && (n === 'katze' || n === 'polarlicht')) continue;
      this.due[n]! -= dt;
      const ok = n === 'katze' ? w.hour > 17 && w.hour < 22 : night && w.weather.cloud < 0.4;
      if (this.due[n]! <= 0 && ok) {
        this.trigger(n as EventName);
        this.due[n] = { katze: 900, polarlicht: 600, sternschnuppe: 60 }[n]! * this.rng.range(0.8, 1.4);
      }
    }
    const h = Math.floor(w.hour);
    if (h !== this.last) {
      if (this.last >= 0) {
        w.emit('stunde', h);
        if (h === 17 && w.day % 2 === 0 && this.auto && !this.takt) this.trigger('laternen');
        // Jeden Abend. Wer die Welt erst später öffnet, sieht ihn zur nächsten vollen Stunde.
        if (h >= 18 && h < 22 && this.auto && w.weihnachtsmann.geflogen < w.day) this.trigger('schlitten');
        // Bringt er die letzten erst danach, wartet das Feuerwerk auf ihn.
        if (h >= 21 && w.parcels.complete && !this.beschert) {
          this.beschert = true;
          w.chronicle.log('bescherung', 'Alle Päckchen sind da! In jedem Fenster steht ein leuchtender Baum.', 10);
          if (this.auto) this.trigger('feuerwerk');
        }
        if (h === 5 && w.parcels.complete) {
          w.parcels.newRound();
          this.beschert = false;
          this.gefeiert.clear();
        }
      }
      this.last = h;
    }
  }

  /** Heißluftballon: tagsüber eine große, ruhige Runde. `y` ist der Korbboden, `prall`: wie voll die Hülle ist. Nachts steht nur der Korb auf der Wiese. */
  static balloon(hour: number): { x: number; y: number; z: number; on: number; prall: number } {
    const u = clamp((hour - 8.2) / 8.6);
    const lift = smooth(0, 0.12, u) * (1 - smooth(0.88, 1, u));
    const a = 2.5 + u * Math.PI * 2;
    const x = -52 + Math.cos(a) * 46, z = 8 + Math.sin(a) * 40, boden = heightAt(x, z) + 0.05;
    return { x, y: Math.max(boden, boden * (1 - lift) + lift * (24.2 + Math.sin(u * 14) * 2.5)), z, on: hour > 8 && hour < 17 ? 1 : 0, prall: smooth(7.5, 8.1, hour) * (1 - smooth(16.9, 17.5, hour)) };
  }
  /** Fahrtrichtung des Ballons; am Boden die, in die er abhebt */
  static kurs(hour: number): number {
    const h = clamp(hour, 8.25, 16.7), a = Events.balloon(h), b = Events.balloon(h + 0.02);
    return Math.atan2(b.x - a.x, b.z - a.z);
  }
}
