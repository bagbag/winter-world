/**
 * Ausweichen: sucht zu einem gewünschten Blick den nächstgelegenen freien und führt die Kamera ruhig dorthin.
 *
 * Geplant wird über Raum und Zeit zugleich. Auf einem Raster aus Drehung und Neigung läuft eine Wegsuche durch die
 * nächsten Sekunden; Kosten sind verdeckte Zeit, Bewegung und Abstand vom Wunsch. Weil auch der Weg dorthin zählt,
 * schwenkt die Kamera nicht durch ein Haus, und weil Bewegung kostet, bleibt sie im Zweifel, wo sie ist.
 */
import { clamp } from '../../core/math.ts';
import type { Sight } from './sight.ts';

/** Gewünschter Blick zu einem künftigen Zeitpunkt */
export type Aim = { x: number; y: number; z: number; yaw: number; pitch: number; dist: number };
/** Was zu sehen sein soll; half ist die halbe sichtbare Bildhöhe je Einheit Abstand */
export type Frame = { readonly wide: number; readonly tall: number; readonly half: number; readonly aspect: number; readonly not?: string };
export type Limits = { readonly pitch: readonly [number, number]; /** größte Abweichung vom Wunsch */ readonly yaw: number };

const YAW = Math.PI / 12, PITCH = 0.13, NY = 24, PS = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6] as const, NP = PS.length;
/** Stützzeiten der Wegsuche in Sekunden */
const TIMES = [0, 0.5, 1, 1.6, 2.4, 3.4, 4.6, 6.2];
const NT = TIMES.length;
/** Größte Drehung und Neigung je Sekunde */
const TURN = 0.7, TILT = 0.45;
/** Abstände zur Wahl: wie gewünscht, näher heran, weiter weg */
const NEAR = [1, 0.62, 1.5] as const;
const EVERY = 0.5;
const wrap = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

const BODY = [[-0.8, 0.8], [0.8, 0.8], [-0.8, -0.8], [0.8, -0.8]] as const;
const EDGE = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const;
/** Abstände der feinen Suche */
const FINE = [1, 0.75, 1.3] as const;
/** So viele aussichtsreiche Plätze werden auch für später geprüft */
const KEEP = 300;
/** Anteil des Ziels selbst, der verdeckt ist: 0 frei … 1 ganz. Die Mitte zählt 0,4, jede Ecke 0,15. */
export function covered(s: Sight, x: number, y: number, z: number, yaw: number, pitch: number, dist: number, f: Frame): number {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
  const px = x + sy * cp * dist, py = y + sp * dist, pz = z + cy * cp * dist;
  // Rechts und oben im Bild
  const rx = cy, rz = -sy, ux = -sy * sp, uy = cp, uz = -cy * sp;
  // Wer an einer Wand lehnt, wird von ihr nicht verdeckt: Die letzten Handbreit zählen nicht.
  const end = 1 - 0.25 / dist;
  let bad = s.clear(px, py, pz, x, y, z, f.not, end) ? 0 : 0.4;
  for (const [a, b] of BODY) {
    const q = a * f.wide, v = b * f.tall;
    if (!s.clear(px, py, pz, x + rx * q + ux * v, y + uy * v, z + rz * q + uz * v, f.not, end)) bad += 0.15;
  }
  return bad;
}
/** Güte eines Blicks: `covered`, dazu bis 0,5 für Nahes, das ins Bild ragt; 1,5, wenn die Kamera irgendwo anstieße */
export function hidden(s: Sight, x: number, y: number, z: number, yaw: number, pitch: number, dist: number, f: Frame): number {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
  const px = x + sy * cp * dist, py = y + sp * dist, pz = z + cy * cp * dist;
  if (s.crowded(px, py, pz, 0.45, 1)) return 1.5;
  let bad = covered(s, x, y, z, yaw, pitch, dist, f);
  if (bad > 0.9) return bad;
  const rx = cy, rz = -sy, ux = -sy * sp, uy = cp, uz = -cy * sp;
  const h = f.half * dist * 0.6, w = h * Math.min(f.aspect, 1.5);
  for (const [a, b] of EDGE) {
    const q = a * w, v = b * h;
    if (!s.clear(px, py, pz, x + rx * q + ux * v, y + uy * v, z + rz * q + uz * v, f.not, 0.5)) bad += 0.0625;
  }
  return bad;
}

type Step = { t: number; yaw: number; pitch: number };

export class Evader {
  /** Aktuelle Abweichung vom Wunsch; near ist der Logarithmus des Abstandsfaktors */
  yaw = 0;
  pitch = 0;
  near = 0;
  private readonly s: Sight;
  /** Zwischenstufen der Glättung und ihr Eingang */
  private y = [0, 0, 0];
  private p = [0, 0, 0];
  private n = [0, 0, 0];
  private nearGoal = 0;
  private nearSlow = 0;
  private path: Step[] = [{ t: 0, yaw: 0, pitch: 0 }];
  private clock = 0;
  private next = 0;
  private work: Generator<void, void, void> | null = null;
  private readonly aim: Aim = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 1 };

  /** Drei gleiche Glättungen hintereinander, je Sekunde: Tempo und Beschleunigung ändern sich stetig. Weniger ist gemächlicher. */
  private readonly rate: number;
  /** So viel hinkt die Kamera deshalb ihrem Plan nach, in s. */
  private readonly lag: number;

  constructor(s: Sight, rate = 6) {
    this.s = s;
    this.rate = rate;
    this.lag = 3 / rate;
  }
  reset(yaw = 0, pitch = 0, near = 0): void {
    this.y = [yaw, yaw, yaw];
    this.p = [pitch, pitch, pitch];
    this.n = [near, near, near];
    this.nearGoal = this.nearSlow = near;
    this.yaw = yaw;
    this.pitch = pitch;
    this.near = near;
    this.hold();
  }
  /** Der Wunsch hat sich um diesen Betrag zur jetzigen Lage hin verschoben; das Bild bleibt gleich. */
  shift(yaw: number, pitch: number, near: number): void {
    this.y = this.y.map((v) => v - yaw);
    this.p = this.p.map((v) => v - pitch);
    this.n = this.n.map((v) => v - near);
    this.nearGoal -= near;
    this.nearSlow -= near;
    this.yaw -= yaw;
    this.pitch -= pitch;
    this.near -= near;
    this.path = this.path.map((s) => ({ t: s.t, yaw: s.yaw - yaw, pitch: s.pitch - pitch }));
    this.work = null;
  }
  /** Sofort nichts Neues mehr anfangen; die Bewegung läuft weich aus. */
  hold(): void {
    this.work = null;
    this.path = [{ t: this.clock, yaw: this.y[0]!, pitch: this.p[0]! }];
    this.nearGoal = this.n[0]!;
    this.next = this.clock;
  }
  get resting(): boolean {
    return Math.abs(this.yaw) < 1e-3 && Math.abs(this.pitch) < 1e-3 && Math.abs(this.near) < 1e-3 && this.path.length === 1;
  }

  /** `aim` nennt den Wunsch in t Sekunden. `prepare` stellt bewegte Hindernisse für diesen Zeitpunkt auf. */
  update(dt: number, aim: (t: number, out: Aim) => void, f: Frame, lim: Limits, prepare: (t: number) => void, active: boolean): void {
    this.clock += dt;
    if (active) {
      if (!this.work && this.clock >= this.next) this.work = this.plan(aim, f, lim, prepare);
      if (this.work?.next().done) this.work = null;
    } else if (this.work) this.work = null;
    const h = this.head(this.clock), k = 1 - Math.exp(-this.rate * dt);
    const pull = (v: number[], to: number): number => {
      v[0]! += (to - v[0]!) * k;
      v[1]! += (v[0]! - v[1]!) * k;
      return (v[2]! += (v[1]! - v[2]!) * k);
    };
    this.yaw = pull(this.y, h.yaw);
    this.pitch = pull(this.p, h.pitch);
    this.nearSlow += clamp(this.nearGoal - this.nearSlow, -0.35 * dt, 0.35 * dt);
    this.near = pull(this.n, this.nearSlow);
  }

  private head(t: number): Step {
    const p = this.path;
    let i = p.length - 1;
    while (i > 0 && p[i]!.t > t) i--;
    const a = p[i]!, b = p[i + 1];
    if (!b) return a;
    const u = clamp((t - a.t) / (b.t - a.t));
    return { t, yaw: a.yaw + (b.yaw - a.yaw) * u, pitch: a.pitch + (b.pitch - a.pitch) * u };
  }

  /** Bester Standpunkt ohne Rücksicht auf den Weg dorthin: für Schnitte und Flüge. Setzt ihn sofort. */
  choose(aim: (t: number, out: Aim) => void, f: Frame, lim: Limits, prepare: (t: number) => void): void {
    for (const _ of this.wähle(aim, f, lim, prepare));
  }
  /** Dasselbe in Häppchen über mehrere Bilder. Gesetzt wird erst am Ende. */
  *wähle(aim: (t: number, out: Aim) => void, f: Frame, lim: Limits, prepare: (t: number) => void): Generator<void, void, void> {
    const a = this.aim, at = [0, 1.5, 3.5];
    let best = Infinity, raw = Infinity, yaw = 0, tilt = 0, near = 0;
    // Hier genügt jede zweite Neigung; andere Abstände nur, wenn der gewünschte nichts Freies bietet.
    for (const factor of NEAR) {
      const sum = new Float64Array(NY * NP);
      for (const t of at) {
        prepare(t);
        aim(t, a);
        for (let k = 0; k < sum.length; k++) {
          const p = PS[Math.floor(k / NY)]!, dy = wrap((k % NY) * YAW), pitch = a.pitch + p * PITCH;
          if (p % 2 || Math.abs(dy) > lim.yaw + 1e-6 || (p && (pitch < lim.pitch[0] || pitch > lim.pitch[1]))) sum[k] = 1e9;
          else if (sum[k]! < 1.2) sum[k]! += hidden(this.s, a.x, a.y, a.z, a.yaw + dy, pitch, a.dist * factor, f) / at.length;
        }
        yield;
      }
      for (let k = 0; k < sum.length; k++) {
        const dy = wrap((k % NY) * YAW), dp = PS[Math.floor(k / NY)]! * PITCH, c = sum[k]! + 0.09 * Math.abs(dy) + 0.16 * Math.abs(dp) + (factor === 1 ? 0 : 0.12);
        if (c < best) [best, raw, yaw, tilt, near] = [c, sum[k]!, dy, dp, Math.log(factor)];
      }
      if (raw < 0.1) break;
    }
    // Hinter Theken und unter Vordächern sind freie Plätze schmal; das grobe Raster läuft daran vorbei.
    if (raw >= 0.1) {
      type Spot = { dy: number; dp: number; factor: number; cost: number };
      let spots: Spot[] = [];
      for (const factor of FINE)
        for (let i = 0; i < NY * 2; i++)
          for (let q = PS[0]! * 2; q <= PS[NP - 1]! * 2; q++) {
            const dy = wrap((i * YAW) / 2), dp = (q * PITCH) / 2, cost = 0.09 * Math.abs(dy) + 0.16 * Math.abs(dp) + 0.12 * Math.abs(Math.log(factor));
            if (Math.abs(dy) <= lim.yaw + 1e-6 && cost < best) spots.push({ dy, dp, factor, cost });
          }
      for (const t of at) {
        prepare(t);
        aim(t, a);
        const gut: Spot[] = [];
        for (let n = 0; n < spots.length; n += KEEP) {
          gut.push(...spots.slice(n, n + KEEP).filter((v) => {
            const pitch = a.pitch + v.dp, d = a.dist * v.factor, cp = Math.cos(pitch), yw = a.yaw + v.dy;
            if (v.dp && (pitch < lim.pitch[0] || pitch > lim.pitch[1])) return false;
            // Verdeckte Mitte scheidet sofort aus, das hält die Suche billig.
            if (!this.s.clear(a.x + Math.sin(yw) * cp * d, a.y + Math.sin(pitch) * d, a.z + Math.cos(yw) * cp * d, a.x, a.y, a.z, f.not, 1 - 0.25 / d)) return false;
            return (v.cost += hidden(this.s, a.x, a.y, a.z, yw, pitch, d, f) / at.length) < best;
          }));
          yield;
          prepare(t);
        }
        spots = gut;
        if (spots.length > KEEP) spots = spots.sort((u, v) => u.cost - v.cost).slice(0, KEEP);
      }
      for (const v of spots) if (v.cost < best) [best, yaw, tilt, near] = [v.cost, v.dy, v.dp, Math.log(v.factor)];
    }
    prepare(0);
    this.reset(yaw, tilt, near);
    this.next = this.clock + EVERY;
  }

  private *plan(aim: (t: number, out: Aim) => void, f: Frame, lim: Limits, prepare: (t: number) => void): Generator<void, void, void> {
    const a = this.aim, s = this.s, t0 = this.clock;
    const near = Math.exp(this.n[2]!);
    // Reicht der jetzige Plan noch? Dann bleibt alles, wie es ist.
    let trouble = 0;
    for (const t of TIMES) {
      const h = this.head(t0 + t);
      prepare(t + this.lag);
      aim(t + this.lag, a);
      trouble = Math.max(trouble, hidden(s, a.x, a.y, a.z, a.yaw + h.yaw, clamp(a.pitch + h.pitch, ...lim.pitch), a.dist * near, f));
    }
    prepare(0);
    const start = this.head(t0), off = Math.abs(wrap(start.yaw)) + Math.abs(start.pitch) + Math.abs(this.nearGoal);
    if (trouble < 0.1 && off < 0.02) {
      this.next = t0 + 0.25;
      return;
    }
    yield;
    const plans: { cost: number; bad: number; path: Step[]; near: number }[] = [];
    // Der Plan gilt ab jetzt plus Rechenzeit; bis dahin läuft der alte weiter.
    const lead = 0.3, from = this.head(t0 + lead), moving = this.path.length > 1;
    for (const factor of NEAR) {
      const N = NY * NP, cost = Array.from({ length: NT }, () => new Float64Array(N).fill(1e9)), bad = Array.from({ length: NT }, () => new Float64Array(N)), back = Array.from({ length: NT }, () => new Int16Array(N).fill(-1));
      const iy = Math.round(from.yaw / YAW), ip = clamp(Math.round(from.pitch / PITCH), PS[0], PS[NP - 1]!) - PS[0];
      // Drehungen zählen durch, damit der Weg nicht über die Rückseite springt.
      const start = ((iy % NY) + NY) % NY;
      cost[0]![ip * NY + start] = 0;
      for (let n = 1; n < NT; n++) {
        const t = TIMES[n]!, dt = t - TIMES[n - 1]!, my = Math.max(1, Math.floor((TURN * dt) / YAW)), mp = Math.max(1, Math.floor((TILT * dt) / PITCH));
        for (let k = 0; k < N; k++) {
          const c0 = cost[n - 1]![k]!;
          if (c0 >= 1e8) continue;
          const i = k % NY, j = Math.floor(k / NY);
          for (let q = -mp; q <= mp; q++)
            for (let r = -my; r <= my; r++) {
              const jj = j + q;
              if (jj < 0 || jj >= NP) continue;
              const ii = (((i + r) % NY) + NY) % NY, kk = jj * NY + ii, dy = r * YAW, dp = q * PITCH;
              const c = c0 + (0.16 * dy * dy + 0.3 * dp * dp) / dt + (r ? 0.015 : 0) + (q ? 0.01 : 0);
              if (c < cost[n]![kk]!) {
                cost[n]![kk] = c;
                back[n]![kk] = k;
              }
            }
        }
        // Ein Teil der Zeit ist beim Rechnen schon vergangen.
        const late = this.clock - t0, when = lead + t + this.lag - late;
        prepare(when);
        aim(when, a);
        // Der begonnene Weg hat Vorrang, sonst schwankt die Kamera zwischen links und rechts herum.
        const was = this.head(t0 + lead + t);
        for (let k = 0; k < N; k++) {
          if (cost[n]![k]! >= 1e8) continue;
          const dy = wrap((k % NY) * YAW), dp = PS[Math.floor(k / NY)]! * PITCH, pitch = a.pitch + dp;
          if (Math.abs(dy) > lim.yaw + 1e-6 || (dp && (pitch < lim.pitch[0] || pitch > lim.pitch[1]))) {
            cost[n]![k] = 1e9;
            continue;
          }
          const b = hidden(s, a.x, a.y, a.z, a.yaw + dy, pitch, a.dist * factor, f);
          bad[n]![k] = bad[n - 1]![back[n]![k]!]! + b * dt;
          cost[n]![k]! += (b * 1.5 + 0.035 * Math.abs(dy) + 0.07 * Math.abs(dp) + (moving ? 0.09 * Math.min(1.6, Math.abs(wrap(dy - was.yaw))) : 0)) * dt;
          if (k % 84 === 83) {
            // Bewegte Hindernisse gelten nur innerhalb eines Bildes.
            prepare(0);
            yield;
            prepare(when);
          }
        }
        prepare(0);
        yield;
      }
      let end = -1;
      for (let k = 0; k < N; k++) if (end < 0 || cost[NT - 1]![k]! < cost[NT - 1]![end]!) end = k;
      const total = cost[NT - 1]![end]!, b = bad[NT - 1]![end]!, path: Step[] = [];
      for (let n = NT - 1, k = end; n >= 0 && k >= 0; k = back[n]![k]!, n--) path.unshift({ t: t0 + lead + TIMES[n]!, yaw: (k % NY) * YAW, pitch: PS[Math.floor(k / NY)]! * PITCH });
      // Winkel stetig an die jetzige Lage anschließen
      let prev = from.yaw;
      for (const p of path) prev = p.yaw = prev + wrap(p.yaw - prev);
      plans.push({ cost: total + (factor === 1 ? 0 : 0.3) + 0.25 * Math.abs(Math.log(factor) - this.nearGoal), bad: b, path, near: Math.log(factor) });
      if (b < 0.15 && this.nearGoal === 0) break;
    }
    const best = plans.sort((u, v) => u.cost - v.cost)[0]!;
    // Bis zum Beginn des neuen Plans auf dem alten bleiben, dann von der genauen Lage aus weiter
    const now = this.clock, join = Math.max(now, t0 + lead), first: Step = { ...this.head(join), t: join };
    this.path = [{ ...this.head(now), t: now }, first, ...best.path.slice(1).map((p) => ({ ...p, t: p.t + join - t0 - lead }))];
    this.nearGoal = best.near;
    this.next = t0 + EVERY;
  }
}
