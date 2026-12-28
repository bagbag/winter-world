import { TAU, clamp, lerp, smooth } from '../core/math.ts';
import { FLOOR, Track, within, type V3 } from './fabrikmass.ts';
import type { Elf, ToyKind } from './workshop.ts';
import type { World } from './world.ts';

/**
 * Wenn die Wichtel schlafen, klettern fünf Spielzeuge aus dem Prüfregal und tanzen. Schaut jemand herein, bleibt ihre Uhr stehen: Stopp!
 * Später sucht der Teddy einen weichen Platz, und die Nachtwache trägt ihn am Morgen zurück.
 *
 * Jede Haltung folgt allein aus Station und Zeit, deshalb springt nichts und es braucht keinen Zufall.
 * `start` beginnt an einer Station, `frei = false` verhindert, dass die Nacht von selbst weitergeht. So führt eine Folge sie:
 * Der Teddy bleibt dann wach, bis man ihn ruft, wartet an `hält`, und wer umgefallen ist, bleibt liegen.
 */
export type Station = 'regal' | 'wach' | 'sprung' | 'unten' | 'tanz' | 'allein' | 'küche' | 'schoß' | 'getragen' | 'abgestellt' | 'heim';
export type Haltung = { x: number; y: number; z: number; rx: number; ry: number; rz: number; /** Wie weit die Augen zu sind, 0…1, nur beim Teddy */ zu: number };

/** `hue` wie im Regal, `h`/`b`/`t`: halbe Höhe, Breite und Tiefe beim Umfallen */
type Figur = { kind: ToyKind; fach: V3; ry: number; hue: number; platz: readonly [number, number, number]; h: number; b: number; t: number };
const E = FLOOR[0], G = FLOOR[1];
/** Maßstab der Spielzeuge im Regal */
export const KLEIN = 0.85;
export const FIGUREN: readonly Figur[] = [
  { kind: 'teddy', fach: [-78.2, E + 2.35, 65.55], ry: -0.36, hue: 0, platz: [-74, 73.3, 0], h: 0.39, b: 0.26, t: 0.21 },
  { kind: 'pferd', fach: [-74.6, E + 1.4, 65.55], ry: 0.18, hue: 0.48, platz: [-75.65, 73.2, -0.5], h: 0.42, b: 0.42, t: 0.17 },
  { kind: 'kreisel', fach: [-75.5, E + 1.4, 65.55], ry: -0.18, hue: 0.11, platz: [-72.4, 73.1, 0], h: 0.38, b: 0.225, t: 0.225 },
  { kind: 'bahn', fach: [-78.2, E + 1.4, 65.55], ry: -0.36, hue: 0, platz: [-73.1, 73.3, Math.PI / 2], h: 0.33, b: 0.37, t: 0.2 },
  { kind: 'steine', fach: [-76.4, E + 1.4, 65.55], ry: 0.36, hue: 0.74, platz: [-71.5, 73.3, 0.2], h: 0.32, b: 0.35, t: 0.18 },
];
const RUND = 0.9, SPRUNG = 1.9, STAFFEL = 0.35, UNTEN = 5;
const SPRUNG_ALLE = SPRUNG + STAFFEL * (FIGUREN.length - 1) + 0.2;
/** Mandels Schoß im roten Sessel */
export const SCHOSS: V3 = [-77.24, G + 0.4, 71.36];

/* Weg des Teddys: übers Band, die Leiter hinauf, in die Kakaoküche, auf den Schoß */
const bogen = (a: V3, b: V3, hoch: number): V3[] => Array.from({ length: 13 }, (_, i) => a.map((v, k) => lerp(v, b[k]!, i / 12) + (k === 1 ? Math.sin((i / 12) * Math.PI) * hoch : 0)) as V3);
const VORN: V3[] = [[-74, E, 73.3], ...bogen([-76.3, E, 72.6], [-76.6, E, 69.8], 2.6), [-77.4, E, 68.6], [-85.8, E, 68.6], [-85.8, E, 66.5], [-85.8, G, 66.5], [-85.8, G, 68], [-84, G, 68.6]];
const HINTEN: V3[] = [[-79.6, G, 69], ...bogen([-78.3, G, 71.4], SCHOSS, 0.55)];
const WEG = new Track([...VORN, ...HINTEN]);
const bis = (n: number): number => new Track([...VORN, ...HINTEN].slice(0, n)).len;
const TUER = bis(VORN.length), HOPS: readonly (readonly [number, number])[] = [[bis(2), bis(14)], [bis(VORN.length + 2), WEG.len]];
/** Wo er auf seinem Weg warten kann: am Tanzplatz, vor dem Band, in der Küchentür, vor Mandels Sessel */
const HALTE = { platz: 0, band: HOPS[0]![0] - 0.05, tür: TUER, sessel: HOPS[1]![0] - 0.05 };
export type Halte = keyof typeof HALTE;
const TEMPO = 1.1, SCHAUEN = 3;

export class Spielnacht {
  station: Station = 'regal';
  /** Sekunden in dieser Station, steht beim Erstarren still */
  t = 0;
  /** Sekunden seit „Stopp!“, −1 = niemand schaut */
  starr = -1;
  /** Sekunden, seit der Schreck vorbei ist, −1 = tanzt oder steht wieder */
  plumps = -1;
  /** Das wievielte „Stopp!“ dieser Nacht */
  mal = 0;
  frei = true;
  /** Hier wartet der Teddy auf seinem Weg */
  hält: Halte | null = null;
  /** So weit hat er auf dem Schoß die Augen zu, 0…1; null: wie von selbst */
  augen: number | null = null;
  /** Sekunden, seit jemand den Kreisel gerade gerückt hat, −1 = niemand */
  gerade = -1;
  /** Die anderen vier: machen mit, liegen müde da, springen zurück oder stehen im Regal */
  andere: 'mit' | 'müde' | 'heim' = 'mit';
  private heimT = 0;
  /** Tanzzeit; sie läuft nur, wenn getanzt wird */
  private takt = 0;
  private träger: Elf | null = null;
  private readonly w: World;
  constructor(w: World) {
    this.w = w;
  }

  /** Beginnt an dieser Station, wie von selbst dorthin gekommen. */
  start(s: Exclude<Station, 'getragen' | 'abgestellt'>): void {
    this.weiter(s);
    this.starr = this.plumps = this.gerade = -1;
    this.hält = this.augen = null;
    this.takt = s === 'tanz' ? UNTEN + 4 : 0;
    this.andere = s === 'allein' || s === 'küche' || s === 'schoß' || s === 'heim' ? 'müde' : 'mit';
    if (s === 'küche') this.t = TUER / TEMPO;
  }
  /** Steht schon vor dem Sessel und schaut hinauf. */
  vorDenSessel(): void {
    this.start('küche');
    this.hält = 'sessel';
    this.t = HALTE.sessel / TEMPO + SCHAUEN;
  }
  /** Nach einem Sprung der Uhr steht alles dort, wo es um diese Zeit hingehört. */
  stelle(h: number): void {
    this.mal = 0;
    this.start(!this.frei ? 'regal' : within(h, 23.5, 1.8) ? 'tanz' : within(h, 3, 4.6) ? 'schoß' : 'regal');
  }
  /** Die Nachtwache nimmt den Teddy vom Schoß und stellt ihn später ins Fach. */
  hol(e: Elf): void {
    this.träger = e;
    this.weiter('getragen');
  }
  stell(): void {
    this.weiter('abgestellt');
  }
  /** In der Prüfabteilung ist etwas los */
  get wach(): boolean {
    return this.andere === 'mit' && this.station !== 'regal';
  }
  /** Der Teddy sucht einen weichen Platz */
  get unterwegs(): boolean {
    return this.station === 'allein' || this.station === 'küche';
  }

  private weiter(s: Station): void {
    this.station = s;
    this.t = 0;
  }
  private jemand(nah: (e: Elf) => boolean): boolean {
    return this.w.workshop.elves.some((e) => !e.asleep && e.z > 60 && e !== this.träger && nah(e));
  }
  private get schaut(): boolean {
    if (this.unterwegs && this.t > 0) {
      const p = WEG.at(this.strecke);
      return this.jemand((e) => Math.abs(e.y - p[1]) < 2 && Math.abs(e.x - p[0]) < 5);
    }
    return this.jemand((e) => e.floor === 0 && e.x > -80.6);
  }
  private get wartet(): boolean {
    return this.unterwegs && this.hält !== null && this.strecke >= HALTE[this.hält];
  }
  private get strecke(): number {
    // Vor der Küchentür bleibt er kurz stehen und staunt
    const d = this.t * TEMPO;
    return d < TUER ? d : Math.max(TUER, d - SCHAUEN * TEMPO);
  }

  step(dt: number): void {
    const h = this.w.hour, leer = (x: number): boolean => !this.jemand((e) => e.floor === 0 && e.x > x);
    if (this.station === 'regal' && this.andere === 'mit') {
      if (!this.frei || !within(h, 22.7, 0.8) || !leer(-90)) return;
      this.mal = 0;
      this.weiter('wach');
    }
    if (this.andere === 'heim') this.heimT += dt;
    if (this.gerade >= 0) this.gerade += dt;
    if (this.andere === 'müde' && this.frei && this.plumps < 0 && within(h, 4, 12) && leer(-90)) {
      this.andere = 'heim';
      this.heimT = 0;
      if (this.station === 'tanz' || (this.station === 'allein' && this.t === 0)) this.weiter('heim');
    }
    if (this.andere === 'heim' && this.heimT > SPRUNG_ALLE + 0.6 && (this.station === 'regal' || this.station === 'heim')) {
      this.start('regal');
      return;
    }
    const s = this.station, tanzt = s === 'unten' || s === 'tanz', hüpft = s === 'sprung' || (this.unterwegs && HOPS.some(([a, b]) => this.strecke > a && this.strecke < b));
    if (this.starr >= 0) {
      this.starr += dt;
      if (this.schaut) return;
      this.starr = -1;
      this.plumps = tanzt ? 0 : -1;
    } else if (this.plumps >= 0) {
      this.plumps += dt;
      if (this.schaut && this.plumps < 0.7) this.plumps = -1, this.starr = 0.5;
      if (this.plumps < 4 || !this.frei) return;
      this.plumps = -1;
      if (this.frei && within(h, 1, 12)) {
        this.andere = 'müde';
        this.weiter('allein');
      }
      return;
    } else if (!hüpft && (tanzt || s === 'wach' || this.unterwegs) && this.schaut) {
      this.starr = 0;
      if (tanzt) this.mal++;
      return;
    }
    if (s === 'allein' && this.t === 0) {
      // Los geht es erst, wenn die Leiter frei und niemand mehr unten ist
      if (this.frei && (!within(h, 22, 3.2) || this.jemand((e) => e.y < FLOOR[2] - 0.6 && e.x > -97))) return;
    }
    if (tanzt) this.takt += dt;
    if (this.wartet) return;
    this.t += dt;
    if (s === 'wach' && this.frei && this.t > 8 && leer(-90)) this.weiter('sprung');
    else if (s === 'sprung' && this.t > SPRUNG_ALLE) {
      this.weiter('unten');
      this.takt = 0;
    } else if (s === 'unten' && this.takt > UNTEN) this.weiter('tanz');
    else if (s === 'allein' && this.strecke >= TUER) this.station = 'küche';
    else if (s === 'küche' && this.strecke >= WEG.len) this.weiter('schoß');
    else if (s === 'abgestellt' && this.t > 1.2) {
      this.träger = null;
      this.weiter('regal');
      if (this.andere === 'müde') this.andere = 'heim', this.heimT = 0;
    }
  }

  /** Haltung der Figur `i` aus `FIGUREN` */
  haltung(i: number): Haltung {
    const f = FIGUREN[i]!, s = this.station, still = this.imFach(f);
    if (i && this.andere === 'müde') return this.kippe(f, this.liegt(i));
    if (i && this.andere === 'heim') return this.sprung(f, this.liegt(i), 1 - (this.heimT - 0.3 - i * STAFFEL) / SPRUNG);
    if (s === 'regal') return still;
    if (s === 'wach') {
      if (i) return still;
      // Er rückt nach links, er rückt nach rechts, er seufzt
      const k = smooth(0.8, 1.6, this.t) * (1 - smooth(6.6, 7.6, this.t)), wo = smooth(2, 2.6, this.t) - 2 * smooth(3.6, 4.4, this.t) + smooth(5.6, 6.2, this.t);
      return { ...still, x: still.x + wo * 0.11, ry: still.ry * (1 - k), rz: Math.sin(this.t * 9) * 0.09 * k * (Math.sin(this.t * 1.7) > 0 ? 1 : 0.2) * Math.abs(Math.sin(this.t * 1.7)) };
    }
    if (s === 'sprung') return this.sprung(f, this.steht(f), (this.t - i * STAFFEL) / SPRUNG);
    if (s === 'heim') return this.sprung(f, this.steht(f), 1 - (this.heimT - 0.3) / SPRUNG);
    if (s === 'unten' || s === 'tanz') return this.kippe(f, this.tanz(i));
    if (this.unterwegs) return this.kippe(f, this.läuft());
    const lap: Haltung = { x: SCHOSS[0], y: SCHOSS[1], z: SCHOSS[2], rx: 0, ry: -0.6, rz: 0, zu: this.augen ?? Math.max(smooth(13.4, 14, this.t), this.t > 5 ? smooth(0.9, 0.95, Math.sin(this.t * 1.9)) : 0) };
    if (s === 'schoß') return lap;
    const e = this.träger!, arm: Haltung = { x: e.x + Math.sin(e.heading) * 0.42, y: e.y + 0.72, z: e.z + Math.cos(e.heading) * 0.42, rx: 0, ry: e.heading, rz: 0, zu: 1 };
    if (s === 'getragen') return this.zwischen(lap, arm, smooth(0, 1, this.t), 0.5);
    return this.zwischen(arm, still, smooth(0, 1.1, this.t), 0.3);
  }

  private imFach(f: Figur): Haltung {
    return { x: f.fach[0], y: f.fach[1], z: f.fach[2], rx: 0, ry: f.ry, rz: 0, zu: 0 };
  }
  private steht(f: Figur): Haltung {
    return { x: f.platz[0], y: E, z: f.platz[1], rx: 0, ry: f.platz[2], rz: 0, zu: 0 };
  }
  private zwischen(a: Haltung, b: Haltung, k: number, hoch = 0): Haltung {
    const m = (n: 'x' | 'y' | 'z' | 'rx' | 'rz'): number => lerp(a[n], b[n], k), dreh = ((b.ry - a.ry + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return { x: m('x'), y: m('y') + Math.sin(k * Math.PI) * hoch, z: m('z'), rx: m('rx'), ry: a.ry + dreh * k, rz: m('rz'), zu: lerp(a.zu, b.zu, k) };
  }
  /** Aus dem Fach nach vorn rutschen, dann im Bogen über Gang und Band. Rückwärts geht es genauso. */
  private sprung(f: Figur, unten: Haltung, u: number): Haltung {
    const fach = this.imFach(f), rand = { ...fach, z: 66.4 }, k = clamp(u);
    if (k < 0.22) return this.zwischen(fach, rand, smooth(0, 0.22, k));
    const q = (k - 0.22) / 0.78, p = this.zwischen(rand, this.kippe(f, unten), q, 2.3);
    return { ...p, ry: p.ry + smooth(0, 1, q) * TAU };
  }
  /** Beim Kippen bleibt die Figur auf dem Boden liegen, statt hineinzusinken. */
  private kippe(f: Figur, p: Haltung): Haltung {
    const h = f.h * KLEIN, sz = Math.sin(p.rz), sx = Math.sin(p.rx);
    return {
      ...p, x: p.x + sz * h * Math.cos(p.ry) - sx * h * Math.sin(p.ry), z: p.z - sz * h * Math.sin(p.ry) - sx * h * Math.cos(p.ry),
      y: p.y + h * (1 - Math.cos(p.rz) * Math.cos(p.rx)) + Math.abs(sz) * (f.b * KLEIN - h) + Math.abs(sx) * (f.t * KLEIN - h),
    };
  }
  /** Am Platz wippen, nach fünf Sekunden richtig tanzen; dazu Erstarren und Umfallen */
  private tanz(i: number): Haltung {
    const p = this.schritt(i);
    if (this.starr < 0 && this.plumps < 0) return p;
    const starr = this.verrückt(i, p), weit = Math.hypot(starr.x - p.x, starr.z - p.z) > 0.3 ? 0.6 : 0.12;
    if (this.starr >= 0) return this.zwischen(p, starr, smooth(0, 0.4, this.starr), weit);
    const q = this.plumps, liegt = this.liegt(i);
    if (q < 2.6 || !this.frei) return this.zwischen(starr, liegt, smooth(0.9, 1.25, q), 0.05);
    // Der Teddy steht auf und bleibt wach, die anderen nur, solange die Nacht noch jung ist
    const müde = this.frei && within(this.w.hour, 1, 12);
    return müde && i ? liegt : this.zwischen(liegt, müde ? this.steht(FIGUREN[0]!) : p, smooth(2.7, 3.8, q), 0.1);
  }
  private schritt(i: number): Haltung {
    const f = FIGUREN[i]!, p = this.steht(f), t = this.takt, v = Math.max(0, t - UNTEN), k = smooth(0, 2.5, v), lauf = v < 2 ? (v * v) / 4 : v - 1, wipp = smooth(0.4 * i, 0.4 * i + 0.8, t);
    const auf = Math.abs(Math.sin(t * 3.6 + (i % 2) * 0.6)) * wipp, hin = Math.sin(t * 3.6 + (i % 2) * 0.6) * wipp;
    p.y += auf * (f.kind === 'bahn' ? 0.02 : lerp(0.05, 0.14, k));
    p.rz = hin * lerp(0.06, 0.18, k);
    if (f.kind === 'bahn') {
      const a = lauf * 1.25;
      p.x = -74 + Math.cos(a) * RUND;
      p.z = 73.3 - Math.sin(a) * RUND;
      p.ry = a + Math.PI / 2;
      p.rz = hin * 0.04;
    } else if (f.kind === 'kreisel') {
      p.ry = lauf * 11;
      p.rz = 0.14 * k + 0.02;
    } else if (f.kind === 'steine') p.ry += Math.sin(t * 1.8) * 0.5 * k;
    else if (f.kind === 'teddy') p.ry = Math.sin(t * 0.9) * 0.7 * k;
    return p;
  }
  /** In dieser Lage hat sie das Licht erwischt */
  private verrückt(i: number, p: Haltung): Haltung {
    const a = this.mal % 2 === 1;
    switch (FIGUREN[i]!.kind) {
      case 'teddy': {
        const [x, z, ry] = FIGUREN[1]!.platz;
        return a ? { ...p, y: E, ry: 0, rz: Math.PI } : { ...p, x, y: E + 0.5, z, ry: ry + 0.4, rz: Math.PI };
      }
      case 'pferd': return { ...p, y: E, rz: a ? 0.75 : 0 };
      case 'kreisel': return { ...p, y: E, ry: 0, rz: (a ? 0.62 : -0.62) * (1 - smooth(0, 0.5, this.gerade)) };
      case 'bahn': return { ...p, y: E, rz: a ? Math.PI / 2 : -Math.PI / 2 };
      default: return { ...p, y: E, rz: a ? 0.55 : -0.55 };
    }
  }
  private liegt(i: number): Haltung {
    const p = this.steht(FIGUREN[i]!), k = FIGUREN[i]!.kind;
    // Vom Pferd fällt er daneben
    if (k === 'teddy' && this.mal % 2 === 0) p.x = -74.85;
    // Die Bahn kippt dort um, wo sie gerade fährt
    if (k === 'bahn') Object.assign(p, { ...this.schritt(i), y: E, rz: 0 });
    if (k === 'kreisel') p.rz = 0.78;
    else if (k === 'steine') p.rz = Math.PI / 2;
    else if (k === 'teddy') p.rz = -1.4; // auf die Seite, das Gesicht nach vorn
    else p.rx = Math.PI / 2;
    return p;
  }
  private läuft(): Haltung {
    // Eine Folge lässt ihn erst zu den anderen schauen.
    const an = this.frei ? 0 : -0.9;
    if (!this.t) return { ...this.steht(FIGUREN[0]!), ry: an };
    if (this.wartet && this.hält === 'sessel') {
      const [x, y, z] = WEG.at(HALTE.sessel);
      return { x, y, z, rx: -0.2, ry: 1.25, rz: 0, zu: 0 };
    }
    const d = this.strecke, p = WEG.at(d), a = WEG.at(Math.max(0, d - 0.2)), b = WEG.at(Math.min(WEG.len, d + 0.2)), dx = b[0] - a[0], dz = b[2] - a[2], hop = HOPS.some(([u, v]) => d > u && d < v);
    const steht = d === TUER, steigt = Math.hypot(dx, dz) < 0.05, wackel = hop || steht ? 0 : Math.sin(d * 9);
    // Auf der Leiter und beim Staunen schaut er nach hinten zur Wand oder in die Küche, auf den Schoß setzt er sich rückwärts
    const ziel = steht ? Math.PI / 2 : steigt ? Math.PI : Math.atan2(dx, dz), los = smooth(0, 0.6, this.t), sitz = smooth(HOPS[1]![0], WEG.len, d);
    const ry = sitz > 0 ? lerp(Math.atan2(SCHOSS[0] + 78.3, SCHOSS[2] - 71.4), -0.6 + TAU, sitz) : ziel;
    return { x: p[0], y: p[1] + Math.abs(wackel) * 0.05, z: p[2], rx: 0, ry: lerp(an, ry, los), rz: wackel * 0.17, zu: 0 };
  }
}
