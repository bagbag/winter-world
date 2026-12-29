import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core/math.ts';

/*
 * Der Leuchtstift, mit dem die Sternbilder gezeichnet sind: Linien, Sterne und zarte Flächen in einer Ebene, etwa von −1 bis 1.
 * Alles liegt in einem Netz und kostet einen Zeichenaufruf.
 */
export type P = readonly [x: number, y: number];
type Farbe = readonly number[];
export const FARBE = { linie: [1.5, 1.25, 0.8], stern: [2.6, 2.3, 1.7] } as const satisfies Record<string, Farbe>;
/** Innen im Umriss, unten und oben: im Fernrohr ein warmer Hauch, am Himmel ein blauer bis violetter Schimmer. Vor der Zimmerwand sähe Warmes aus wie Pappe. */
const SCHEIN = { glas: [[0.24, 0.08, 0.03], [0.34, 0.15, 0.05]], himmel: [[0.02, 0.09, 0.34], [0.2, 0.07, 0.42]] } as const;

/** Was eine Figur zum Zeichnen wissen muss */
export type Blatt = {
  /** Je Stern, wie weit er leuchtet, 0 … 1 */ readonly g: readonly number[];
  /** Sekunden, seit das Bild fertig ist; −1: noch nicht; Infinity: am Himmel */ readonly lebt: number;
  /** 0 … 1: wie sehr es schon erwacht ist */ readonly wach: number;
  readonly zeit: number; readonly calm: boolean;
};
export type Figurbild = {
  /** Was man antippt, in der ruhenden Haltung */
  readonly sterne: readonly P[];
  /** Zeichnet Linien, Gesicht und Auftritt. Rückgabe: wo die Sterne gerade sitzen. */
  readonly male: (s: Stift, b: Blatt) => readonly P[];
  /** Am Himmel lebt es ruhig und selten. Rührt es sich gerade? Nur dann wird es neu gezeichnet. */
  readonly regt: (zeit: number, calm: boolean) => boolean;
};
/** Alle `alle` Sekunden eine kleine Regung: Sekunden seit ihrem Anfang, −1: gerade keine */
export const regung = (zeit: number, alle: number, dauer: number, versatz: number): number => {
  const t = (zeit + versatz) % alle;
  return t < dauer ? t : -1;
};
/** Hin und zurück: 0 → 1 zwischen a und b, 1 → 0 zwischen c und d */
export const welle = (t: number, a: number, b: number, c: number, d: number): number => smooth(a, b, t) * (1 - smooth(c, d, t));
export const mische = (a: readonly P[], b: readonly P[], k: number): P[] => a.map((p, i) => [lerp(p[0], b[i]![0], k), lerp(p[1], b[i]![1], k)]);
export const kreis = (x: number, y: number, r: number, n = 20): P[] => Array.from({ length: n }, (_, i) => [x + Math.sin((i / n) * Math.PI * 2) * r, y + Math.cos((i / n) * Math.PI * 2) * r]);

export const FEIN = 6;
/** Glatte Kurve durch die Stützpunkte; an spitzen Punkten knickt sie. */
export function kurve(p: readonly P[], zu: boolean, spitz: ReadonlySet<number> = new Set()): P[] {
  const n = p.length, out: P[] = [], at = (i: number): P => (zu ? p[(i + n) % n]! : p[clamp(i, 0, n - 1)]!);
  for (let i = 0; i < (zu ? n : n - 1); i++) {
    const b = at(i), c = at(i + 1), a = spitz.has(i) ? b : at(i - 1), d = spitz.has((i + 1) % n) ? c : at(i + 2);
    for (let k = 0; k < FEIN; k++) {
      const t = k / FEIN, tt = t * t, u = tt * t, f = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * tt + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u);
      out.push([f(0), f(1)]);
    }
  }
  if (!zu) out.push(p[n - 1]!);
  return out;
}

const ECKEN = 6000;
const LINIE = 0, STERN = 1, FLÄCHE = 2;
/** `rund`: am Rand des Glases abgeschnitten */
export const leuchtstoff = (rund: boolean): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { uRund: { value: rund ? 1 : 0 }, uStark: { value: 1 }, uZeit: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'attribute vec3 aC,aQ; varying vec3 vC,vQ; varying vec2 vP; void main(){ vC=aC; vQ=aQ; vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform float uRund,uStark,uZeit; varying vec3 vC,vQ; varying vec2 vP; void main(){ float a=1.0;
    if(vQ.z<0.5){ float d=abs(vQ.x); a=exp(-d*d*22.0)+0.16*(1.0-d)*(1.0-d); }
    else if(vQ.z<1.5){ float d=length(vQ.xy); vec2 q=abs(vQ.xy); a=exp(-d*d*60.0)*1.4+max(0.0,1.0-d)*max(0.0,1.0-d)*0.22+exp(-min(q.x,q.y)*34.0)*pow(max(0.0,1.0-d),3.0)*0.7; }
    else a=0.82+0.18*sin(vP.x*5.0+vP.y*3.0-uZeit*0.7)*sin(vP.y*6.0-vP.x*2.0+uZeit*0.45);
    if(uRund>0.5) a*=1.0-smoothstep(1.13,1.17,length(vP));
    gl_FragColor=vec4(vC*a*uStark,1.0); }`,
});

export class Stift {
  readonly geo = new THREE.BufferGeometry();
  private readonly p = new Float32Array(ECKEN * 3);
  private readonly c = new Float32Array(ECKEN * 3);
  private readonly q = new Float32Array(ECKEN * 3);
  private readonly schein: readonly (readonly number[])[];
  /** Strichbreite, halb */
  readonly dick: number;
  /** Sterne und Linien am Himmel sind kräftiger: Dort sieht man sie von weit her. */
  private readonly kraft: number;
  private n = 0;
  private x = 0;
  private y = 0;
  private k = 1;
  constructor(ort: keyof typeof SCHEIN) {
    this.schein = SCHEIN[ort];
    this.dick = ort === 'himmel' ? 0.046 : 0.034;
    this.kraft = ort === 'himmel' ? 1.5 : 1;
    for (const [name, a] of [['position', this.p], ['aC', this.c], ['aQ', this.q]] as const) this.geo.setAttribute(name, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  }
  neu(): void {
    this.n = 0;
    this.lage();
  }
  fertig(): void {
    this.geo.setDrawRange(0, this.n);
    for (const k of ['position', 'aC', 'aQ']) {
      const a = this.geo.getAttribute(k) as THREE.BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 3);
      a.needsUpdate = true;
    }
  }
  /** Was folgt, steht verschoben und in anderer Größe da. */
  lage(x = 0, y = 0, k = 1): void {
    [this.x, this.y, this.k] = [x, y, k];
  }
  private ecke(x: number, y: number, f: Farbe, hell: number, u: number, v: number, art: number): void {
    if (this.n >= ECKEN) return;
    const j = this.n++ * 3, { p, c, q } = this, h = art === FLÄCHE ? hell : hell * this.kraft;
    p[j] = this.x + x * this.k; p[j + 1] = this.y + y * this.k;
    c[j] = f[0]! * h; c[j + 1] = f[1]! * h; c[j + 2] = f[2]! * h;
    q[j] = u; q[j + 1] = v; q[j + 2] = art;
  }
  /** Zarter Schein im Umriss. `netz` merkt sich die Dreiecke, solange der Umriss seine Form behält. */
  fläche(rand: readonly P[], hell: number, netz?: { eck: readonly number[][] | null }): void {
    if (hell <= 0) return;
    const eck = netz?.eck ?? THREE.ShapeUtils.triangulateShape(rand.map(([x, y]) => new THREE.Vector2(x, y)), []), [u, o] = this.schein;
    if (netz) netz.eck = eck;
    const f = [0, 0, 0];
    for (const d of eck) for (const i of d) {
      const [x, y] = rand[i]!, k = clamp(y * 0.6 + 0.5);
      for (let j = 0; j < 3; j++) f[j] = lerp(u![j]!, o![j]!, k);
      this.ecke(x, y, f, hell, 0, 0, FLÄCHE);
    }
  }
  /** Zug aus vielen kurzen Strichen, an den Knicken auf Gehrung: Sonst klaffen dort Kerben. */
  zug(p: readonly P[], breit: number, licht: (k: number) => number, zu = false, f: Farbe = FARBE.linie): void {
    const n = p.length, q = (k: number): P => (zu ? p[(k + n) % n]! : p[clamp(k, 0, n - 1)]!);
    const quer = (k: number): P => {
      const a = q(k - 1), b = q(k), c = q(k + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
      const x = (b[0] - a[0]) / l + (c[0] - b[0]) / m, y = (b[1] - a[1]) / l + (c[1] - b[1]) / m, s = Math.hypot(x, y) || 1, lang = breit / ((k > 0 && k < n - 1) || zu ? Math.max(0.6, s / 2) : 1);
      return [(-y / s) * lang, (x / s) * lang];
    };
    let na = quer(0), ha = licht(0);
    for (let k = 0; k < (zu ? n : n - 1); k++) {
      const a = q(k), b = q(k + 1), nb = quer(k + 1), hb = licht(k + 1);
      if (ha > 0 || hb > 0) this.band(a, b, na, nb, ha, hb, f);
      [na, ha] = [nb, hb];
    }
  }
  private band(a: P, b: P, na: P, nb: P, ha: number, hb: number, f: Farbe): void {
    this.ecke(a[0] + na[0], a[1] + na[1], f, ha, 1, 0, LINIE);
    this.ecke(b[0] + nb[0], b[1] + nb[1], f, hb, 1, 0, LINIE);
    this.ecke(b[0] - nb[0], b[1] - nb[1], f, hb, -1, 0, LINIE);
    this.ecke(a[0] + na[0], a[1] + na[1], f, ha, 1, 0, LINIE);
    this.ecke(b[0] - nb[0], b[1] - nb[1], f, hb, -1, 0, LINIE);
    this.ecke(a[0] - na[0], a[1] - na[1], f, ha, -1, 0, LINIE);
  }
  strich(a: P, b: P, breit: number, ha: number, hb: number, f: Farbe = FARBE.linie): void {
    if (ha <= 0 && hb <= 0) return;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n: P = [(-(b[1] - a[1]) / l) * breit, ((b[0] - a[0]) / l) * breit];
    this.band(a, b, n, n, ha, hb, f);
  }
  stern([x, y]: P, r: number, hell: number, f: Farbe = FARBE.stern): void {
    if (hell <= 0 || r <= 0) return;
    for (let i = 0; i < 6; i++) { const u = i === 0 || i === 3 || i === 5 ? -1 : 1, v = i === 2 || i === 4 || i === 5 ? 1 : -1; this.ecke(x + u * r, y + v * r, f, hell, u, v, STERN); }
  }
  /**
   * Eine Linie, die von ihren Sternen nach beiden Seiten wächst, bis sie den Nachbarn auf halbem Weg trifft: So geht jede Reihenfolge.
   * `an`: an welchem Stützpunkt welcher Stern sitzt, aufsteigend. `weg`: Dort liegt etwas davor.
   */
  wächst(p: readonly P[], zu: boolean, an: readonly (readonly [stütze: number, stern: number])[], { g, lebt, calm }: Blatt, { breit = this.dick, hell = 1, weg }: { breit?: number; hell?: number; weg?: (p: P) => boolean } = {}): void {
    const n = p.length, ende = n - 1, stark = (lebt >= 0 ? 0.95 : 0.8) * hell;
    this.zug(p, breit, (roh) => {
      const k = roh % n;
      if (weg?.(p[k]!)) return 0;
      const i = an.findLastIndex(([s]) => s * FEIN <= k), vor = an[i] ?? (zu ? an.at(-1)! : null), nach = an[i + 1] ?? (zu ? an[0]! : null);
      const seit = vor ? (k - vor[0] * FEIN + n) % n : 0, bis = nach ? (nach[0] * FEIN - k + n) % n : 0, ganz = vor && nach ? seit + bis || n : vor ? ende - vor[0] * FEIN : nach![0] * FEIN;
      const nah = !nach || (vor && seit <= bis), s = g[(nah ? vor! : nach)[1]]!, weit = (vor && nach ? 2 : 1) * (nah ? seit : bis) / (ganz || 1);
      return stark * (calm ? s : clamp((s * 1.06 - weit) / 0.06));
    }, zu);
  }
  /** Ein Schwung Sterne aus `von` in Richtung `hin`, `t` 0 … 1 */
  schwung(von: P, hin: P, weit: number, streut: number, n: number, t: number, hell: number, fällt = 0.2): void {
    if (t <= 0 || t >= 1) return;
    const a0 = Math.atan2(hin[1], hin[0]), r = 1 - (1 - t) ** 3;
    for (let i = 0; i < n; i++) {
      const u = (i * 0.618 + 0.2) % 1, v = (i * 0.414 + 0.1) % 1, a = a0 + (u - 0.5) * streut, l = weit * (0.35 + 0.65 * v) * r;
      this.stern([von[0] + Math.cos(a) * l, von[1] + Math.sin(a) * l - t * t * fällt], 0.05 + 0.05 * v, hell * (1 - t) * smooth(0, 0.08, t));
    }
  }
  /** Ein Auge: ein runder Stern, oder zu als kleiner Bogen */
  auge([x, y]: P, r: number, lid: number, hell: number, f: Farbe): void {
    this.stern([x, y], r * (1 - lid) + 0.001, hell * 1.1 * (1 - lid), f);
    if (lid > 0.4) this.bogen([x, y], r * 0.65, 0.045, hell * lid);
  }
  /** Bogen: `hoch` > 0 wölbt sich nach oben, < 0 lächelt */
  bogen([x, y]: P, halb: number, hoch: number, hell: number, breit = 0.022): void {
    const at = (k: number): P => [x + (k / 4 - 0.5) * 2 * halb, y + Math.sin((k / 4) * Math.PI) * hoch];
    for (let i = 0; i < 4; i++) this.strich(at(i), at(i + 1), breit, hell, hell);
  }
}
