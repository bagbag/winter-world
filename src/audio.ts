import type * as THREE from 'three';
import type { Cue } from './audio/cues.ts';
import { TOUCHES, ring, strike } from './audio/cues.ts';
import type { Ear } from './audio/hearing.ts';
import { checkKinds, type Kind, type SoundSource } from './audio/kinds.ts';
import type { Venue } from './audio/music.ts';
import { Scape } from './audio/scape.ts';
import type { SoundPort, Volume } from './contract.ts';
import { clamp } from './core/math.ts';
import type { World } from './sim/world.ts';

export type { Cue, Kind, SoundSource, Venue };

/** Aufnahmen und Musik, jede dort, wo sie herkommt. Vor dem ersten Einschalten wird nichts geladen und kein Audiokontext geöffnet. */
export class Sound implements SoundPort {
  on = false;
  private w: World;
  private ctx: AudioContext | null = null;
  private scape: Scape | null = null;
  private vol: Volume = { gesamt: 0.8, musik: 0.8, umgebung: 0.8 };
  /** Was angemeldet oder gemeldet wird, bevor der Ton zum ersten Mal läuft */
  private signals = new Map<string, number>();
  private sources = new Map<string, SoundSource>();
  private venues: Venue[] = [];
  private cues = new Map<string, Cue>();
  private ear: Ear = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fy: 0, fz: -1, dist: 200 };

  constructor(w: World) {
    this.w = w;
    w.on((k, a) => {
      if (this.scape && this.live) this.scape.event(k, a);
      else (this.scape?.signals ?? this.signals).set(k, a);
    });
  }
  private get live(): boolean {
    return this.on && this.ctx?.state === 'running' && !document.hidden;
  }

  /* ------------------------------------------------------------ Bedienung */

  /** Nur aus einer Nutzeraktion heraus aufrufen. */
  async toggle(v = !this.on): Promise<void> {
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

  /* ----------------------------------------------------------- Augenblicke */

  /** Handgriff an einem Ort: `hebel`, `weiche`, `schneeball`, `tanne`, `haustür` … */
  touch(name: string, x: number, y: number, z: number): void {
    const hits = TOUCHES[name];
    if (!hits) throw new Error(`Unbekannter Handgriff „${name}“`);
    if (this.live) strike(this.scape!, [x, y, z], 26, 260, hits);
  }
  bell(): void {
    if (this.live) ring(this.scape!, 3, 0.4);
  }
  /** Nächstes Stück, etwa beim Aufziehen des Karussells */
  nextTune(): void {
    if (this.live) this.scape!.music.skip();
  }
  burst(x: number, y: number, z: number): void {
    if (!this.live) return;
    // Erst das Licht, dann der Schall: auf dem Tisch ein kleiner, aber hörbarer Abstand
    const e = this.scape!.ear, late = clamp(Math.hypot(x - e.x, y - e.y, z - e.z) / 420, 0.05, 0.6), r = this.scape!.kit.rng;
    strike(this.scape!, [x, y, z], 38, 460, [['feuerwerk', late, r.range(0.4, 0.6), r.range(0.82, 1.15)]]);
  }

  /* ------------------------------------------------------------- Laufzeit */

  update(cam: THREE.PerspectiveCamera): void {
    if (!this.live) return;
    this.scape!.update(listen(cam, this.w, this.ear));
  }
  private build(): void {
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), s = (this.scape = new Scape(c, this.w, this.vol));
    s.add([...this.sources.values()]);
    for (const v of this.venues) s.venue(v);
    for (const [k, q] of this.cues) s.cues.set(k, q);
    for (const [k, a] of this.signals) s.signals.set(k, a);
    document.addEventListener('visibilitychange', () => void this.settle());
  }
  /** Bringt den Audiokontext in den Zustand, den Schalter und Fenster gerade verlangen. */
  private async settle(): Promise<void> {
    const c = this.ctx, g = this.scape?.out.gain;
    if (!c || !g) return;
    if (this.on && !document.hidden) {
      try {
        await c.resume();
      } catch {
        return;
      }
      if (this.on && !document.hidden) g.setTargetAtTime(1, c.currentTime, 0.3);
    } else {
      g.setTargetAtTime(0, c.currentTime, 0.12);
      setTimeout(() => {
        if (!this.on || document.hidden) void c.suspend();
      }, 800);
    }
  }
}

/** Das Ohr sitzt auf halbem Weg zwischen Kamera und Blickziel: Was man ansieht, hört man, nicht was unter der Kamera liegt. */
export function listen(cam: THREE.PerspectiveCamera, w: World, out: Ear): Ear {
  const m = cam.matrixWorld.elements, p = cam.position, v = w.viewer;
  out.rx = m[0]!;
  out.ry = m[1]!;
  out.rz = m[2]!;
  out.fx = -m[8]!;
  out.fy = -m[9]!;
  out.fz = -m[10]!;
  out.dist = v.dist;
  out.x = p.x + (v.fx - p.x) * 0.5;
  out.y = p.y + (1 - p.y) * 0.5;
  out.z = p.z + (v.fz - p.z) * 0.5;
  return out;
}
