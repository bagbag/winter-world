import { TAU, approach, clamp, lerp, smooth } from '../../../core/math.ts';
import { HORSES, horseAt } from '../../../sim/market.ts';
import { griff, type Tipp } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import type { ThingId } from '../../../contract.ts';
import { MARKET } from '../../../world/layout.ts';

/*
 * Das Karussell auf einen Tipp hin. Erster: Es legt los, mitten beim Einsteigen steigen stattdessen die Pferde. Zweiter: Alle Pferde schauen den an, der tippt.
 * Dritter: Sie springen herunter und galoppieren ums Dach, wer draufsitzt, reitet mit.
 * Alles geschieht nur im Bild. Fahrt, Plätze und Tag der Kinder rechnet die Simulation weiter, als wäre nichts, und am Ende steht jedes Pferd wieder, wo sie es vermutet.
 */
export const KARUSSELL: ThingId = 'ding:karussell';
export type Kunst = 'schwung' | 'blick' | 'ausritt';
export const kunst = (nr: number): Kunst => (['schwung', 'blick', 'ausritt'] as const)[(nr - 1) % 3]!;
/** Sekunden: ein Schwung, ein Blick, ein Ausritt je Pferd. So viel später springt das nächste Pferd. */
export const SCHWUNG = 5, BLICK = 3.8, AUSRITT = 8.2, FOLGT = 0.2;
const GANZ = AUSRITT + HORSES * FOLGT;
export const MERKT = GANZ + 1;

type Fahrt = World['market']['carousel'];
/** Sekunden, bis es steht. Länge der Fahrt und Bremsweg wie in sim/market.ts. */
const rest = (c: Fahrt): number => (c.phase === 'fahrt' ? Math.max(0, 25 - c.t) : 0) + c.v / 0.16;
/** Beim Auf- und Absteigen muss die Scheibe stehen, sonst liefe ein Kind ins Leere. */
export const kannDrehen = ({ market: { carousel: c } }: World): boolean => (c.phase === 'fahrt' ? c.v > 0.1 && rest(c) > SCHWUNG : c.phase === 'zu' && !c.seats.some(Boolean) && !c.line.length);
export const stürmt = (w: World): boolean => w.market.storm;
/** Darf dieses Pferd fort? Nicht, wenn gleich jemand auf- oder absteigt. */
export function frei(w: World, i: number): boolean {
  // Im Sturm hat Oskar sie festgebunden.
  if (stürmt(w)) return false;
  const { carousel: c } = w.market, p = c.seats[i];
  return !p || (c.mounted.has(p) && (c.phase === 'einsteigen' || (c.phase === 'fahrt' && rest(c) > 1.6)));
}
/** Sind die Pferde gerade ausgebüxt? `tipps` schließt den jüngsten ein, der zählt nicht mit. */
export function sindFort(tipps: readonly Tipp[]): boolean {
  let los = -Infinity;
  const jetzt = tipps.at(-1)?.zeit ?? 0;
  for (const q of tipps.slice(0, -1)) if (kunst(q.nr) === 'ausritt' && q.zeit - los >= GANZ) los = q.zeit;
  return jetzt - los < GANZ;
}
/** Wer beim Ausritt mitreiten würde */
export const reiter = (w: World): number => w.market.carousel.seats.filter((p, i) => p && frei(w, i)).length;

/** Ein Pferd im Bild: `nick` hebt es vorn, in rad, `s` ist seine Größe. */
export type Pferd = { x: number; y: number; z: number; heading: number; nick: number; s: number };
/** Bahn ums Dach: Abstand von der Mitte und Höhe. Unter der Kante hindurch hinaus, dann hinauf. */
const AUSSEN = 3.25, OBEN = 3.5;
const kurz = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Was sich das Bild dazu merkt */
export class Ritt {
  readonly pferde: readonly Pferd[] = Array.from({ length: HORSES }, () => ({ x: 0, y: 0, z: 0, heading: 0, nick: 0, s: 1 }));
  /** Zusätzliche Drehung der Scheibe in rad, am Ende immer ganze Runden */
  dreht = 0;
  /** Pferde, die gerade etwas anderes tun, als die Simulation glaubt */
  regt = false;
  /** 0…1: Die Lämpchen am Rand laufen. */
  lichter = 0;
  /** Sekunden seit dem letzten Tipp */
  seit = Infinity;
  /** 0…1 je Pferd: Es ist unterwegs. */
  readonly fort: number[] = Array.from({ length: HORSES }, () => 0);
  private welt: World | null = null;
  private letzter = -1;
  private runden: { ab: number; weit: number }[] = [];
  private steigt = -Infinity;
  private schaut = -Infinity;
  private schautBis = -Infinity;
  /** Je Pferd, um wie viel es sich vom Fahren weg zum Betrachter dreht, in rad */
  private readonly kopf: number[] = Array.from({ length: HORSES }, () => 0);
  /** Drehung der Scheibe, bei der ein Pferd absprang; null: Es ist noch da. */
  private readonly ab: (number | null)[] = Array.from({ length: HORSES }, () => null);
  private los = -Infinity;

  /** Sekunden, die Pferd `i` schon unterwegs ist */
  unterwegs(w: World, i: number): number {
    return w.time - this.los - i * FOLGT;
  }
  private tippt(w: World, { zeit, nr }: Tipp, ruhig: boolean): void {
    const art = kunst(nr), fliegt = w.time - this.los < GANZ;
    this.letzter = zeit;
    // Solange ein Schwung läuft, käme ein zweiter obendrauf, und alles würde rasen.
    if (art === 'schwung' && !fliegt && kannDrehen(w) && !this.runden.length) this.runden.push({ ab: zeit, weit: ruhig ? 1 : 2 });
    else if (art === 'blick') {
      if (zeit > this.schautBis) this.schaut = zeit;
      this.schautBis = zeit + BLICK - 0.4;
    } else if (art === 'ausritt' && !fliegt && !stürmt(w)) {
      this.los = zeit;
      for (let i = 0; i < HORSES; i++) this.fort[i] = frei(w, i) ? 1 : 0;
    } else if (zeit - this.steigt > 2.6) this.steigt = zeit;
  }
  folgt(w: World, dt: number, von: { readonly x: number; readonly z: number }, ruhig: boolean): void {
    if (this.welt !== w) {
      this.welt = w;
      this.letzter = -1;
      this.runden = [];
      this.steigt = this.schaut = this.schautBis = this.los = -Infinity;
      this.kopf.fill(0);
      this.fort.fill(0);
      this.ab.fill(null);
    }
    const { tipps } = griff(w, KARUSSELL), t = w.time;
    for (const q of tipps) if (q.zeit > this.letzter && t - q.zeit < 1) this.tippt(w, q, ruhig);
    this.seit = tipps.length ? t - tipps.at(-1)!.zeit : Infinity;
    this.lichter = 1 - smooth(3.2, 4.2, Math.min(this.seit, t - this.los - 4));
    this.runden = this.runden.filter((r) => t - r.ab < SCHWUNG);
    // Es zieht sofort an und schwingt länger aus.
    this.dreht = this.runden.reduce((s, r) => s + TAU * r.weit * smooth(0, 1, 1 - (1 - (t - r.ab) / SCHWUNG) ** 1.5), 0);
    const { ang } = w.market.carousel, schaut = t - this.schaut, steigt = t - this.steigt;
    this.regt = this.dreht !== 0 || steigt < 3;
    for (let i = 0; i < HORSES; i++) {
      const p = this.pferde[i]!, h = horseAt(i, ang + this.dreht), b = horseAt(i, ang);
      // Die Höhe gehört zum Winkel der Simulation, sonst wippten die Pferde beim Schwung zu schnell.
      Object.assign(p, h, { y: b.y, nick: 0, s: 1 });
      if (steigt < 3) {
        // Eine Welle: Eines nach dem anderen stellt sich auf die Hinterbeine, zweimal.
        const s = steigt - i * 0.11, auf = Math.max(0, Math.sin(clamp(s / 1.05) * Math.PI)) + 0.8 * Math.max(0, Math.sin(clamp((s - 1.1) / 0.85) * Math.PI)), k = ruhig ? 0.25 : 1;
        p.nick += 0.62 * auf * k;
        p.y += 0.24 * auf * k;
      }
      const s = this.unterwegs(w, i), da = s < 0 || s >= AUSRITT;
      this.fort[i] = da ? (s < 0 ? this.fort[i]! : 0) : approach(this.fort[i]!, frei(w, i) && this.fort[i]! > 0 ? 1 : 0, dt / 0.9);
      if (da) this.ab[i] = null;
      const k = da ? 0 : smooth(0, 1, this.fort[i]!);
      if (k) this.fliegt(p, i, s, k, ang, ruhig);
      // Nachgeführt statt gerechnet: So dreht es sich auch dann weich, wenn es am Betrachter vorbeifliegt.
      const n = schaut - i * 0.07, will = t < this.schautBis && n > 0 ? Math.atan2(von.x - p.x, von.z - p.z) - p.heading : 0, fehlt = kurz(will - this.kopf[i]!), je = 7 * dt;
      const kopf = (this.kopf[i] = !will && Math.abs(fehlt) < 0.002 ? 0 : kurz(this.kopf[i]! + clamp(fehlt * (1 - Math.exp(-dt * (ruhig ? 3 : 9))), -je, je)));
      p.heading += kopf;
      if (!ruhig && n < 3) p.nick += 0.3 * Math.sin((n - 0.6) * 7) * smooth(0.6, 0.8, n) * (1 - smooth(2.4, 2.8, n));
      if (k || kopf) this.regt = true;
    }
  }
  /** Pferd `i` auf seiner Bahn, `s` Sekunden nach dem Absprung; `k` 0…1: wie weit es wirklich fort ist. */
  private fliegt(p: Pferd, i: number, s: number, k: number, ang: number, ruhig: boolean): void {
    const ab = (this.ab[i] ??= this.dreht);
    const hoch = ruhig ? 1 : smooth(0.4, 1.5, s) * (1 - smooth(AUSRITT - 1.5, AUSRITT - 0.4, s)), weit = ruhig ? 1 : smooth(0, 0.6, s) * (1 - smooth(AUSRITT - 0.6, AUSRITT, s));
    // Etwa zwei Runden, und zwar so viel, dass jedes auf seinem Platz landet. Die Scheibe darf darunter noch zu Ende schwingen.
    // Ruhig stehen sie oben nur im Kreis: Sie verblassen hier und erscheinen dort.
    const u = s / AUSRITT, ziel = TAU * Math.ceil(ab / TAU + 1.5), a = ang + (i / HORSES) * TAU + (ruhig ? this.dreht : lerp(ab, ziel, 0.4 * u + 0.6 * smooth(0, 1, u))), r = lerp(1.5, AUSSEN, weit);
    const { carousel: m } = MARKET, welle = Math.sin(a * 3), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, y = lerp(p.y, OBEN + (ruhig ? 0 : 0.3 * welle), hoch);
    const zeigt = ruhig ? (s < 0.5 ? 0 : s > AUSRITT - 0.5 ? 0 : 1) : 1, groß = ruhig ? Math.min(Math.abs(s - 0.5), Math.abs(s - AUSRITT + 0.5), 0.5) * 2 : 1;
    p.x = lerp(p.x, x, k * zeigt), p.y = lerp(p.y, y, k * zeigt), p.z = lerp(p.z, z, k * zeigt);
    p.s = lerp(1, groß, k);
    const steil = ruhig ? 0 : 0.5 * (smooth(0.3, 0.8, s) - smooth(1.2, 1.7, s)) - 0.4 * (smooth(AUSRITT - 1.6, AUSRITT - 1.2, s) - smooth(AUSRITT - 0.8, AUSRITT - 0.3, s)) + 0.22 * Math.cos(a * 3) * hoch;
    p.nick += steil * k;
    p.heading += kurz(-a - p.heading) * k;
  }
}
