import type { Person } from '../../sim/people.ts';
import { AHEAD, type Regie, type Scape } from '../scape.ts';
import { SZENEN, VORRAT, type Szene } from './szenen.ts';
import { Uhren } from './uhren.ts';
import { Weise } from './weise.ts';

/** Nur diese Ereignisse der Welt klingen auch im Film. Alle anderen platzten in seine Pausen. */
const ERLAUBT: ReadonlySet<string> = new Set(['wink']);
/** Tiefer als am Bahnhof, dadurch rund und freundlich. So trifft das Horn (aufgenommen: 835 Hz) das c'', mit dem Herrn Eiligs Melodie gleich danach beginnt. */
const HORN = 523.25 / 835;

/**
 * Regie für den Ton einer Folge: dieselbe Klanglandschaft wie sonst, nur schweigt, was nicht zur Einstellung gehört.
 * Dazu kommen Herrn Eiligs Weise, seine Uhren und sein Seufzer.
 */
export class FilmTon implements Regie {
  readonly scape: Scape;
  readonly weise: Weise;
  readonly uhren: Uhren;
  /** Dunkel, und die Welt eilt voraus */
  private blende = false;
  private szene: Szene = {};
  /** Zug, um den es geht: der zuletzt am Bahnsteig stand, als ein Bild aufging */
  private zug = -1;
  private readonly gewesen = new Set<string>();

  constructor(scape: Scape) {
    this.scape = scape;
    this.weise = new Weise(scape);
    this.uhren = new Uhren(scape);
  }
  darf(ereignis: string): boolean {
    return !this.blende && ERLAUBT.has(ereignis);
  }
  pegel(id: string): number {
    const { zug, welt } = this.szene;
    if (this.blende) return 0;
    if (zug && id.startsWith(`zug${this.zug}/`)) return zug(this.scape.w.rail.trains[this.zug]!.v > 0.05, this);
    return welt?.(id) ?? 0;
  }
  schritte(p: Person): number {
    return !this.blende && p === this.scape.w.people.eilig ? 3.4 : 0;
  }

  /** `mittendrin`: Jemand schaltet den Ton erst jetzt ein. Was beim Aufgehen des Bilds klang, ist dann vorbei. */
  einstellung(id: string, mittendrin = false): void {
    const s = (this.szene = SZENEN[id] ?? {}), { weise, uhren, scape } = this;
    this.blende = false;
    this.gewesen.clear();
    const da = scape.w.rail.trains.findIndex((t) => t.stop === 'bahnhof');
    if (da >= 0) this.zug = da;
    for (const n of VORRAT[id.split('.')[0]!] ?? []) scape.kit.bank.take(n);
    uhren.stelle(s.uhren ?? null);
    if (s.weise) {
      weise.spiele(s.weise.fassung, mittendrin ? 0 : s.weise.warte);
      weise.lautstärke = s.weise.laut ?? 1;
    } else weise.aus(s.schnitt ? 0.02 : 0.25);
    if (!mittendrin) s.beginn?.(this);
  }
  verdunkle(an: boolean): void {
    this.blende = an;
    if (an) this.schweige();
  }
  /** Die Folge ist vorbei oder springt in eine andere Welt. */
  ende(): void {
    this.szene = {};
    this.schweige();
  }
  private schweige(): void {
    this.weise.aus(0.4);
    this.uhren.stelle(null);
  }
  /** Einmal je Bild, nach der Klanglandschaft */
  tick(): void {
    if (this.blende) return;
    const { now, w } = this.scape;
    this.szene.weiter?.(this, w);
    this.uhren.tick(now, now + AHEAD);
    this.weise.tick(now, now + AHEAD);
  }

  /* ------------------------------------------------ Bausteine der Szenen */

  /** War das in dieser Einstellung schon? */
  war(was: string): boolean {
    return this.gewesen.has(was);
  }
  einmal(was: string, tu?: () => void): void {
    if (this.gewesen.has(was)) return;
    this.gewesen.add(was);
    tu?.();
  }
  /** Tuuut! Von dort, wo der Zug steht. */
  pfiff(): void {
    const s = this.scape, at = s.sources.get(`zug${this.zug}/lok`)?.at, v = at && s.open({ at, near: 24, reach: 190, gain: 1 }, 'welt', true);
    if (!v) return;
    v.strip.hit('horn', s.now + 0.05, 0.42, HORN, undefined, 1.25);
    v.once = true;
  }
  seufze(): void {
    const s = this.scape, { x, y, z } = s.w.people.eilig;
    s.kit.fetch('seufzer', { what: 'laut', art: 'seufzer' }, s.now + 1.5, (b) => {
      const v = b && s.open({ at: [x, y + 1, z], near: 10, reach: 40, gain: 1 }, 'welt', true);
      if (!v) return;
      v.strip.play(b, s.now + 0.02, 0.5);
      v.once = true;
    });
  }
}
