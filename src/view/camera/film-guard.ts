import * as THREE from 'three';
import { clamp, lerp } from '../../core/math.ts';
import { Arc, type View } from './arc.ts';
import { Evader, type Aim, type Frame, type Limits } from './evade.ts';
import type { Setting } from './rig.ts';

/** Blick aus Standort und Ziel */
export function viewOf(pos: THREE.Vector3, look: THREE.Vector3): View {
  const dx = pos.x - look.x, dy = pos.y - look.y, dz = pos.z - look.z, dist = Math.hypot(dx, dy, dz) || 1;
  return { x: look.x, y: look.y, z: look.z, yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / dist), dist };
}
/** Drehung auf dem kürzeren Weg */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Umkehrung von `viewOf` */
export function standOf(v: View, pos: THREE.Vector3, look: THREE.Vector3): void {
  look.set(v.x, v.y, v.z);
  pos.set(v.x + Math.sin(v.yaw) * Math.cos(v.pitch) * v.dist, v.y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * Math.cos(v.pitch) * v.dist);
}
/** So weit vor dem Tisch bleibt der Flug noch vor der Zimmerwand (`FRONT` in parlor.ts). */
const WALL = 310;
/** Wege durch die Luft, der flachste zuerst: um so viel senkrecht heben, um so viel unterwegs steiler schauen. Je mehr davon, desto höher über Dächern und Bergen. */
const WEGE = [0, 6, 14, 30].flatMap((hub) => [0, 0.12, 0.25, 0.4].map((tilt) => [hub, tilt] as const)).sort((a, b) => a[0] / 40 + a[1] - b[0] / 40 - b[1]);
/** Steiler schaut die Kamera unterwegs nicht, in rad, außer wo eine Einstellung selbst steiler ist. Noch steilere fliegt sie gar nicht erst an: Von oben sieht man nur Dächer und Mützen. */
const STEIL = 0.49, ZU_STEIL = 0.64;
/** Höchste Bildhöhe unterwegs. Darüber wird aus der Welt eine Landkarte. */
const HOCH = 130;
/** So schnell zieht das Bild höchstens vorbei, in Abständen zum Ziel oder, dicht über Dächern und Wipfeln, zum Boden je Sekunde, und so schnell dreht sich der Blick, in rad je Sekunde. Ein kleines Kind soll folgen können. */
const TEMPO = 0.5, DREHT = 0.2;
/** Was so viele Sekunden dauert, ist kurz genug. Sonst lohnt die Suche nach einem höheren und damit zügigeren Weg. */
const ZÜGIG = 12;
/** So viel prüft die Suche in einem Bild, in Schritten von höchstens `SCHRITT`. */
const HAPPEN = 1200, SCHRITT = 200;
/** So weit darf sich die Kamera aus dem herausbewegen, worin sie beim Abheben steckt. Führt so kein Weg heraus, etwa mitten aus dem großen Ofen, dann bis sie das erste Mal frei ist, höchstens `GANZ_HERAUS`. Füllt dabei länger als `BLIND` Sekunden eine Wand das Bild, dann lieber gar nicht: Eine Blende ist ruhiger. */
const HERAUS = 5, GANZ_HERAUS = 20, BLIND = 0.3;
/** Was so nah vor der Kamera steht, füllt unterwegs das Bild. */
const DICHT = 5;
/** So hoch über dem Tischrand kreuzt ihn die Kamera mindestens. */
const RAND = 3;
/** Kürzer dauert kein Flug, in s. */
const KURZ = 6;
/** Anteil der Flugzeit fürs Losfliegen und ebenso viel fürs Ankommen. Dazwischen bleibt das Tempo gleich. */
const SANFT = 0.3;
/** Wen „Weiter“ losschickt, der ist nach so vielen Sekunden in Fahrt, sonst sähe man vom Tipp erst einmal nichts. Wer dabei schon fliegt, biegt sanfter ab. */
const FLINK = 1.6, BIEGT = 2.4;
/** Zurückgelegter Anteil nach dem Anteil `x` der Zeit; `los`: Anteil fürs Losfliegen */
function sanft(x: number, los: number): number {
  const an = (q: number, k: number) => k * (q ** 3 - q ** 4 / 2), ganz = 1 - (los + SANFT) / 2;
  return (x < los ? an(x / los, los) : x > 1 - SANFT ? ganz - an((1 - x) / SANFT, SANFT) : x - los / 2) / ganz;
}
/** Bogen durch freie Luft in ruhigem, gleichmäßigem Tempo */
export class Flug {
  readonly arc: Arc;
  /** Dauer in s. Länger darf sie werden, dann fliegt sie eben gemächlicher. */
  T: number;
  /** Bei höchstem Tempo vergangene Zeit bis zu jeder Stützstelle des Bogens */
  private readonly zeit: Float32Array;
  private los = SANFT;
  /** `dauer`: So lange braucht jedes Stück des Bogens bei höchstem Tempo mindestens. */
  constructor(arc: Arc, dauer: Float32Array) {
    this.arc = arc;
    // Geglättet, sonst wechselte das Tempo von Stück zu Stück.
    for (let n = 0; n < 40; n++) for (let i = 1, was = dauer[0]!; i < dauer.length - 1; i++) [was, dauer[i]] = [dauer[i]!, (was + 2 * dauer[i]! + dauer[i + 1]!) / 4];
    this.zeit = new Float32Array(dauer.length + 1);
    dauer.forEach((d, i) => (this.zeit[i + 1] = this.zeit[i]! + d));
    this.T = Math.max(KURZ, this.zeit.at(-1)! / (1 - SANFT));
  }
  /** Sofort in Fahrt kommen. Unterwegs wird er nicht schneller als sonst. */
  flink(fliegt: boolean): void {
    this.los = Math.min(SANFT, (fliegt ? BIEGT : FLINK) / this.T);
    this.T = Math.max(KURZ, this.zeit.at(-1)! / (1 - (this.los + SANFT) / 2));
  }
  at(t: number, out: View): void {
    const { zeit } = this, n = zeit.length - 1, s = sanft(clamp(t / this.T), this.los) * zeit[n]!;
    let i = 0;
    while (i < n - 1 && zeit[i + 1]! < s) i++;
    this.arc.at((i + clamp((s - zeit[i]!) / (zeit[i + 1]! - zeit[i]! || 1))) / n, out);
  }
}
/** So viel steiler als gewünscht darf der Blick beim Ausweichen höchstens werden, in rad. Lieber zur Seite oder näher heran: Von oben sieht man nur Dächer und Mützen. */
const HEBT = 0.14;
/** So gemächlich weicht der Film aus (`Evader.rate`). Wer nur zuschaut, dem wird beim schnellen Schwenken schwindlig. */
const GEMACH = 2;
const LIMITS: Limits = { pitch: [0.06, 1.3], yaw: 0.9 };
const grenzen = (pitch: number): Limits => ({ ...LIMITS, pitch: [Math.min(LIMITS.pitch[0], pitch), Math.min(pitch + HEBT, LIMITS.pitch[1])] });
/** Mitte und vier Punkte auf halbem Weg zum Bildrand, in halben Bildhöhen: Was davon dicht vor der Kamera endet, ist zugestellt. */
const PROBEN = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.45], [0, -0.45]] as const;

/** Ausweichen einer Einstellung, ihr Wunsch und dessen Änderung je Sekunde für die Vorausschau */
type Halt = { readonly evade: Evader; readonly at: Aim; readonly rate: Aim };
const halt = (set: Setting): Halt => ({ evade: new Evader(set.sight, GEMACH), at: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 1 }, rate: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 0 } });

/** Hält Filmeinstellungen frei: am Schnitt gleich vom besten Platz aus, in der Fahrt mit sanftem Ausweichen. */
export class FilmGuard {
  private readonly set: Setting;
  /** Ausweichen der laufenden Einstellung und das der nächsten, zu der gerade ein Weg gesucht wird */
  private jetzt: Halt;
  private dann: Halt;
  /** Fand die letzte Suche nur deshalb keinen Weg, weil die Kamera selbst feststeckt? Dann hilft auch kein anderes Ziel. */
  fest = false;

  constructor(set: Setting) {
    this.set = set;
    this.jetzt = halt(set);
    this.dann = halt(set);
  }
  /**
   * Verändert `pos` so, dass `look` zu sehen ist. `cut` gilt im ersten Bild einer Einstellung, `free` für Einstellungen,
   * die ihren Weg selbst verantworten (`Shot.free`); dort bleibt alles unberührt. Mit `still` bleibt der Platz vom Schnitt stehen.
   */
  apply(pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera, dt: number, cut: boolean, free: boolean, still = false): void {
    const { evade, at: a, rate: r } = this.jetzt;
    if (free) return evade.reset();
    if (cut) {
      for (const _ of this.platz(this.jetzt, pos, look, cam));
      return;
    }
    const now: Aim = viewOf(pos, look);
    if (dt > 0) {
      const k = 1 - Math.exp(-3 * dt);
      for (const q of ['x', 'y', 'z', 'yaw', 'pitch', 'dist'] as const) {
        const d = now[q] - a[q];
        r[q] += ((q === 'yaw' ? wrap(d) : d) / dt - r[q]) * k;
      }
    }
    Object.assign(a, now);
    const lim = grenzen(now.pitch);
    evade.update(dt, voraus(this.jetzt), rahmen(cam, now.dist), lim, this.prepare, !still);
    this.stelle(evade, a, lim, pos, look);
  }
  private readonly prepare = (t: number): void => this.set.sight.movers(this.set.movers(Math.max(0, t)));
  /** Sucht den besten Platz für den Beginn einer Einstellung und setzt `pos` dorthin, über mehrere Bilder verteilt. */
  private *platz(h: Halt, pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera): Generator<void, void, void> {
    const now: Aim = viewOf(pos, look), lim = grenzen(now.pitch);
    Object.assign(h.rate, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 0 });
    Object.assign(h.at, now);
    yield* h.evade.wähle(voraus(h), rahmen(cam, now.dist), lim, this.prepare);
    this.stelle(h.evade, h.at, lim, pos, look);
  }
  /** Wohin eine Einstellung gerade gehört, wenn das zuletzt gefundene Ausweichen weiter gilt: das Ziel eines Flugs, das sich unterwegs bewegen darf. */
  ziel(pos: THREE.Vector3, look: THREE.Vector3, free: boolean): View {
    const v = viewOf(pos, look);
    if (!free) this.stelle(this.jetzt.evade, v, grenzen(v.pitch), pos, look);
    return viewOf(pos, look);
  }
  private stelle(e: Evader, v: View, lim: Limits, pos: THREE.Vector3, look: THREE.Vector3): void {
    const yaw = v.yaw + e.yaw, pitch = clamp(v.pitch + e.pitch, lim.pitch[0], 1.42), d = v.dist * Math.exp(e.near), { half: [hx, hz], height } = this.set.sight.terrain;
    pos.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * Math.cos(pitch) * d);
    if (Math.abs(pos.x) <= hx && Math.abs(pos.z) <= hz && !this.set.sight.inHollow(pos.x, pos.y, pos.z)) pos.y = Math.max(pos.y, height(pos.x, pos.z) + 0.75);
  }
  /** Gibt es für diese Einstellung einen freien Platz? Die laufende bleibt unberührt. */
  sees(pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera): boolean {
    for (const _ of this.platz(this.dann, pos, look, cam));
    return !this.blind(pos, look, cam);
  }
  /** Ist diese Stelle von hier aus zu sehen? Was erst dicht vor ihr im Weg ist, etwa eine Theke, zählt nicht. */
  sieht(pos: THREE.Vector3, { x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): boolean {
    return this.set.sight.clear(pos.x, pos.y, pos.z, x, y, z, undefined, 0.9);
  }
  /** Liegen alle diese Stellen in freier Luft? */
  luft(weg: readonly THREE.Vector3[]): boolean {
    this.prepare(0);
    return !weg.some((p) => this.set.sight.crowded(p.x, p.y, p.z, 0.4));
  }
  /** Steht gerade eine Wand vor der Kamera, oder die Kamera in etwas? Was erst nahe beim Ziel im Weg ist, gehört meist zu ihm. */
  blind(pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera): boolean {
    const { sight } = this.set, { yaw, pitch, dist } = viewOf(pos, look), h = Math.tan((cam.fov * Math.PI) / 360) * dist;
    sight.movers(this.set.movers(0));
    if (sight.crowded(pos.x, pos.y, pos.z, 0.1)) return true;
    const zu = PROBEN.filter(([a, b]) => {
      const u = a * h * Math.min(1.5, cam.aspect), v = b * h, up = -Math.sin(pitch) * v;
      return !sight.clear(pos.x, pos.y, pos.z, look.x + Math.cos(yaw) * u + Math.sin(yaw) * up, look.y + Math.cos(pitch) * v, look.z - Math.sin(yaw) * u + Math.cos(yaw) * up, undefined, 0.6);
    });
    return zu.length >= 3;
  }
  /**
   * Sucht einen Flug über den Tisch, der überall Luft um sich hat und auf dem freien Platz vor `look` landet. Verteilt sich über viele Bilder, damit keines davon stockt;
   * die laufende Einstellung geht solange weiter. Am Ende der Flug oder null: Hier führt keiner ruhig hinüber. Wer abhebt, ruft `übernimm`.
   */
  *suche(from: View, pos: THREE.Vector3, look: THREE.Vector3, cam: THREE.PerspectiveCamera, free: boolean): Generator<void, Flug | null, void> {
    this.fest = false;
    if (free) this.dann.evade.reset();
    else {
      yield* this.platz(this.dann, pos, look, cam);
      if (this.blind(pos, look, cam)) return null;
      yield;
    }
    return yield* this.bogen(from, viewOf(pos, look), cam);
  }
  /** Führt eine Suche ein Bild lang weiter. */
  weiter(suche: Generator<void, Flug | null, void>): IteratorResult<void, Flug | null> {
    const { sight } = this.set, bis = sight.geprüft + HAPPEN;
    let r = suche.next();
    while (!r.done && sight.geprüft < bis) r = suche.next();
    return r;
  }
  /** Ab jetzt gilt das Ausweichen, das die letzte Suche fand. */
  übernimm(): void {
    [this.jetzt, this.dann] = [this.dann, this.jetzt];
  }
  private *bogen(from: View, to: View, cam: THREE.PerspectiveCamera): Generator<void, Flug | null, void> {
    const { sight } = this.set, end = { ...to, yaw: from.yaw + wrap(to.yaw - from.yaw) }, half = Math.tan((cam.fov * Math.PI) / 360);
    const v = { ...from }, look = new THREE.Vector3(), hin = new THREE.Vector3(), war = new THREE.Vector3(), N = 180, weg = Array.from({ length: N + 1 }, () => new THREE.Vector3());
    const { half: [hx, hz], height } = sight.terrain, { rim } = this.set, steil = Math.max(STEIL, from.pitch, to.pitch) + 1e-6;
    if (to.pitch > ZU_STEIL) return null;
    /** So viele der fünf Blicke von `p` in Richtung `v` enden dicht vor der Kamera. */
    const dicht = (p: THREE.Vector3): number => {
      const h = v.dist * half, b = h * Math.min(1.5, cam.aspect);
      return PROBEN.filter(([q, t]) => !sight.clear(p.x, p.y, p.z, v.x + Math.cos(v.yaw) * q * b, v.y + t * h, v.z - Math.sin(v.yaw) * q * b, undefined, Math.min(1, DICHT / v.dist))).length;
    };
    let best: Flug | null = null, güte = Infinity, steckt = false;
    for (const heraus of [HERAUS, GANZ_HERAUS]) for (const [hub, tilt] of heraus === HERAUS || (!best && steckt) ? WEGE : []) {
      const arc = new Arc(from, end, half, HOCH, tilt, hub), dauer = new Float32Array(N), nah = new THREE.Box3();
      let free = true, zu = 0;
      for (let i = 0; i <= N && free; i++) {
        const pos = weg[i]!;
        arc.at(i / N, v);
        standOf(v, pos, look);
        const am = Math.abs(pos.x) < hx - 2 && Math.abs(pos.z) < hz - 2, hoch = pos.y - (am ? height(pos.x, pos.z) : rim);
        free = v.pitch <= steil && Math.abs(pos.z) < hz + WALL && (am || hoch > RAND * Math.min(1, i * 0.02, (N - i) * 0.02));
        look.sub(pos).normalize();
        if (i) dauer[i - 1] = Math.max(pos.distanceTo(war) / Math.max(0.12 * v.dist, Math.min(v.dist, 4 + 2 * hoch) * TEMPO), look.angleTo(hin) / DREHT);
        war.copy(pos);
        hin.copy(look);
        nah.expandByPoint(pos);
      }
      if (!free) continue;
      // Von den bewegten Körpern zählt nur, was an diesem Weg steht. Dazu gehören auch die Häuser der Bleistiftallee.
      const da = this.set.movers(0).filter((m) => { const r = 1 + (m.kind === 'kegel' ? m.r0 : Math.hypot(m.w, m.d) / 2); return m.x > nah.min.x - r && m.x < nah.max.x + r && m.z > nah.min.z - r && m.z < nah.max.z + r && m.y1 > nah.min.y - 1; });
      sight.movers(da);
      let rest = SCHRITT;
      const eng = (x: number, y: number, z: number, r: number): boolean => (rest--, sight.crowded(x, y, z, r));
      // Wer die freie Kamera in einen Baum oder dicht an eine Wand gestellt hat, kommt dort auch wieder heraus.
      const a = weg[0]!, drin = (steckt = eng(a.x, a.y, a.z, 0.1));
      // Erst in großen Schritten: Die meisten Wege scheiden schon dabei aus.
      for (const schritt of [6, 1]) for (let i = 0, noch = drin; i <= N && free; i += schritt) {
        const b = weg[i]!, c = weg[Math.max(0, i - 1)]!, r = Math.min(0.6, 0.1 + Math.min(i, N - i) * 0.05);
        // Wo es schnell geht, liegen die Stützstellen weit auseinander. Dazwischen passte ein Baum.
        const n = schritt === 1 && i ? Math.ceil(b.distanceTo(c) / 0.7) || 1 : 1;
        // An den Enden steht die Kamera, wo die Einstellung sie haben will, manchmal dicht an einer Wand.
        for (let k = 1; k <= n && free; k++) {
          const d = b.distanceTo(a);
          if (noch && d < HERAUS) continue;
          const stößt = eng(lerp(c.x, b.x, k / n), lerp(c.y, b.y, k / n), lerp(c.z, b.z, k / n), r);
          noch &&= stößt && d < heraus;
          free = !stößt || noch;
        }
        if (rest > 0) continue;
        yield;
        sight.movers(da);
        rest = SCHRITT;
      }
      if (!free) continue;
      // Lieber ein Weg, auf dem nicht lange ein Dach dicht vor der Kamera das Bild füllt, und keine Hauswand.
      for (let i = 6; i < N; i += 6) {
        arc.at(i / N, v);
        const n = dicht(weg[i]!);
        zu += n >= 3 ? 3 : n === 2 ? 0.6 : 0;
      }
      const flug = new Flug(arc, dauer), g = flug.T + zu * 2;
      if (heraus > HERAUS) {
        let blind = 0;
        for (let t = 0; t < flug.T && blind <= BLIND; t += 0.1) {
          flug.at(t, v);
          standOf(v, hin, look);
          if (hin.distanceTo(a) > HERAUS && dicht(hin) >= 3) blind += 0.1;
        }
        if (blind > BLIND) continue;
      }
      if (g < güte) [best, güte] = [flug, g];
      if (güte < ZÜGIG) break;
      yield;
    }
    this.fest = !best && steckt;
    return best;
  }
}
/** Der Wunsch in `t` Sekunden, wenn es so weitergeht */
const voraus = ({ at, rate }: Halt) => (t: number, o: Aim): void => {
  for (const q of ['x', 'y', 'z', 'yaw', 'pitch', 'dist'] as const) o[q] = at[q] + rate[q] * t;
  o.dist = Math.max(3, o.dist);
};
const rahmen = (cam: THREE.PerspectiveCamera, dist: number): Frame => {
  const half = Math.tan((cam.fov * Math.PI) / 360), small = Math.min(1.4, dist * half * 0.12);
  return { wide: small, tall: Math.min(small, 0.8), half, aspect: cam.aspect };
};
