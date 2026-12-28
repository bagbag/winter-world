import { damp, makeRng } from '../core/math.ts';
import { leuchtet } from './stories/leuchtturm.ts';
import type { World } from './world.ts';

export type WeatherKind = 'klar' | 'wolken' | 'schnee' | 'sturm' | 'nebel';
type Target = { snowfall: number; wind: number; cloud: number; mist: number };
const T: Record<WeatherKind, Target> = {
  klar: { snowfall: 0, wind: 0.15, cloud: 0, mist: 0 },
  wolken: { snowfall: 0, wind: 0.3, cloud: 0.7, mist: 0.08 },
  schnee: { snowfall: 0.5, wind: 0.3, cloud: 0.75, mist: 0.12 },
  sturm: { snowfall: 1, wind: 1, cloud: 1, mist: 0.35 },
  nebel: { snowfall: 0, wind: 0.05, cloud: 0.45, mist: 1 },
};

export class Weather {
  readonly w: World;
  kind: WeatherKind = 'klar';
  snowfall = 0;
  wind = 0.15;
  cloud = 0;
  mist = 0;
  /** Frischer Schnee auf allem, was liegt und steht */
  cover = 0.45;
  /** true: Wetter wechselt von selbst */
  auto = true;
  /** So viele Sekunden zieht von Hand gewähltes Wetter noch im Eiltempo auf */
  private haste = 0;
  private left = 70;
  private rng = makeRng(31);

  constructor(w: World) {
    this.w = w;
  }
  /** Von Hand gewählt: Wer tippt, soll in etwa fünf Sekunden Himmel und weiße Straßen sehen. */
  choose(kind: WeatherKind): void {
    this.set(kind, 1e9);
    this.haste = 12;
  }
  /** Um so viel schneller als sonst bleibt gerade Schnee auf den Straßen liegen */
  get settling(): number {
    return this.haste > 0 ? 8 : 1;
  }
  set(kind: WeatherKind, hold = 90): void {
    this.haste = 0;
    if (kind !== this.kind) {
      const said: Partial<Record<WeatherKind, string>> = {
        schnee: 'Es schneit. Der Mützenstand am Markt hebt vorsichtshalber die Preise.',
        sturm: 'Schneesturm über der Platte! Fensterläden zu, Kekse raus.',
        nebel: leuchtet(this.w) ? 'Nebel im Tal. Der Leuchtturmwärter war nützlich.' : 'Nebel im Tal. Der Leuchtturmwärter wäre jetzt nützlich, wir haben leider keinen.',
      };
      if (said[kind]) this.w.chronicle.log('wetter', said[kind], kind === 'sturm' ? 5 : 3);
    }
    this.kind = kind;
    this.left = hold;
  }
  /** Anteil des Tageslichts, den Wolken, Schneefall und Nebel durchlassen. Danach gehen Laternen und Fenster auch am Mittag an. */
  get clarity(): number {
    return 1 - 0.35 * this.cloud - 0.15 * this.snowfall - 0.4 * this.mist;
  }
  step(dt: number): void {
    this.left -= dt;
    if (this.auto && this.left <= 0) {
      const morning = this.w.hour > 4 && this.w.hour < 8;
      const r = this.rng();
      const next: WeatherKind = morning && r < 0.4 ? 'nebel' : r < 0.45 ? 'klar' : r < 0.65 ? 'wolken' : r < 0.95 ? 'schnee' : 'sturm';
      this.set(next, this.rng.range(60, 130));
    }
    const t = T[this.kind], real = dt;
    if (this.haste > 0) dt *= 2.5;
    this.snowfall = damp(this.snowfall, t.snowfall, 0.25, dt);
    if (t.snowfall === 0 && this.snowfall < 0.01) this.snowfall = 0;
    this.wind = damp(this.wind, t.wind, 0.2, dt);
    this.cloud = damp(this.cloud, t.cloud, 0.2, dt);
    this.mist = damp(this.mist, t.mist, 0.12, dt);
    const sun = this.w.daylight * (1 - this.cloud);
    this.cover = Math.min(1, Math.max(0.25, this.cover + (this.snowfall * 0.012 - sun * 0.0012) * dt));
    this.haste = Math.max(0, this.haste - real);
  }
}
