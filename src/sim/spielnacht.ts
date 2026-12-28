import { TAU, clamp, lerp, smooth } from '../core/math.ts';
import { FLOOR, Track, within, type V3 } from './fabrikmass.ts';
import type { Elf, ToyKind } from './workshop.ts';
import type { World } from './world.ts';

/**
 * Wenn die Wichtel schlafen, klettern fünf Spielzeuge aus dem Prüfregal und tanzen. Schaut jemand herein, bleibt ihre Uhr stehen: Stopp!
 * Die verrückten Lagen gehören schon zum Tanz. Beim „Stopp!“ bewegt sich nichts mehr dorthin, es hört nur auf.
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
  { kind: 'pferd', fach: [-74.6, E + 1.4, 65.55], ry: 0.18, hue: 0.48, platz: [-75.65, 73.2, 0.7], h: 0.42, b: 0.42, t: 0.17 },
  { kind: 'kreisel', fach: [-75.5, E + 1.4, 65.55], ry: -0.18, hue: 0.11, platz: [-73.1, 74.25, 0], h: 0.38, b: 0.225, t: 0.225 },
  { kind: 'bahn', fach: [-78.2, E + 1.4, 65.55], ry: -0.36, hue: 0, platz: [-73.1, 73.3, Math.PI / 2], h: 0.33, b: 0.37, t: 0.2 },
  { kind: 'steine', fach: [-76.4, E + 1.4, 65.55], ry: 0.36, hue: 0.74, platz: [-74.9, 72, 0.2], h: 0.32, b: 0.35, t: 0.18 },
];
/** Wie weit der Takt je Sekunde schwingt */
export const SCHLAG = TAU / 1.1;
/** Dauer eines Kopfstandtanzes und eines Turms, dann von vorn */
const KOPF = 8, TURM = 12;
/** Sekunden, die jeder nach dem ersten umfällt, wie in `FIGUREN`: von oben nach unten, zuletzt der Kreisel */
export const FALL: readonly number[] = [0.3, 0.6, 1.6, 0.85, 0];
/** So lange nach dem Schreck liegen sie */
const AUFSTEHEN = 3;
const RUND = 0.75, SPRUNG = 1.9, STAFFEL = 0.35, UNTEN = 5;
const SPRUNG_ALLE = SPRUNG + STAFFEL * (FIGUREN.length - 1) + 0.2;
/** Mandels Schoß im roten Sessel */
export const SCHOSS: V3 = [-77.58, G + 0.4, 71.13];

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
  /** Das wievielte „Stopp!“ dieser Nacht. Danach wechseln sie den Tanz: Kopfstand oder Turm. */
  mal = 0;
  /** Für eine Folge: Vor dieser Tanzzeit bemerken sie das Licht nicht. So hält jeder in der Lage an, die ins Bild gehört. */
  stoppBei: number | null = null;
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
  /** Tanzzeit, zu der dieser Tanz begann */
  private ab = UNTEN;
  private träger: Elf | null = null;
  private readonly w: World;
  constructor(w: World) {
    this.w = w;
  }

  /** Beginnt an dieser Station, wie von selbst dorthin gekommen. */
  start(s: Exclude<Station, 'getragen' | 'abgestellt'>): void {
    this.stoppBei = null;
    this.weiter(s);
    this.starr = this.plumps = this.gerade = -1;
    this.hält = this.augen = null;
    this.takt = s === 'tanz' ? UNTEN + 4 : 0;
    this.ab = this.mal % 2 ? this.takt : UNTEN;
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
      this.stoppBei = null;
      this.plumps = tanzt ? 0 : -1;
    } else if (this.plumps >= 0) {
      this.plumps += dt;
      if (this.plumps >= AUFSTEHEN && this.plumps - dt < AUFSTEHEN) this.ab = this.takt;
      if (this.schaut && this.plumps < 0.7) this.plumps = -1, this.starr = 0.5;
      if (this.plumps < 4 || !this.frei) return;
      this.plumps = -1;
      if (this.frei && within(h, 1, 12)) {
        this.andere = 'müde';
        this.weiter('allein');
      }
      return;
    } else if (!hüpft && (tanzt || s === 'wach' || this.unterwegs) && this.schaut && this.takt >= (this.stoppBei ?? 0)) {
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
      this.ab = UNTEN;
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
  /** Wer an anderen hängt, kippt mit ihnen: hebt auf, was `kippe` am Boden zurechtrückt. */
  private ohneKippe(f: Figur, p: Haltung): Haltung {
    const k = this.kippe(f, { ...p, x: 0, y: 0, z: 0 });
    return { ...p, x: p.x - k.x, y: p.y - k.y, z: p.z - k.z };
  }
  /** Am Platz wippen, nach fünf Sekunden richtig tanzen; dazu Anhalten, Umfallen und Aufstehen */
  private tanz(i: number): Haltung {
    const f = FIGUREN[i]!, q = this.plumps;
    if (this.starr < 0 && q < 0) return this.schritt(i, this.mal, this.takt - this.ab, 1);
    // Ab hier zählt noch der Tanz, der gerade unterbrochen wurde. Wer im Hüpfen erwischt wird, setzt nur noch auf.
    const steht = this.schritt(i, this.mal - 1, this.takt - this.ab, 1 - smooth(0, 0.12, this.starr >= 0 ? this.starr : 1));
    if (f.kind === 'kreisel') steht.rz *= 1 - smooth(0, 0.5, this.gerade);
    if (q < 0) return steht;
    const liegt = this.liegt(i), ab = 0.9 + FALL[i]!, k = clamp((q - ab) / 0.36), nach = Math.max(0, q - ab - 0.36);
    if (q < AUFSTEHEN || !this.frei) {
      const p = this.zwischen(steht, liegt, k * k), feder = k < 1 ? 0 : Math.abs(Math.sin(nach * 13)) * Math.exp(-nach * 5) * 0.3;
      // Der Kreisel fällt als Letzter: Erst schwankt er, immer weiter
      if (f.kind === 'kreisel' && k === 0) p.rz += Math.sin((q - 0.9) * 9) * 0.16 * smooth(0.9, ab, q);
      if (liegt.rx) p.rx -= Math.sign(liegt.rx) * feder;
      else p.rz -= Math.sign(liegt.rz) * feder;
      return p;
    }
    // Der Teddy steht auf und bleibt wach, die anderen nur, solange die Nacht noch jung ist
    const müde = within(this.w.hour, 1, 12);
    return müde && i ? liegt : this.zwischen(liegt, müde ? this.steht(FIGUREN[0]!) : this.schritt(i, this.mal, this.takt - this.ab, 1), smooth(AUFSTEHEN, 3.9, q), 0.1);
  }
  /**
   * Der Tanz `mal`, `c` Sekunden nach seinem Beginn. Alle wiegen sich im selben Takt von einer Seite zur anderen: am Rand stehen sie fest
   * und am schiefsten, dazwischen hüpfen sie. `hüpf` 0…1: wie viel davon.
   */
  private schritt(i: number, mal: number, c: number, hüpf: number): Haltung {
    const f = FIGUREN[i]!, p = this.steht(f), t = this.takt, v = Math.max(0, t - UNTEN), lauf = v < 2 ? (v * v) / 4 : v - 1, seite = i % 2 ? -1 : 1;
    const da = smooth(0.4 * i, 0.4 * i + 0.8, t), k = smooth(0, 2, v), wild = lerp(0.12, 1, k) * da, hin = Math.sin(t * SCHLAG) * seite, auf = Math.abs(Math.cos(t * SCHLAG)) * wild * hüpf;
    const turm = Math.abs(mal) % 2 === 1 && mal > 0;
    if (f.kind === 'bahn') {
      const a = lauf * 1.25 + (turm ? 3.4 : 0.4 * k);
      return { ...p, x: -74 + Math.cos(a) * RUND, z: 73.3 - Math.sin(a) * RUND, ry: a + Math.PI / 2, rz: k * Math.max(0, 0.62 + 0.62 * (turm ? -hin : hin)) };
    }
    if (f.kind === 'kreisel') return { ...p, ry: lauf * 7, rz: 0.02 + 0.6 * k };
    if (turm) {
      const u = c % TURM, g = smooth(2.4, 5, u) * (1 - smooth(TURM - 3, TURM - 2, u)), wie = hin * seite, pferd: Haltung = { ...this.steht(FIGUREN[1]!), rz: 0.13 * wie * lerp(0.6, 1, g) };
      pferd.y += auf * 0.05;
      if (f.kind === 'pferd') return pferd;
      const [teddy, block] = [FIGUREN[0]!, FIGUREN[4]!], oben: Haltung = { ...this.auf(FIGUREN[1]!, pferd, 0.5), ry: 0.45, rz: lerp(0.1, 0.36, g) * wie };
      const hoch = (von: number, bis: number): number => smooth(von, von + 0.8, u) * (1 - smooth(bis, bis + 0.8, u));
      const reitet = this.zwischen({ ...this.steht(teddy), y: p.y + (i ? 0 : auf * 0.16), rz: 0.35 * wie * wild }, this.ohneKippe(teddy, oben), hoch(0.9, TURM - 1.2), 0.55);
      if (f.kind === 'teddy') return reitet;
      const kopf: Haltung = { ...this.auf(teddy, oben, 0.63), ry: 0.6, rz: lerp(0.12, 0.42, g) * wie };
      return this.zwischen({ ...p, y: p.y + auf * 0.12, rz: 0.4 * hin * wild }, this.ohneKippe(block, kopf), hoch(2.1, TURM - 2.1), 0.7);
    }
    p.y += auf * 0.17;
    if (f.kind === 'teddy') {
      // Vier Sekunden hin und her, dann hüpft er auf dem Kopf weiter
      const u = Math.max(0, c) % KOPF, kopf = smooth(3.6, 4.3, u) + smooth(KOPF - 0.8, KOPF, u);
      return { ...p, y: p.y + Math.sin((kopf % 1) * Math.PI) * 0.5, ry: k * (0.55 + Math.sin(t * SCHLAG * 0.5) * 0.4), rz: Math.PI * kopf + 0.34 * hin * wild };
    }
    if (f.kind === 'pferd') return { ...p, rz: wild * (0.36 + 0.44 * hin) };
    return { ...p, ry: p.ry + Math.sin(t * SCHLAG * 0.5) * 0.6 * k, rz: 0.5 * hin * wild };
  }
  /** Mitten auf `f`, `h` über seinem Fuß; kippt mit ihm */
  private auf(f: Figur, p: Haltung, h: number): Haltung {
    const s = Math.sin(p.rz) * h, fuß = f.kind === 'pferd' ? this.kippe(f, p) : p;
    return { ...p, x: fuß.x - s * Math.cos(p.ry), y: fuß.y + Math.cos(p.rz) * h, z: fuß.z + s * Math.sin(p.ry) };
  }
  private liegt(i: number): Haltung {
    const p = this.steht(FIGUREN[i]!), k = FIGUREN[i]!.kind, turm = this.mal > 1 && this.mal % 2 === 0;
    // Vom Turm fallen sie daneben
    if (turm && k === 'teddy') p.x = -74.6, p.z = 73.05;
    if (turm && k === 'steine') p.x = -75.05, p.z = 72.3;
    // Die Bahn kippt dort um, wo sie gerade fährt
    if (k === 'bahn') Object.assign(p, { ...this.schritt(i, this.mal - 1, 0, 0), rz: 0 });
    if (k === 'kreisel') p.rz = 0.78;
    else if (k === 'steine') p.rz = Math.PI / 2;
    else if (k === 'teddy') p.rz = -1.4; // auf die Seite, das Gesicht nach vorn
    else if (k === 'pferd') p.rz = 1.2; // aufs Hinterteil, sonst schaut es traurig
    else p.rx = turm ? -Math.PI / 2 : Math.PI / 2;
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
