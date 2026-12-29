import * as THREE from 'three';
import { clamp, damp } from '../../core/math.ts';
import { FLOSS, PROGRAMM, RUHIG, ziel, type Farbe, type Rakete } from '../../sim/feuerwerk.ts';
import type { World } from '../../sim/world.ts';
import { SEA } from '../../world/table/shapes.ts';
import { Geo } from '../geo.ts';
import type { Lamp } from '../lightmap.ts';
import { matMoving } from '../material.ts';
import { JE, kügelchen, rakete, schein } from './arten.ts';
import { Funken } from './funken.ts';
import { Publikum } from './publikum.ts';

/** So weit kommt der Himmel dem Licht einer Rakete höchstens entgegen. */
const HÖCHSTES = 1;
/** Deck des Floßes über dem Meer */
const DECK = 0.62;
type Satz = { readonly zahlen: Float32Array; /** Weltzeit des Starts */ readonly start: number; readonly ende: number; /** Wann, wo und in welcher Farbe es die Welt beleuchtet */ readonly platzt: number; readonly x: number; readonly z: number; readonly c: readonly [number, number, number]; readonly stark: number; /** So lange leuchtet es gleichmäßig, bevor es verglüht */ readonly hält: number };
/** So lange leuchtet nach dem Platzen höchstens etwas. */
const LÄNGSTE = 8.5;
/** Im Hochformat ist der Himmel schmal und hoch: Was sonst nebeneinander steht, steht dort übereinander. */
const gestapelt = (q: Rakete): { x: number; y: number; z: number } => ({ x: FLOSS.x + q.x * 0.26, y: q.y + 15 + q.x * 0.45, z: FLOSS.z });
const FEST: readonly Farbe[] = ['gold', 'rot', 'grün', 'blau', 'gold', 'violett', 'silber'];

/** Das große Feuerwerk über dem Meer und das kleine, wenn ein Viertel feiert. Was zu sehen ist, folgt allein aus der Laufzeit in `events`. */
export class Feuerwerk {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = Array.from({ length: 4 }, () => ({ x: 0, z: 0, r: 60, color: new THREE.Color(), q: -1, power: 0 }));
  /** Farbiges Licht vom Himmel auf Schnee und Dächer */
  readonly schein = new THREE.Color(0, 0, 0);
  readonly publikum = new Publikum();
  /** Eine Rakete hebt ab. `ort`: wo sie platzt, `nr`: die wievielte. Wer später dazukommt, hört nichts nach. */
  onRakete: (q: Rakete, ort: { readonly x: number; readonly y: number; readonly z: number }, nr: number) => void = () => {};
  /** Ein Kügelchen über einem Viertel platzt. */
  onKnall: (x: number, y: number, z: number) => void = () => {};
  private readonly funken = new Funken();
  private sätze: Satz[] = [];
  private welt: World | null = null;
  /** Laufzeiten im letzten Bild */
  private davor = { groß: -1, fest: -1 };
  /** Weltzeit, ab der die Grafikkarte zählt: Große Zahlen wären dort zu ungenau. */
  private null = 0;

  constructor() {
    this.group.add(floß(), this.funken.group, this.publikum.sofa);
  }
  /** `hoch`: Bild im Hochformat */
  update(w: World, dt: number, calm: boolean, hoch: boolean): void {
    if (this.welt !== w) {
      this.welt = w;
      this.sätze = [];
      this.davor = { groß: -1, fest: -1 };
      this.funken.fülle([]);
    }
    const t = w.time, n = this.sätze.length;
    this.sätze = this.sätze.filter((s) => s.ende > t);
    const alt = this.sätze.length;
    const raketen = [...(calm ? RUHIG : PROGRAMM), ...w.events.eigene];
    this.große(w, raketen, hoch, calm);
    this.publikum.update(t, w.events.t.feuerwerk!, raketen, calm);
    this.kleine(w, calm);
    if (this.sätze.length !== n || this.sätze.length !== alt) {
      this.null = t;
      this.funken.fülle(this.sätze.map((s) => ({ zahlen: s.zahlen, ab: s.start - t })));
    }
    this.funken.zeit(t - this.null, calm);
    this.leuchte(t, dt, calm);
  }
  private große(w: World, raketen: readonly Rakete[], hoch: boolean, calm: boolean): void {
    const t = w.events.t.feuerwerk!, vor = t < this.davor.groß ? -1 : this.davor.groß;
    this.davor.groß = t;
    if (t < 0) return;
    raketen.forEach((q, i) => {
      // Wer später dazukommt, sieht noch, was gerade in der Luft ist.
      if (q.ab <= vor || q.ab > t || t > q.ab + q.steigt + (q.dauer ?? LÄNGSTE)) return;
      const eigen = w.events.eigene.includes(q), ort = hoch && !eigen ? gestapelt(q) : ziel(q);
      const mit = calm && !q.sanft ? { ...q, sanft: true as const } : q;
      this.starte(mit, ort, w.time - (t - q.ab), 100 + i);
      if (t - q.ab < 0.25) this.onRakete(mit, q.art === 'fontäne' ? { ...FLOSS, y: SEA.level + DECK } : ort, i);
    });
  }
  private starte(q: Rakete, { x, y, z }: { x: number; y: number; z: number }, start: number, seed: number): void {
    const zahlen = rakete(q, [FLOSS.x + clamp(q.x / 18, -1.8, 1.8) * (q.art === 'fontäne' ? 4 : 1), SEA.level + DECK + 0.6, FLOSS.z], [x, y, z], seed);
    this.sätze.push({ zahlen, start, ende: start + leben(zahlen), platzt: start + q.steigt, x, z, c: schein(q.farbe), stark: q.art === 'blindgänger' ? 0 : q.art === 'fontäne' ? 0.3 : q.sanft ? 0.5 : q.groß, hält: q.dauer ?? 0 });
  }
  private kleine(w: World, calm: boolean): void {
    const { fest } = w.events, t = fest?.t ?? -1, vor = t < this.davor.fest ? -1 : this.davor.fest;
    this.davor.fest = t;
    if (!fest) return;
    // Bis Sekunde 13 alle anderthalb Sekunden eins, ruhig nur jedes zweite, reihum um die Mitte des Viertels
    for (let i = 0; i < 9; i += calm ? 2 : 1) {
      const ab = 0.4 + i * 1.4;
      if (ab <= vor || ab > t || t > ab + 3) continue;
      const a = i * 2.39996, x = fest.at[0] + Math.cos(a) * 8, y = 20 + ((i * 0.618) % 1) * 6, z = fest.at[1] + Math.sin(a) * 5, farbe = FEST[i % FEST.length]!, zahlen = kügelchen(farbe, [x, y, z], 40 + i, calm), start = w.time - (t - ab);
      this.sätze.push({ zahlen, start, ende: start + leben(zahlen), platzt: start, x, z, c: schein(farbe), stark: 0.3, hält: 0 });
      this.onKnall(x, y, z);
    }
  }
  /** Alle Lichter zusammen steigen und fallen nur sanft: Auch im Finale wird die Welt heller, aber sie blitzt nicht. */
  private leuchte(t: number, dt: number, calm: boolean): void {
    const soll = [0, 0, 0];
    for (const l of this.lamps) l.power = damp(l.power, 0, 2.2, dt);
    for (const [i, s] of this.sätze.entries()) {
      const a = t - s.platzt;
      if (a < 0) continue;
      const k = s.stark * Math.min(1, a / (calm ? 1.2 : 0.2)) * Math.exp(-Math.max(0, a - s.hält) * (calm ? 0.45 : 0.9));
      for (let j = 0; j < 3; j++) soll[j]! += s.c[j]! * k;
      const l = this.lamps[i % this.lamps.length]!;
      Object.assign(l, { x: s.x, z: s.z, r: 30 + 34 * s.stark, power: damp(l.power, 1.1 * k, 9, dt) });
      l.color.setRGB(...s.c);
    }
    const m = Math.max(...soll), zuviel = m > HÖCHSTES ? HÖCHSTES / m : 1, e = 1 - Math.exp(-dt * (calm ? 2 : 6));
    (['r', 'g', 'b'] as const).forEach((j, i) => (this.schein[j] += (soll[i]! * zuviel - this.schein[j]) * e));
  }
}
/** Wann der letzte Funke erlischt */
function leben(z: Float32Array): number {
  let e = 0;
  for (let i = 0; i < z.length; i += JE) e = Math.max(e, z[i + 3]! + z[i + 7]!);
  return e;
}
/** Floß mit Abschussrohren und einer Laterne an jeder Seite */
function floß(): THREE.Mesh {
  const g = new Geo();
  g.snow = 0.35;
  for (let i = 0; i < 7; i++) g.cyl(0.3, 0.3, 5.6, 0, DECK - 0.62 - 2.55, -1.8 + i * 0.6, i % 2 ? 0x8a6238 : 0x9b7044, { rz: Math.PI / 2 }, 9);
  for (const x of [-2.1, 2.1]) g.box(0.3, 0.14, 4.3, x, DECK - 0.36, 0, 0x6d4a2a);
  g.snow = 0;
  for (let i = 0; i < 7; i++) {
    const x = -1.5 + i * 0.5;
    g.cyl(0.17, 0.17, 0.9 + (i % 2) * 0.25, x, DECK - 0.25, -0.35, [0xb3332b, 0x2d5f8a, 0xd9a441][i % 3]!, { rz: -x * 0.09 }, 9);
  }
  g.box(3.8, 0.22, 0.5, 0, DECK - 0.24, -0.35, 0x5b3d22);
  for (const x of [-2.4, 2.4]) g.beam([x, DECK - 0.3, 1.5], [x, DECK + 1.5, 1.5], 0.05, 0x3a2a1c).ball(0.17, x, DECK + 1.5, 1.5, 0xffc46a, { glow: -2.4 }, 8);
  const m = g.mesh(matMoving);
  m.name = 'feuerwerksfloß';
  m.position.set(FLOSS.x, SEA.level, FLOSS.z);
  return m;
}
