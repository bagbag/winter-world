import { clamp } from '../core/math.ts';
import { pose } from '../core/path.ts';
import type { Frame } from './kinds.ts';
import { Loop, type Strip } from './kit.ts';
import type { Scape, Voice } from './scape.ts';

/**
 * Was immer da ist: das Bastelzimmer, das Wetter und, von weitem, die ganze Anlage als Uhrwerk.
 * Das Uhrwerk ist nicht erfunden: Jedes Ticken gehört zu etwas, das sich gerade bewegt.
 */
export class Room {
  private scape: Scape;
  private o = pose();
  private bed: Voice | null = null;
  private wall: Voice | null = null;
  private air: Voice | null = null;
  private pins: Strip[] = [];
  private loops: Record<'ton' | 'fenster' | 'netz' | 'wind' | 'böe' | 'schnee' | 'motoren', Loop> | null = null;
  private second = 0;
  private tock = 0;
  private nextPin = 0;
  private nextCreak = 9;

  constructor(scape: Scape) {
    this.scape = scape;
  }
  private setup(): void {
    const s = this.scape;
    this.bed = s.roomVoice(1, 0, 9000, 0.25, 'raum');
    this.wall = s.roomVoice(1, -0.55, 6000, 0.9, 'raum');
    this.air = s.roomVoice(1, 0, 14000, 0.05, 'raum');
    this.pins = [-0.75, -0.38, 0, 0.38, 0.75].map((p) => s.roomVoice(1, p, 7000, 0.6, 'raum').strip);
    const bed = this.bed.strip, air = this.air.strip;
    this.loops = {
      ton: new Loop(bed, 'rosa', { type: 'lowpass', frequency: 190 }),
      fenster: new Loop(bed, 'rosa', { type: 'bandpass', frequency: 430, Q: 2 }),
      netz: new Loop(bed, 'modellmotor', { type: 'lowpass', frequency: 230 }),
      motoren: new Loop(bed, 'modellmotor', { type: 'bandpass', frequency: 900, Q: 0.6 }),
      wind: new Loop(air, 'rosa', { type: 'bandpass', frequency: 300, Q: 0.8 }),
      böe: new Loop(air, 'rosa', { type: 'bandpass', frequency: 620, Q: 2.4 }),
      schnee: new Loop(air, 'weiß', { type: 'bandpass', frequency: 4300, Q: 0.4 }),
    };
  }

  tick(f: Frame): void {
    if (!this.loops) this.setup();
    const l = this.loops!, s = this.scape, { w, now } = f, far = s.far, near = 1 - far, wx = w.weather, rng = s.kit.rng;
    const gust = 0.5 + 0.28 * Math.sin(now * 0.37) + 0.16 * Math.sin(now * 0.91 + 1.3) + 0.1 * Math.sin(now * 2.3 + 0.4), night = 1 - w.daylight;
    l.ton.set(now, 0.022 + 0.022 * far, 0.7, 0.6);
    l.fenster.set(now, far * wx.wind * 0.11 * gust, 0.8, 0.5);
    l.fenster.tune(now, 330 + 260 * gust * wx.wind);
    l.netz.set(now, 0.035 * far * s.mains, 0.42 + 0.43 * s.mains, 0.3);
    let v = 0;
    for (const t of w.rail.trains) v += t.v;
    l.motoren.set(now, 0.03 * far * clamp(v / 9), 0.75 + 0.35 * clamp(v / 16), 0.3);
    // Draußen auf der Platte. Nachts und bei Schnee wird es stiller, nicht nur dunkler.
    const open = near * (1 - 0.3 * night * (1 - wx.wind));
    l.wind.set(now, open * (0.024 + 0.34 * wx.wind ** 1.4 * (0.55 + 0.45 * gust)), 0.75 + 0.35 * wx.wind * gust, 0.4);
    l.wind.tune(now, 210 + 420 * wx.wind * gust, 0.4);
    l.böe.set(now, near * 0.26 * Math.max(0, wx.wind - 0.4) * gust ** 2, 0.8 + 0.3 * gust, 0.35);
    l.böe.tune(now, 420 + 520 * gust * wx.wind, 0.3);
    l.schnee.set(now, near * 0.011 * wx.snowfall, 1, 0.8);

    // Wanduhr: erst aus der Entfernung gehört man wieder zum Zimmer
    if (this.second < now) this.second = Math.ceil(now);
    if (this.second < f.until) {
      if (far > 0.05) {
        const b = s.kit.bank.sample('uhr', this.tock);
        if (b) this.wall!.strip.play(b, this.second, 0.075 * far ** 1.4);
      }
      this.tock ^= 1;
      this.second += 1;
    }
    if (now > this.nextCreak) {
      this.nextCreak = now + rng.range(24, 70);
      if (far > 0.4) this.wall!.strip.hit('holz', now + 0.02, 0.07, rng.range(0.4, 0.55));
    }
    if (now > this.nextPin && far > 0.08) this.pin(f, far);
  }

  /** Ein Zahn im Uhrwerk: wählt etwas Bewegtes und tickt dort, wo man es im Bild sieht. */
  private pin(f: Frame, far: number): void {
    const { w, now } = f, s = this.scape, rng = s.kit.rng, o = this.o, e = s.ear;
    const trains = w.rail.trains.filter((t) => t.v > 0.3), cars = w.traffic.cars.filter((c) => !c.parked && c.v > 0.3), walking = w.people.list.filter((p) => p.visible && p.pose === 'geh');
    const busy = trains.length * 3 + cars.length + Math.min(10, walking.length * 0.25);
    this.nextPin = now + rng.range(0.5, 1.5) / Math.max(0.7, busy);
    if (busy < 0.2) return;
    let r = rng() * busy, name = 'zahn', gain = 0.03, rate = 1.3;
    if ((r -= trains.length * 3) < 0) {
      w.rail.carPose(rng.pick(trains), 0, o);
      name = 'schiene';
      gain = 0.055;
      rate = 2.4;
    } else if ((r -= cars.length) < 0) {
      w.traffic.pose(rng.pick(cars), o);
      rate = 1.05;
    } else if (walking.length) {
      const p = rng.pick(walking);
      o.x = p.x;
      o.z = p.z;
      gain = 0.02;
      rate = 1.75;
    }
    const dx = o.x - e.x, dy = -e.y, dz = o.z - e.z, pan = clamp(((dx * e.rx + dy * e.ry + dz * e.rz) / (Math.hypot(dx, dy, dz) || 1)) * 2.2, -1, 1);
    this.pins[Math.round((pan + 1) * 2)]!.hit(name, now + 0.01, gain * far * rng.range(0.6, 1), rate * rng.range(0.94, 1.06));
  }
}
