import type * as THREE from 'three';
import type { Cue } from './audio/cues.ts';
import { TOUCHES, istTipp, ring, strike } from './audio/cues.ts';
import { rakete } from './audio/feuerwerk.ts';
import { öffne, sitzung } from './audio/tor.ts';
import { FilmTon } from './audio/film/filmton.ts';
import type { Ear } from './audio/hearing.ts';
import { checkKinds, type Kind, type SoundSource } from './audio/kinds.ts';
import type { Venue } from './audio/music.ts';
import { persona, type Mood } from './audio/dsp.ts';
import { GEDULD, Scape } from './audio/scape.ts';
import type { PlaceId, SoundPort, Volume } from './contract.ts';
import { clamp } from './core/math.ts';
import type { Shown } from './shown.ts';
import type { Rakete } from './sim/feuerwerk.ts';
import type { World } from './sim/world.ts';

export type { Cue, Kind, SoundSource, Venue };
type Point = { readonly x: number; readonly z: number };

/** Aufnahmen und Musik, jede dort, wo sie herkommt. Vor dem ersten Einschalten wird nichts geladen und kein Audiokontext geöffnet. */
export class Sound implements SoundPort {
  on = false;
  private readonly shown: Shown;
  /** Welten, deren Ereignisse hier ankommen */
  private readonly heard = new WeakSet<World>();
  private ctx: AudioContext | null = null;
  private scape: Scape | null = null;
  private film: FilmTon | null = null;
  /** Welt der laufenden Folge, auch bei ausgeschaltetem Ton. Solange sie gezeigt wird, führt die Folge Regie. */
  private filmed: World | null = null;
  /** Einstellung, die mit dem nächsten hörbaren Bild beginnt. `late`: Sie ging auf, während der Ton aus war. */
  private scene: { readonly id: string; readonly late: boolean } | null = null;
  private held = false;
  /** Tipps, während der Ton noch aufwachte, etwa beim ersten Tipp nach dem Neuladen. `bis` in `performance.now()` */
  private offen: { readonly bis: number; readonly tu: (s: Scape) => void }[] = [];
  private vol: Volume = { gesamt: 0.8, musik: 0.8, umgebung: 0.8 };
  /** Was angemeldet wird, bevor der Ton zum ersten Mal läuft */
  private sources = new Map<string, SoundSource>();
  private venues: Venue[] = [];
  private cues = new Map<string, Cue>();
  private ear: Ear = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fy: 0, fz: -1, dist: 200 };

  constructor(shown: Shown) {
    this.shown = shown;
  }
  private get live(): boolean {
    return this.wanted && this.ctx?.state === 'running';
  }
  private get wanted(): boolean {
    return this.on && !this.held && !document.hidden;
  }

  /* ------------------------------------------------------------ Bedienung */

  /** Nur aus einer Nutzeraktion heraus aufrufen. */
  async toggle(v = !this.on): Promise<void> {
    // Jedes Mal, denn nur in der Berührung lässt sich ein unterbrochener Ton wieder wecken.
    if (v) öffne();
    if (v && !this.ctx) this.build();
    this.on = v;
    await this.settle();
  }
  /** Je 0…1; 0,8 ist die gemischte Grundeinstellung. Geht auch, bevor der Ton läuft. */
  volume(v: Volume): void {
    this.vol = v;
    this.scape?.setVolumes(v);
  }

  /* ---------------------------------------------------------- Anmeldungen */

  /** Meldet Klangquellen an, etwa einer Region. Die Rückgabe meldet sie wieder ab. */
  add(...list: SoundSource[]): () => void {
    checkKinds(list);
    for (const s of list) this.sources.set(s.id, s);
    this.scape?.add(list);
    return () => {
      for (const s of list) if (this.sources.get(s.id) === s) this.sources.delete(s.id);
      this.scape?.drop(list);
    };
  }
  /** Eigene Klangart, wenn der Vorrat in `audio/kinds.ts` nicht reicht. Vor den Quellen anmelden, die sie nutzen. */
  kind(name: string, k: Kind): void {
    Scape.kind(name, k);
  }
  /** Ort, an dem Musik gemacht wird */
  venue(v: Venue): void {
    this.venues.push(v);
    this.scape?.venue(v);
  }
  /** Klang zu einem Ereignis aus `w.emit` */
  cue(event: string, c: Cue): void {
    this.cues.set(event, c);
    this.scape?.cues.set(event, c);
  }

  /* ----------------------------------------------------------------- Folge */

  /** Was der Erzähler dem Ton mitteilt. Alles Übrige liest `audio/film` aus der gezeigten Welt. */
  readonly folge = {
    /** Einmal je Einstellung, im Augenblick, in dem das Bild aufgeht */
    einstellung: (id: string, w: World, _ersatz: boolean): void => {
      this.filmed = w;
      this.scene = { id, late: !this.on || document.hidden };
    },
    /** Es ist dunkel, und die gezeigte Welt eilt voraus. */
    blende: (an: boolean): void => this.film?.verdunkle(an),
    /** Alles bleibt stehen und geht an derselben Stelle weiter, auch mitten in einem Ton. */
    halt: (an: boolean): void => {
      this.held = an;
      void this.settle();
    },
    /** Danach ist es still, nur das Schlaflied singt aus, bis wieder eine andere Welt gezeigt wird oder eine Einstellung beginnt. */
    ende: (): void => {
      this.scene = null;
      this.film?.ende();
      this.folge.halt(false);
    },
  };
  /** Vergibt die Regie nach der gezeigten Welt und beginnt, was ansteht. */
  private direct(w: World): void {
    const s = this.scape!, f = this.film!, regie = w === this.filmed ? f : null;
    if (s.w !== w || s.regie !== regie) f.verlasse();
    s.regie = regie;
    s.show(w);
    if (!regie) this.filmed = this.scene = null;
  }

  /* ----------------------------------------------------------- Augenblicke */

  /** Antwort auf einen Tipp auf `was`: gleich, oder sobald der gewünschte Ton läuft und das Ohr am richtigen Ort ist. */
  private tipp(was: string, tu: (s: Scape) => void): void {
    const antworte = (s: Scape): void => {
      // Mitten im sanften Einblenden wäre ein kurzer Klick kaum zu hören. Zehn Millisekunden knacken noch nicht.
      s.out.gain.setTargetAtTime(1, s.ctx.currentTime, 0.01);
      s.tippe(was, () => tu(s));
    };
    if (this.live && this.scape!.now > 0) return antworte(this.scape!);
    if (!this.wanted) return;
    const jetzt = performance.now();
    this.offen = this.offen.filter((o) => o.bis > jetzt);
    this.offen.push({ bis: jetzt + GEDULD * 1000, tu: antworte });
  }

  /** Handgriff an einem Ort: `hebel`, `weiche`, `schneeball`, `platsch`, `tanne`, `haustür` … */
  touch(name: string, x: number, y: number, z: number): void {
    const hits = TOUCHES[name];
    if (!hits) throw new Error(`Unbekannter Handgriff „${name}“`);
    this.tipp(name, (s) => strike(s, [x, y, z], 26, 260, hits));
  }
  /** Jemand, der nur zum Bild gehört, sagt etwas Unverständliches. */
  voice(f: { readonly name?: string; readonly kind?: string; readonly size: number; readonly x: number; readonly y: number; readonly z: number }, mood: Mood): void {
    const who = persona(f.name ?? '', f.kind ?? 'mensch', f.size), at = [f.x, f.y + 0.8, f.z] as const;
    this.tipp('stimme', (s) => {
      const n = s.kit.rng.int(3), due = s.now + 0.05;
      s.kit.fetch(`~${who.seed}/${mood}/${n}`, { what: 'mumble', who, mood, seed: n }, due + 1.2, (b) => {
        const v = b && s.open({ at, near: 8, reach: 36, gain: 1 }, 'welt', true);
        if (!v) return;
        v.once = true;
        v.strip.play(b, Math.max(due, s.now + 0.01), 0.42);
      });
    });
  }
  bell(): void {
    if (this.live) ring(this.scape!, 3, 0.4);
  }
  /** Nächstes Stück, etwa beim Aufziehen des Karussells */
  nextTune(): void {
    if (this.live) this.scape!.music.skip();
  }
  /** Zwei Töne vor einer Ansage, genau dort, wo man sitzt */
  gong(): void {
    if (!this.live) return;
    const { x, y, z } = this.scape!.ear;
    strike(this.scape!, [x, y, z], 4, 20, [['gong', 0, 0.12, 1.5], ['gong', 0.45, 0.12, 1.2]]);
  }
  /** Eine Rakete der großen Vorführung hebt ab und platzt bei `ort`. */
  rakete(q: Rakete, ort: Point & { readonly y: number }, nr: number): void {
    if (this.live) rakete(this.scape!, q, ort, nr);
  }
  burst(x: number, y: number, z: number): void {
    if (!this.live) return;
    // Erst das Licht, dann der Schall: auf dem Tisch ein kleiner, aber hörbarer Abstand
    const e = this.scape!.ear, late = clamp(Math.hypot(x - e.x, y - e.y, z - e.z) / 420, 0.05, 0.6), r = this.scape!.kit.rng;
    strike(this.scape!, [x, y, z], 38, 460, [['feuerwerk', late, r.range(0.4, 0.6), r.range(0.82, 1.15)]]);
  }

  /* ------------------------------------------------------------- Laufzeit */

  /** `look` ist der Punkt, auf den die Kamera schaut. `platz`: Ort, an dem der Zuschauer gerade selbst sitzt. */
  update(cam: THREE.PerspectiveCamera, look: Point, platz: PlaceId | null = null): void {
    const { world: w } = this.shown;
    if (!this.heard.has(w)) {
      this.heard.add(w);
      w.on((k, a) => {
        // Eilt die Welt hinter dem Schleier voraus, käme sonst alles auf einmal.
        if (this.shown.world !== w || this.shown.eilt) return;
        if (istTipp(k)) this.tipp(k, (s) => s.w === w && s.event(k, a));
        else if (this.live) this.scape!.event(k, a);
      });
    }
    if (!this.live) return;
    this.direct(w);
    // Erst hinhören, dann beginnen: Sonst käme der erste Klang noch vom Ort der vorigen Einstellung.
    this.scape!.platz = platz;
    this.scape!.update(listen(cam, look, this.ear, platz ? 0 : 0.5));
    for (const o of this.offen.splice(0)) if (o.bis > performance.now()) o.tu(this.scape!);
    if (!this.scape!.regie) return;
    if (this.scene) this.film!.einstellung(this.scene.id, this.scene.late);
    this.scene = null;
    this.film!.tick();
  }
  private build(): void {
    const c = (this.ctx = öffne()), s = (this.scape = new Scape(c, this.shown.world, this.vol));
    this.film = new FilmTon(s);
    s.add([...this.sources.values()]);
    for (const v of this.venues) s.venue(v);
    for (const [k, q] of this.cues) s.cues.set(k, q);
    const wecke = (): void => {
      if (this.wanted && c.state !== 'running') void this.settle();
    };
    document.addEventListener('visibilitychange', () => void this.settle());
    // Anruf, Siri oder eine andere App halten den Ton an (`interrupted`). Danach geht er von selbst weiter, und wenn der Browser das nicht erlaubt, mit der nächsten Berührung.
    c.addEventListener('statechange', wecke);
    for (const n of ['touchend', 'click', 'keydown'] as const) addEventListener(n, wecke, { capture: true, passive: true });
  }
  /** Bringt den Audiokontext in den Zustand, den Schalter und Fenster gerade verlangen. */
  private async settle(): Promise<void> {
    const c = this.ctx, g = this.scape?.out.gain;
    if (!c || !g) return;
    if (this.wanted) {
      try {
        await c.resume();
      } catch {
        return;
      }
      if (this.wanted) g.setTargetAtTime(1, c.currentTime, this.filmed ? 0.05 : 0.3);
    } else {
      // Eine angehaltene Folge steht sofort, sonst liefe ihr die Musik davon.
      const quick = this.held;
      g.setTargetAtTime(0, c.currentTime, quick ? 0.02 : 0.12);
      setTimeout(() => {
        if (this.wanted) return;
        void c.suspend();
        if (!this.on) sitzung('auto');
      }, quick ? 120 : 800);
    }
  }
}

/** Das Ohr sitzt auf halbem Weg zwischen Kamera und Blickziel: Was man ansieht, hört man, nicht was unter der Kamera liegt. Wer selbst dort sitzt, hört von seinem Platz aus (`vor` 0). */
export function listen(cam: THREE.PerspectiveCamera, look: Point, out: Ear, vor = 0.5): Ear {
  const m = cam.matrixWorld.elements, p = cam.position;
  out.rx = m[0]!;
  out.ry = m[1]!;
  out.rz = m[2]!;
  out.fx = -m[8]!;
  out.fy = -m[9]!;
  out.fz = -m[10]!;
  out.dist = Math.hypot(p.x - look.x, p.y, p.z - look.z);
  out.x = p.x + (look.x - p.x) * vor;
  out.y = p.y + (1 - p.y) * vor;
  out.z = p.z + (look.z - p.z) * vor;
  return out;
}
