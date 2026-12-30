import { aufSitz } from './sitz.ts';
import { clamp, lerp, smooth, TAU } from '../core/math.ts';
import { TREE, houses } from '../world/layout.ts';
import type { Answer } from '../contract.ts';
import type { Parcel, V3 } from './parcels.ts';
import type { World } from './world.ts';

/**
 * Der Weihnachtsmann: Jeden Abend holt er Päckchen aus der Fabrik und bringt sie durch den Schornstein.
 * Beim Start steht der ganze Plan fest. Danach folgt alles aus `events.t.schlitten`, der Laufzeit der Fahrt.
 */

/** Schornsteine der Häuser: Öffnung, dazu die Kurse (Vielfache von 30°, als Bits), auf denen das Gespann daneben Platz hat. Schornsteine mit Dächlein fehlen, da passt nichts hinein. `test/weihnachtsmann.test.ts` vergleicht sie mit den gebauten Häusern. */
export const KAMINE: Readonly<Record<string, readonly [x: number, y: number, z: number, kurse: number]>> = {
  h0: [-1.29, 11.53, 26.51, 523], h2: [12.85, 10.71, -8.91, 4095], h3: [-0.42, 10.62, -16.09, 4095], h4: [-32.96, 8.46, -12.51, 4095], h5: [-35.7, 8.86, 20.09, 4095], h6: [-23.92, 10.68, 25.83, 192], h7: [-44.21, 6.61, 28.4, 4095],
  h8: [-36.43, 6.89, 27.63, 4063], h9: [4.59, 9.45, 27.99, 224], h11: [18.3, 8.63, 28.25, 4095], h12: [-30.33, 8.8, -25.08, 4095], h13: [-38.03, 8.79, -24.25, 2051], h14: [-42.84, 7.13, -19.5, 4079],
  h15: [-43.51, 6.26, -10.54, 1020], h16: [-42.76, 7.86, -5.11, 4095], h17: [18.92, 9.42, -3.59, 1857], h21: [5.97, 8.81, -24.87, 192],
  h23: [-43.68, 8.88, 13.62, 28], h24: [-43.58, 7.38, 21.01, 3999], h25: [37.36, 7.12, 19.62, 4095], h26: [37.63, 8.41, -1.95, 4095], h27: [37.02, 8.49, -11.68, 4095], h28: [36.56, 8.09, -21.62, 2047],
  h29: [32.99, 8.31, -35.09, 4095], h30: [21.37, 8.7, -42.51, 4095], h31: [11.95, 8.41, -43.24, 4095], h32: [-0.78, 7.05, -43.41, 4095], h33: [-61.31, 9.71, 15.63, 1857], h34: [-60.72, 7.98, 25.08, 4095], h35: [-27.62, 7.51, -42.53, 4095],
  h36: [-39.86, 7.34, -43.67, 4095], h37: [-55, 6.66, -37.41, 3775], h38: [-60.99, 6.12, -16.51, 4094], h39: [-60.99, 5.93, -2.96, 4095],
};
const kamin = (haus: number) => KAMINE[houses[haus]!.key];
/** Hat das Haus einen Schornstein auf seiner Runde? */
export const hatKamin = (haus: number): boolean => !!kamin(haus);
/** Liegt der Schornstein am Markt, wo man abends hinschaut? */
export const amMarkt = (haus: number): boolean => {
  const k = kamin(haus);
  return !!k && Math.hypot(k[0] - TREE[0], k[2] - TREE[1]) < 34;
};

/** Mehr passt nicht in den Sack. */
export const LADUNG = 4;
/** Ablage neben der Laderampe, eine Hälfte auf der anderen */
export const STAPEL = { x: -65.6, y: 0.13, z: 55.9 } as const;
export const stapelplatz = (i: number): V3 => (i < 3 ? [STAPEL.x - 1.05 + i * 1.05, STAPEL.y, STAPEL.z] : [STAPEL.x - 0.52 + (i - 3) * 1.05, STAPEL.y + 0.86, STAPEL.z]);

export type Lage = { x: number; y: number; z: number; kurs: number; neigung: number; rolle: number };
type Halt = Pick<Lage, 'x' | 'y' | 'z' | 'kurs'>;
/** Flug zwischen zwei Halten, nach Weglänge abgetastet */
type Flug = { readonly art: 'flug'; readonly von: number; readonly bis: number; readonly p: readonly V3[]; readonly s: readonly number[]; /** Mühe bis dahin: Weg und Drehung */ readonly e: readonly number[]; readonly a: Halt; readonly b: Halt; /** Je kleiner, desto kürzer und weicher */ readonly mühe: number };
type Stand = { readonly art: 'halle' | 'laden' | 'gruß' | 'kamin' | 'heim'; readonly von: number; readonly bis: number; readonly a: Halt; /** Nummer des Päckchens in der Ladung */ readonly i: number; readonly eng: boolean };
type Abschnitt = Flug | Stand;
export type Fahrt = { readonly ladung: readonly Parcel[]; readonly teile: readonly Abschnitt[]; readonly dauer: number; readonly laden: Stand };

/** Im Bauhof auf den Böcken; davor über der Straße, wo die Hirsche dazukommen */
const HALLE: Halt = { x: 10.25, y: 1.05, z: 56.33, kurs: 0 }, DRAUSSEN: Halt = { x: 10.25, y: 6, z: 65.5, kurs: 0 };
export const LANDUNG: Halt = { x: -58.6, y: 0.02, z: 58, kurs: Math.PI };
const REISEHÖHE = 14.4;
/** Der Kirchturm ist höher als alles andere: Um ihn fliegt er herum. */
const TURM = { x: -22, z: -16, innen: 8.5, außen: 12.5 } as const;
/** Der Schlitten schwebt links neben dem Schornstein, die Kufen etwas unter der Öffnung. */
const NEBEN = 1.15, UNTER = 0.45, STEIGT = 1.6;
const HINAUS = 9, HINEIN = 9;
/** Bis hierher wartet er in der Halle auf eine freie Straße, höchstens so lange */
const LOS = 2.6, GEDULD = 14;
/** Gut zehn Sekunden davon vergehen schon beim Laden der Seite, der Rest ist für das Startbild. */
const BLEIBT = 75;
/** So lange winkt er einem Kind, das mitfliegt, vor dem Einsteigen und nach dem Aussteigen */
const EMPFANG = 3.5, ABSCHIED = 1;
/** So lange liegt ein Päckchen für das Kind auf dem Schornstein, bevor es von allein fällt */
const LIEGT = 7;
/** So lange trinken beide danach noch Kakao, damit das Kind sie von draußen sieht, auch mitten am Tag */
const KAKAO = 45;
/** So viele hat er dabei, wenn ein Kind die Fahrt startet: Dort darf es mitmachen. */
const MINDESTENS = 2;
/** Laden: erster Wurf, Abstand der Würfe, Flug bis in die Arme und in den Sack */
const WURF = { ab: 4.2, takt: 2.3, fliegt: 1.1, hält: 0.35, sack: 0.55 } as const;
/** Am Schornstein: Wurf, und wann es darin verschwindet */
const KAMIN = { wurf: 1.4, da: 2.4, weg: 2.95, dauer: 6.4, eng: 3.8 } as const;
const SITZ = { y: aufSitz(0.66, 1.05), z: -0.52 } as const, KUFEN = { y: 0.1, z: -1.3 } as const, SACK = { y: 1.05, z: 0.4 } as const;

const ort = (l: Pick<Lage, 'x' | 'y' | 'z' | 'kurs'>, x: number, y: number, z: number): V3 => {
  const c = Math.cos(l.kurs), s = Math.sin(l.kurs);
  return [l.x + x * c + z * s, l.y + y, l.z - x * s + z * c];
};
const bogen = (a: V3, b: V3, u: number, hoch: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * hoch, lerp(a[2], b[2], u)];
const dreh = (d: number): number => d - Math.round(d / TAU) * TAU;

/** Der weichste Bogen von mehreren: verschieden weit ausgeholt, geradeaus oder mit einem Schlenker zur Seite */
const flug = (a: Halt, b: Halt, von: number): Flug => [0.5, 0.9, 1.6, 2.8].flatMap((k) => [0, -14, 14].map((q) => schwung(a, b, von, clamp(Math.hypot(b.x - a.x, b.z - a.z) * k, 12, 110), q))).reduce((p, q) => (q.mühe < p.mühe ? q : p));
function schwung(a: Halt, b: Halt, von: number, k: number, quer: number): Flug {
  const N = 72, weit = Math.hypot(b.x - a.x, b.z - a.z) || 1, rx = (b.z - a.z) / weit, rz = (a.x - b.x) / weit, p: V3[] = [], s = [0];
  let turm = 0;
  for (let i = 0; i <= N; i++) {
    const u = i / N, h1 = u * (1 - u) ** 2 * k, h2 = u * u * (1 - u) * k, m = u * u * (3 - 2 * u), v = (Math.sin(Math.PI * u) ** 2) * quer;
    let x = lerp(a.x, b.x, m) + Math.sin(a.kurs) * h1 - Math.sin(b.kurs) * h2 + rx * v, z = lerp(a.z, b.z, m) + Math.cos(a.kurs) * h1 - Math.cos(b.kurs) * h2 + rz * v;
    const dx = x - TURM.x, dz = z - TURM.z, d = Math.hypot(dx, dz);
    if (d < TURM.außen) {
      // Nahe an Start und Ziel bleibt es beim Schornstein, dort ist Platz.
      turm = Math.max(turm, TURM.außen - d - 4);
      const w = smooth(0, 0.2, u) * (1 - smooth(0.8, 1, u)), r = 1 - w + (w * (TURM.innen + (TURM.außen - TURM.innen) * (d / TURM.außen) ** 2)) / Math.max(d, 0.01);
      x = TURM.x + dx * r;
      z = TURM.z + dz * r;
    }
    p.push([x, 0, z]);
    if (i) s.push(s[i - 1]! + Math.hypot(x - p[i - 1]![0], z - p[i - 1]![2]));
  }
  const L = s[N]!, R = Math.min(15, L * 0.48);
  p.forEach((q, i) => (q[1] = REISEHÖHE - (REISEHÖHE - a.y) * (1 - smooth(0, R, s[i]!)) - (REISEHÖHE - b.y) * (1 - smooth(0, R, L - s[i]!))));
  // Engster Bogen, in rad je Einheit. In Kurven fliegt er langsamer, dafür zählt ihr Weg mehr.
  const e = [0, 0];
  let eng = 0, alt = a.kurs;
  for (let i = 2; i <= N; i++) {
    const v = p[i]!, h = p[i - 2]!, kurs = Math.atan2(v[0] - h[0], v[2] - h[2]);
    const ds = s[i]! - s[i - 1]!, d = Math.abs(dreh(kurs - alt));
    eng = Math.max(eng, d / Math.max(0.3, ds));
    e.push(e[i - 1]! + ds + d * 9 + (d * d * 12) / Math.max(0.3, ds));
    alt = kurs;
  }
  // Er bleibt über der Stadt. Im Osten stehen Burg und Bergdorf höher, als er fliegt, im Süden endet sie.
  const fort = Math.max(0, ...p.map((q) => Math.max(q[0] - 50, q[2] - 74)));
  e[1] = s[1]!;
  for (let i = 2; i <= N; i++) e[i] = e[i]! + s[1]!;
  return { art: 'flug', von, bis: von + 2 + e[N]! / 9.8, p, s, e, a, b, mühe: L + Math.max(0, eng - 0.1) * 900 + fort * 50 + turm * 30 };
}
/** Vor dem Marktrand grüßt er: Die Stelle ist frei und liegt vom Markt, vom Bahnhof und von weitem im Bild. */
const GRUSS: Halt = { x: -5, y: 9.6, z: 16, kurs: TAU / 4 };
/** Punkt nach `weg` Einheiten; vor dem Anfang und nach dem Ende geht es gerade weiter. */
function punkt(f: Flug, weg: number): V3 {
  const L = f.s[f.s.length - 1]!, über = weg < 0 ? weg : weg > L ? weg - L : 0, e = weg < 0 ? f.a : f.b;
  if (über) return [e.x + Math.sin(e.kurs) * über, e.y, e.z + Math.cos(e.kurs) * über];
  let i = 1;
  while (i < f.s.length - 1 && f.s[i]! < weg) i++;
  const u = (weg - f.s[i - 1]!) / (f.s[i]! - f.s[i - 1]! || 1), a = f.p[i - 1]!, b = f.p[i]!;
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

/** Weg nach so viel Mühe */
function strecke(f: Flug, e: number): number {
  let i = 1;
  while (i < f.e.length - 1 && f.e[i]! < e) i++;
  return lerp(f.s[i - 1]!, f.s[i]!, clamp((e - f.e[i - 1]!) / (f.e[i]! - f.e[i - 1]! || 1)));
}

/** Die Runde: erst laden, dann ein Gruß über dem Markt, dann immer der nächste Schornstein, dann heim. */
export function plane(ladung: readonly Parcel[]): Fahrt {
  const teile: Abschnitt[] = [], offen = [...ladung], folge: Parcel[] = [];
  let t = 0, jetzt: Halt = DRAUSSEN;
  const stand = (art: Stand['art'], a: Halt, dauer: number, i = -1, eng = false): Stand => {
    const s: Stand = { art, von: t, bis: (t += dauer), a, i, eng };
    teile.push(s);
    return s;
  };
  const hin = (b: Halt, unten = b): void => {
    const f = flug(jetzt, b, t);
    teile.push(f);
    t = f.bis;
    jetzt = { ...unten, y: b.y };
  };
  stand('halle', HALLE, HINAUS);
  hin({ ...LANDUNG, y: LANDUNG.y + STEIGT }, LANDUNG);
  const laden = stand('laden', LANDUNG, ladung.length ? WURF.ab + ladung.length * WURF.takt + 4.6 : 13);
  hin({ ...GRUSS, y: GRUSS.y + STEIGT }, GRUSS);
  stand('gruß', GRUSS, 3.6);
  while (offen.length) {
    offen.sort((a, b) => weg(jetzt, a) - weg(jetzt, b));
    const p = offen.shift()!, [x, y, z, kurse] = kamin(p.house)!, danach = offen[0] ? kamin(offen[0].house)! : [HALLE.x, 0, HALLE.z];
    // Quer zwischen Herkunft und Ziel, soweit neben dem Schornstein Platz ist
    const lieber = Math.atan2(x - jetzt.x, z - jetzt.z) + dreh(Math.atan2(danach[0]! - x, danach[2]! - z) - Math.atan2(x - jetzt.x, z - jetzt.z)) / 2;
    const da = Array.from({ length: 12 }, (_, i) => i).filter((i) => kurse & (1 << i)).map((i): Halt => {
      const kurs = (i * TAU) / 12;
      return { x: x + Math.cos(kurs) * NEBEN, y: y - UNTER, z: z - Math.sin(kurs) * NEBEN, kurs };
    }).map((h) => ({ h, m: flug(jetzt, h, 0).mühe + Math.abs(dreh(h.kurs - lieber)) * 8 })).reduce((p, q) => (q.m < p.m ? q : p)).h;
    hin({ ...da, y: da.y + STEIGT }, da);
    // Der zweite Schornstein ist zu eng, bei nur einem Päckchen dieser.
    const eng = folge.length === Math.min(1, ladung.length - 1);
    stand('kamin', da, KAMIN.dauer + (eng ? KAMIN.eng : 0), folge.length, eng);
    folge.push(p);
  }
  hin(DRAUSSEN);
  stand('heim', HALLE, HINEIN);
  return { ladung: folge, teile, dauer: t, laden };
}
const weg = (h: Halt, p: Parcel): number => {
  const [x, , z] = kamin(p.house)!;
  return Math.hypot(x - h.x, z - h.z);
};
const teil = (f: Fahrt, t: number): Abschnitt => f.teile.find((q) => t < q.bis) ?? f.teile[f.teile.length - 1]!;

/** Wo der Schlitten nach `t` Sekunden ist */
export function lage(f: Fahrt, t: number): Lage {
  const q = teil(f, t), u = t - q.von;
  if (q.art === 'flug') {
    const k = clamp(u / (q.bis - q.von)), s = strecke(q, k * k * (3 - 2 * k) * q.e[q.e.length - 1]!), [x, y, z] = punkt(q, s), v = punkt(q, s + 1.5), h = punkt(q, s - 1.5), roh = Math.atan2(v[0] - h[0], v[2] - h[2]);
    // An den Enden geht der Kurs sanft in den des Halts über, auch wenn der Bogen dort eng ist.
    const kurs = roh + dreh(q.a.kurs - roh) * (1 - smooth(0, 0.15, k)) + dreh(q.b.kurs - roh) * smooth(0.85, 1, k);
    const w = punkt(q, s + 4), drehung = dreh(Math.atan2(w[0] - v[0], w[2] - v[2]) - kurs);
    return { x, y, z, kurs, neigung: clamp((h[1] - v[1]) / 3, -0.3, 0.3) * 0.6, rolle: clamp(-drehung * 0.5, -0.16, 0.16) * smooth(0, 0.12, k) * (1 - smooth(0.88, 1, k)) };
  }
  if (q.art === 'halle' || q.art === 'heim') {
    // Tief durchs Tor und über den Gehweg, dann hinauf; zurück geht es rückwärts.
    const d = q.art === 'halle' ? smooth(LOS, HINAUS, u) : 1 - smooth(0.6, HINEIN - 1.6, u), z = lerp(HALLE.z, DRAUSSEN.z, d);
    return { x: HALLE.x, y: lerp(lerp(HALLE.y, 0.48, smooth(56.4, 57.4, z)), DRAUSSEN.y, smooth(59.2, DRAUSSEN.z, z)), z, kurs: 0, neigung: -0.12 * smooth(59.2, 61.5, z) * (1 - smooth(63, DRAUSSEN.z, z)), rolle: 0 };
  }
  const oben = 1 - smooth(0, 1, u) + smooth(q.bis - q.von - 1.1, q.bis - q.von, u);
  return { ...q.a, y: q.a.y + STEIGT * oben, neigung: 0, rolle: 0 };
}
/** Tagsüber stehen die Lebkuchenhirsche als Schmuck auf den Dächern des Bauhofs. */
const DACH: readonly (readonly [x: number, y: number, z: number, kurs: number])[] = [[12, 4.92, 55.35, 0], [12, 4.92, 57.35, 0], [7.35, 3.82, 56.35, -TAU / 4], [5.75, 3.82, 56.35, -TAU / 4]];
const GESPANN = [[-0.45, 2.45], [0.45, 2.45], [-0.45, 4.05], [0.45, 4.05]] as const;
/** Hirsch Nummer `i`; `los` ist 1, solange er zieht. */
export function hirsch(f: Fahrt | null, t: number, i: number): Lage & { los: number } {
  const [x, y, z, kurs] = DACH[i]!;
  if (!f) return { x, y, z, kurs, neigung: 0, rolle: 0, los: 0 };
  const k = smooth(4.6 + i * 0.5, 7.6 + i * 0.5, t) * (1 - smooth(f.dauer - 8.6 + i * 0.4, f.dauer - 5 + i * 0.4, t)), l = lage(f, t), [gx, gz] = GESPANN[i]!, [zx, , zz] = ort(l, gx, 0, gz);
  // Wer vorn zieht, steigt zuerst.
  const zy = l.y - Math.sin(l.neigung) * gz;
  // Im Sprung: erst die Nase hinauf, dann hinunter
  const sprung = Math.sin(k * TAU) * (t < f.dauer / 2 ? -0.4 : 0.4);
  return { x: lerp(x, zx, k), y: lerp(y, zy, k) + Math.sin(k * Math.PI) * 2.2, z: lerp(z, zz, k), kurs: kurs + dreh(l.kurs - kurs) * k, neigung: l.neigung * k + sprung, rolle: l.rolle * k, los: k };
}

/** Wer mitfährt oder ihm die Tür öffnet; gezeichnet wie jede Figur */
export type Mitspieler = { x: number; y: number; z: number; heading: number; phase: number; pose: string; hold: string; alpha: number };
const figur = (): Mitspieler => ({ x: 0, y: 0, z: 0, heading: 0, phase: 0, pose: 'steh', hold: '', alpha: 0 });

export class Weihnachtsmann {
  private readonly w: World;
  fahrt: Fahrt | null = null;
  readonly mann = figur();
  readonly wichtel = figur();
  /** Ein Kind, das ihn gehört hat */
  readonly kind = figur();
  /** Tag seiner letzten Abendfahrt */
  geflogen = 0;
  private gewartet = 0;
  /** Bis dahin (Weltzeit) soll er in der Halle bleiben, und wie lange er das auf dieser Fahrt schon tut */
  private bleibBis = -1;
  private geblieben = 0;
  /** Ein Kind fliegt mit: Er lässt sich Zeit. */
  gast = false;
  /** Jemand hat ihn selbst gerufen: Dann lässt er nicht auf sich warten. */
  gerufen = false;
  /** Wie lange er beim laufenden Halt schon auf das Kind wartet */
  private verweilt = 0;
  private losgelassen = false;
  /** Weltzeit, bis zu der er nach einer Fahrt mit Kind noch dasteht */
  private bleibt = 0;

  constructor(w: World) {
    this.w = w;
  }
  /** Laufzeit der Fahrt oder -1 */
  get t(): number {
    return this.fahrt ? this.w.events.t.schlitten! : -1;
  }
  /** Lage des Schlittens; steht er in der Halle, die dort. */
  get lage(): Lage {
    return this.fahrt ? lage(this.fahrt, this.t) : { ...HALLE, neigung: 0, rolle: 0 };
  }
  /** Der Abschnitt, seit wann er läuft und wie lange noch; null: Er ist nicht unterwegs. */
  get jetzt(): { readonly art: Abschnitt['art']; readonly u: number; readonly rest: number; readonly eng: boolean } | null {
    const q = this.fahrt && teil(this.fahrt, this.t);
    return q && { art: q.art, u: this.t - q.von, rest: q.bis - this.t, eng: q.art === 'kamin' && q.eng };
  }
  start(): void {
    this.gewartet = this.geblieben = 0;
    this.gast = this.gerufen = this.losgelassen = false;
    this.verweilt = 0;
    this.fahrt = plane(this.w.parcels.abholen());
    if (this.w.hour >= 17) this.geflogen = this.w.day;
  }
  /** Ein Kind steigt zu. Startet es die Fahrt, packt die Nachtschicht notfalls noch etwas ein. */
  einsteigen(): void {
    if (!this.fahrt) {
      this.w.parcels.bereitlegen(MINDESTENS);
      this.w.events.trigger('schlitten');
    }
    this.gast = true;
  }
  /** Das Päckchen, das gerade auf seinen Schornstein fliegt oder dort auf das Kind wartet */
  get wartet(): Parcel | null {
    const f = this.fahrt, q = f && teil(f, this.t), u = q ? this.t - q.von : 0;
    return this.gast && q?.art === 'kamin' && !this.losgelassen && u > KAMIN.wurf + 0.4 && u < KAMIN.da ? f!.ladung[q.i]! : null;
  }
  loslassen(): Answer {
    const p = this.wartet, f = this.fahrt;
    if (!p || !f) return { ok: false, text: 'Gleich.' };
    this.losgelassen = true;
    return { ok: true, when: 'sofort', text: (teil(f, this.t) as Stand).eng ? 'Oh, zu eng! Der Wichtel hüpft es hinein.' : 'Plumps! Da freut sich jemand.' };
  }
  /** Bittet ihn, noch in der Halle zu bleiben: Gleich schaut jemand zu. Gilt eine Sekunde, je Fahrt höchstens `BLEIBT`. */
  bleib(): void {
    this.bleibBis = this.w.time + 1;
  }
  /** Er lässt vor der Halle jeden vorbei, aber nicht ewig. */
  hält(t: number, dt: number): boolean {
    const f = this.fahrt;
    if (f && this.gast) {
      const q = teil(f, t), [an, dauer] = q.art === 'halle' ? [LOS - 0.1, EMPFANG] : q.art === 'heim' ? [f.dauer - ABSCHIED, EMPFANG] : q.art === 'kamin' ? [q.von + KAMIN.da, this.losgelassen ? 0 : LIEGT] : [Infinity, 0];
      if (t < an && t + dt >= an && this.verweilt < dauer) {
        this.verweilt += dt;
        return true;
      }
      if (t >= an) this.losgelassen = false;
      this.verweilt = 0;
    }
    if (f && this.w.time < this.bleibBis && this.geblieben < BLEIBT && t < LOS && t + dt >= LOS) {
      this.geblieben += dt;
      return true;
    }
    if (!f || !((t < LOS && t + dt >= LOS) || (t < f.dauer - HINEIN + 0.6 && t + dt >= f.dauer - HINEIN + 0.6))) return false;
    if (this.gewartet > GEDULD || !this.w.traffic.cars.some((c) => {
      const o = this.w.traffic.pose(c, { x: 0, y: 0, z: 0, dx: 0, dz: 0 });
      return Math.abs(o.x - HALLE.x) < 15 && o.z > 58.8 && o.z < 65 && !(c.parked && Math.abs(o.x - HALLE.x) > 3);
    })) return false;
    this.gewartet += dt;
    return true;
  }
  /** Der Sack, 0 leer … 1 voll */
  get sack(): number {
    const { fahrt: f, t } = this;
    return f ? f.ladung.reduce((n, _, i) => n + (t > gefangen(f, i) + WURF.hält + WURF.sack && t < ausgabe(f, i) ? 1 : 0), 0) / LADUNG : 0;
  }
  /** Lage und Größe eines Päckchens ab dem Wurf; Größe 0: Es steckt im Sack oder im Schornstein. */
  paket(p: Parcel): { at: V3; größe: number } {
    const { fahrt: f, t } = this, i = f ? f.ladung.indexOf(p) : -1;
    if (!f || i < 0) return { at: stapelplatz(p.slot), größe: 1 };
    const l = lage(f, t), sack = ort(l, 0, SACK.y, SACK.z), her = stapelplatz(p.slot), a = wurf(f, i), g = gefangen(f, i), arme = arm(f);
    if (t < g) return { at: bogen(her, arme, clamp((t - a) / WURF.fliegt), 1.7), größe: lerp(1, 0.8, clamp((t - a) / WURF.fliegt)) };
    if (t < g + WURF.hält) return { at: arme, größe: 0.8 };
    if (t < g + WURF.hält + WURF.sack) {
      const u = (t - g - WURF.hält) / WURF.sack;
      return { at: bogen(arme, sack, u, 0.6), größe: lerp(0.8, 0.45, u) };
    }
    const k = f.teile.find((q): q is Stand => q.art === 'kamin' && q.i === i)!, u = t - k.von;
    if (u < KAMIN.wurf) return { at: sack, größe: 0 };
    const [x, y, z] = kamin(p.house)!, da = KAMIN.da, weg = KAMIN.weg + (k.eng ? KAMIN.eng : 0), auf: V3 = [x, y + 0.02, z];
    if (u < da) return { at: bogen(sack, auf, (u - KAMIN.wurf) / (da - KAMIN.wurf), 1), größe: lerp(0.45, 0.62, (u - KAMIN.wurf) / (da - KAMIN.wurf)) };
    // Zu eng: Es steckt, bis der Wichtel nachhilft.
    const druck = k.eng ? [0, 1, 2].reduce((n, j) => n + smooth(HOPS + j * 0.8, HOPS + 0.12 + j * 0.8, u), 0) * 0.07 : 0, s = smooth(weg - 0.55, weg, u);
    return { at: [x, y + 0.02 - druck - s * 0.7, z], größe: 0.62 * (1 - s) };
  }
  step(): void {
    const { w, fahrt: f } = this, t = this.t;
    if (f && t < 0) {
      this.fahrt = null;
      if (this.gast) this.bleibt = w.time + KAKAO;
    } else if (f) f.ladung.forEach((p, i) => {
      if (p.state === 'beiseite' && t >= wurf(f, i)) p.state = 'schlitten';
      if (p.state === 'schlitten' && t >= ausgabe(f, i) + 1.6) w.parcels.gebracht(p);
    });
    this.spielen();
  }

  private spielen(): void {
    const { w, mann: m, wichtel: e, kind: k } = this, f = this.fahrt, t = this.t, h = w.hour;
    const setz = (g: Mitspieler, [x, y, z]: V3, heading: number, pose: string, hold = ''): void => void Object.assign(g, { x, y, z, heading, pose, hold, alpha: 1, phase: w.time * 9 });
    const platzM: V3 = [9.28, 0.3, 57.45], platzE: V3 = [11.02, 0.3, 57.5];
    k.alpha = 0;
    if (!f) {
      // Vorher wartet er neben dem Schlitten, danach gibt es Kakao.
      const vorher = h > 17.2 && h < 19 && this.geflogen < w.day, nachher = this.geflogen === w.day && h < 23.7, mitKind = w.time < this.bleibt;
      setz(m, platzM, 0.25, vorher ? 'wink' : 'trink', vorher ? '' : 'becher');
      setz(e, platzE, -0.35, vorher ? 'jubel' : 'trink', vorher ? '' : 'becher');
      m.alpha = e.alpha = mitKind || (w.events.auto && (vorher || nachher)) ? 1 : 0;
      return;
    }
    const l = lage(f, t), q = teil(f, t), u = t - q.von, sitz = ort(l, 0, SITZ.y, SITZ.z), kufe = ort(l, 0, KUFEN.y, KUFEN.z);
    setz(m, sitz, l.kurs, 'sitz');
    setz(e, kufe, l.kurs, 'steh');
    if (q.art === 'halle') {
      // Auf den Böcken stieße er mit der Mütze ans Tor: Er winkt, bis der Schlitten unten ist, und hüpft dann auf.
      if (u < LOS + 1.7) setz(m, bogen(platzM, sitz, smooth(LOS + 0.7, LOS + 1.7, u), 0.5), this.gast && u < LOS + 0.7 ? Math.PI : 0.1, u < LOS + 0.7 ? 'wink' : 'steh');
      if (u < 1.6) setz(e, bogen(platzE, kufe, smooth(0.6, 1.6, u), 0.7), -0.3, 'jubel');
    } else if (q.art === 'heim') {
      const r = q.bis - t;
      if (r < 3.4) setz(m, bogen(platzM, sitz, smooth(2.4, 3.4, r), 0.5), this.gast ? Math.PI : 0.25, r < 2.4 ? 'wink' : 'steh');
      if (r < 1) setz(e, bogen(platzE, kufe, smooth(0, 0.8, r), 0.7), -0.35, 'jubel');
    } else if (q.art === 'laden') this.laden(f, q, u, setz, sitz, kufe);
    else if (q.art === 'gruß') {
      m.pose = 'wink';
      e.pose = 'jubel';
    } else if (q.art === 'kamin') {
      const wurfzeit = u > KAMIN.wurf - 0.7 && u < KAMIN.da + 0.2, [kx, ky, kz] = kamin(f.ladung[q.i]!.house)!;
      // Zum Schornstein hin steht er auf, sonst sähe man ihn nicht werfen.
      setz(m, ort(l, -0.05, wurfzeit ? 0.44 : SITZ.y, wurfzeit ? -0.15 : SITZ.z), l.kurs - (wurfzeit ? TAU / 4 : 0), wurfzeit ? (this.verweilt > 0.4 ? 'steh' : 'wirf') : 'sitz');
      const s = u - HOPS;
      if (q.eng && s > -0.5 && s < 3.1) {
        const oben: V3 = [kx, ky + 0.5, kz];
        if (s < 0) setz(e, bogen(kufe, oben, smooth(-0.5, 0, s), 0.8), l.kurs - 1.2, 'jubel');
        else if (s < 2.4) setz(e, [kx, ky + 0.5 - 0.07 * Math.floor(s / 0.8) + Math.abs(Math.sin((s / 0.8) * Math.PI)) * 0.6, kz], l.kurs - 1.2, 'jubel');
        else setz(e, bogen([kx, ky + 0.3, kz], kufe, smooth(2.4, 3, s), 1.1), l.kurs, 'jubel');
      } else if (u > KAMIN.da + (q.eng ? KAMIN.eng : 0)) e.pose = 'wink';
      if (q.i % 2 === 0) {
        const d = houses[f.ladung[q.i]!.house]!;
        setz(k, [d.door[0] + Math.sin(d.ry) * 0.95, d.y + 0.02, d.door[1] + Math.cos(d.ry) * 0.95], d.ry, u > KAMIN.da ? 'jubel' : 'wink');
        k.alpha = smooth(0, 0.4, u) * (1 - smooth(q.bis - q.von - 0.5, q.bis - q.von, u));
      }
    }
  }
  private laden(f: Fahrt, q: Stand, u: number, setz: (g: Mitspieler, at: V3, heading: number, pose: string, hold?: string) => void, sitz: V3, kufe: V3): void {
    const { mann: m, wichtel: e } = this, n = f.ladung.length, ende = q.bis - q.von, stelle = fänger(f), am: V3 = [STAPEL.x + 0.3, 0.06, STAPEL.z - 0.95], west = -TAU / 4 - 0.12;
    if (u > 1 && u < ende - 1.2) {
      const raus = smooth(1, 1.8, u) * (1 - smooth(ende - 2.2, ende - 1.3, u));
      const i = Math.floor((u - WURF.ab) / WURF.takt), v = u - WURF.ab - i * WURF.takt;
      if (raus < 1) setz(m, bogen(sitz, stelle, raus, 0.7), west, 'steh');
      else if (!n) setz(m, stelle, west + 0.5, 'trink', 'becher');
      else setz(m, stelle, v > WURF.fliegt + WURF.hält ? west + TAU / 5 : west, i >= n ? 'wink' : v > WURF.fliegt + WURF.hält ? 'wirf' : 'fängt');
    }
    if (!n) {
      // Kein Päckchen fertig: Dann gibt es eben Kakao.
      if (u > 1.2 && u < ende - 1.4) setz(e, bogen(kufe, [stelle[0] - 0.9, 0.06, stelle[2] - 0.5], smooth(1.2, 2, u) * (1 - smooth(ende - 2.3, ende - 1.5, u)), 0.4), 0.8, 'trink', 'becher');
      return;
    }
    const zurück = ende - 3.6;
    if (u > 1.1 && u < 3.7) setz(e, bogen(kufe, am, smooth(1.1, 3.7, u), 0), Math.atan2(am[0] - kufe[0], am[2] - kufe[2]), 'geh');
    else if (u >= 3.7 && u < zurück) setz(e, am, TAU / 4 + 0.1, u < WURF.ab + (n - 1) * WURF.takt + 0.6 ? 'wirf' : 'jubel');
    else if (u >= zurück && u < ende - 1.1) setz(e, bogen(am, kufe, smooth(zurück, ende - 1.1, u), 0), Math.atan2(kufe[0] - am[0], kufe[2] - am[2]), 'geh');
    if (e.pose === 'geh') e.y = Math.max(e.y, 0.05);
    if (m.pose === 'steh' && m.y < 0.03) m.y = 0.03;
  }
}
const HOPS = 3.1;
const wurf = (f: Fahrt, i: number): number => f.laden.von + WURF.ab + i * WURF.takt;
const gefangen = (f: Fahrt, i: number): number => wurf(f, i) + WURF.fliegt;
/** Ab hier verlässt es den Sack */
const ausgabe = (f: Fahrt, i: number): number => {
  const k = f.teile.find((q): q is Stand => q.art === 'kamin' && q.i === i)!;
  return k.von + KAMIN.wurf + (k.eng ? KAMIN.eng : 0);
};
/** Dort fängt er, zwischen Stapel und Schlitten */
const fänger = (f: Fahrt): V3 => {
  const [x, , z] = ort(f.laden.a, 1.35, 0, -0.1);
  return [x, 0.05, z];
};
const arm = (f: Fahrt): V3 => {
  const [x, , z] = fänger(f);
  return [x - 0.5, 0.75, z];
};
