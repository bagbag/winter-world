import { network } from './regions/network.ts';
import { World } from './sim/world.ts';

const RATE = 30;

/** Rechnet eine frische Welt in kleinen Portionen vor, damit der Wechsel zu ihr nicht ruckelt. Gleiche Vorgaben ergeben immer dieselbe Welt. */
export class Vorlauf {
  private readonly set: (w: World) => void;
  private readonly steps: number;
  private readonly run: ((w: World, t: number) => void) | undefined;
  private w: World | null = null;
  private i = 0;

  /** `set` stellt die Anfangslage her, danach vergehen `seconds`. `run` läuft vor jedem Schritt mit den bisher vergangenen Sekunden. */
  constructor(set: (w: World) => void, seconds: number, run?: (w: World, t: number) => void) {
    this.set = set;
    this.steps = Math.round(seconds * RATE);
    this.run = run;
  }
  /** Je Bild rufen. Rechnet etwa `ms` lang; true, sobald die Welt fertig ist. */
  work(ms: number): boolean {
    // Das Anlegen lässt sich nicht teilen und bekommt ein Bild für sich.
    if (!this.w) this.begin();
    else for (const end = performance.now() + ms; this.i < this.steps && performance.now() < end; ) this.step(this.w);
    return this.i >= this.steps;
  }
  /** Rechnet den Rest sofort, etwa wenn jemand ein Kapitel anspringt. */
  finish(): World {
    const w = this.w ?? this.begin();
    while (this.i < this.steps) this.step(w);
    return w;
  }
  private begin(): World {
    const w = (this.w = new World(network.lines[0]!.trains));
    this.set(w);
    return w;
  }
  private step(w: World): void {
    this.run?.(w, this.i / RATE);
    w.step(1 / RATE);
    this.i++;
  }
}
