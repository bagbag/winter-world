/**
 * Begleiten durch den Berg: Vor dem Portal schwenkt die Kamera vor die Lok, fährt ihr auf dem Gleis voraus durch die Röhre, schaut ihr ins Gesicht
 * und kehrt danach zu dem Blick zurück, den der Nutzer gewählt hat. Der läuft darunter weiter und weiß davon nichts.
 */
import { clamp, damp, lerp, short } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import type { Roehre } from '../table/roehren.ts';
import { smoother, type View } from './arc.ts';
import type { Sight, Solid } from './sight.ts';
import type { Gleis, Point, Subject } from './subjects.ts';

/** So hoch über dem Gleis fährt das Auge, und so hoch liegt das Gesicht der Lok. */
const AUGE = 2.15, GESICHT = 1.45;
/** Abstand vor der Lok: üblich, und so weit reicht das Zoomen. */
const VORAUS = 6.8, VORAUS_VON = 5, VORAUS_BIS = 11;
/** So weit vor dem Mund steht der Schwenk schon auf dem Gleis, und so weit dahinter ist der Zug, ehe sie es verlässt. */
const LUFT = 4;
/** Größtes Drehtempo des Schwenks, kürzeste und längste Dauer in Sekunden */
const DREHT = 1.05, KURZ = 4.2, LANG = 6;
/** Blende, wenn kein Schwenk geht: bis es dunkel ist, danach ebenso lang wieder hell */
const BLENDE = 0.35;
/** Bleibt der Zug nicht mehr so lange im Berg, lohnt sich das Hineinblenden nicht. */
const LOHNT = 3;
const UMSEHEN = 1.5;
/** So zügig fährt ein Zug an. */
const ANFAHRT = 0.8;
/** So weit reicht der lichte Raum vor die Röhre, durchs Portal und den Einschnitt davor. */
const DAVOR = 5;
/** Ab diesem Tempo, in Einheiten je Sekunde neben dem Zug, wirkt ein Schwenk hastig. */
const GEMACH = 18, HASTIG = 27;
/** Findet sich nach dem Berg so lange kein freier Weg zurück, hilft auch dort die Blende. */
const GEDULD = 8;
/** Reihenfolge des Schwenks: Wann das Herangehen beginnt und endet; gedreht wird über die ganze Dauer. */
const HERAN = [[0, 1], [0, 0.65], [0.35, 1]] as const;
/** So viel steiler schaut sie unterwegs, um über Bäume und den eigenen Zug zu kommen. */
const STEIGT = [0, 0.3, 0.6] as const;
/** Proben je Schwenk, und wie viele davon je Bild gerechnet werden */
const PROBEN = 32, JE_BILD = 4;
/** So lange vor dem Schwenk beginnt die Suche nach seinem Weg. */
const VORLAUF = 0.3;
/** Kosten, ab denen ein Weg ausscheidet */
const ZU = 50;
/** Abstand des Auges zu anderen Zügen, und so weit schaut sie unterwegs voraus: länger, als die Blende zum Schließen braucht */
const FREI = 1, VORSICHT = [0.3, 0.6, 0.9, 1.2] as const;

type Bahn = { readonly heran: readonly [number, number]; readonly steigt: number; readonly T: number };
/** Ein Schwenk in der Auswahl. `dreh` ist sein ganzer Winkel, auch über eine halbe Drehung hinaus. */
type Weg = { readonly b: Bahn; readonly p: Point; readonly anfang: number; dreh: number; kosten: number; x: number; y: number; z: number; yaw: number; pitch: number };
type Plan = { readonly hin: boolean; readonly wahl: readonly Weg[]; i: number; rest: number };
type Lage = 'aus' | 'hin' | 'drin' | 'her';
export type Umfeld = {
  readonly sight: Sight;
  /** Bewegte Hindernisse in `t` Sekunden aufstellen */
  readonly prepare: (t: number) => void;
  /** Alle Züge, wie sie in `t` Sekunden stehen */
  readonly züge: (t: number) => readonly Solid[];
  readonly aspect: number;
  readonly half: number;
  /** Der Nutzer ist nah genug dran, dass der Weg in den Berg lohnt */
  readonly nah: boolean;
  readonly calm: boolean;
};

const o = pose(), a = pose();
/** Derselbe Winkel wie `neu`, aber ohne Sprung nach `alt` */
const weiter = (alt: number, neu: number): number => alt + short(neu - alt);
export const blickAus = (von: Point, auf: Point, out: View): View => {
  const x = von.x - auf.x, y = von.y - auf.y, z = von.z - auf.z, dist = Math.hypot(x, y, z);
  return Object.assign(out, { x: auf.x, y: auf.y, z: auf.z, yaw: Math.atan2(x, z), pitch: Math.asin(y / dist), dist });
};
export const stand = (v: View, out: Point): Point => {
  const c = Math.cos(v.pitch) * v.dist;
  return Object.assign(out, { x: v.x + Math.sin(v.yaw) * c, y: v.y + Math.sin(v.pitch) * v.dist, z: v.z + Math.cos(v.yaw) * c });
};

export class Tunnelfahrt {
  /** Abblende, 0 … 1 */
  veil = 0;
  lage: Lage = 'aus';
  private readonly roehren: readonly Roehre[];
  private zug: Subject | null = null;
  /** Fortschritt des Schwenks */
  private u = 0;
  private bahn: Bahn | null = null;
  private plan: Plan | null = null;
  /** Winkel vom Blick des Nutzers zum Blick auf die Lok, fortlaufend mitgezählt: Neu bestimmt spränge er um eine ganze Drehung, sobald jemand dabei zieht. */
  private dreh = 0;
  /** Läuft eine Blende, dann bis zu ihrem dunkelsten Augenblick; dort geschieht `dunkel`. */
  private blende: { t: number; readonly dunkel: () => void; da: boolean } | null = null;
  private voraus = VORAUS;
  private weit = VORAUS;
  private readonly kopf = { yaw: 0, pitch: 0, soll: { yaw: 0, pitch: 0 }, ruht: 9 };
  private warte = 0;
  private sucht = 0;
  private readonly v: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 1 };

  constructor(roehren: readonly Roehre[]) {
    this.roehren = roehren;
  }
  get an(): boolean {
    return this.lage !== 'aus';
  }
  /** Die Kamera gehört dem Tunnel mehr als dem Nutzer: Ziehen und Zoomen gelten dann hier. */
  get führt(): boolean {
    return this.lage === 'drin' || (this.an && this.u > 0.5);
  }

  /** Sie steht schon merklich woanders als der Blick des Nutzers, meist auf dem Gleis vor dem Zug. Dort darf niemand sie stehen lassen. */
  get gebunden(): boolean {
    return this.lage === 'drin' || (this.an && this.u > 0.15);
  }

  /** Wie tief dieser Punkt des Gleises in einer Röhre liegt; negativ davor, −Infinity weit weg von jeder */
  tief(x: number, z: number): number {
    for (const { path, von, bis, mund } of this.roehren) {
      const reicht = bis - von + 12;
      if (mund.every((m) => Math.hypot(x - m.x, z - m.z) > reicht)) continue;
      const q = path.nearest(x, z);
      if (q.d < 2 && q.s > von - 12 && q.s < bis + 12) return Math.min(q.s - von, bis - q.s);
    }
    return -Infinity;
  }
  /** Liegt der Punkt im lichten Raum einer Röhre oder gleich davor? Dort ist über dem Gleis immer frei (siehe tunnel.test.ts), auch wenn ein Modell als ganzer Klotz gemeldet ist. */
  readonly imRohr = (x: number, y: number, z: number): boolean => {
    for (const { path, von, bis, mund } of this.roehren) {
      if (mund.every((m) => Math.hypot(x - m.x, z - m.z) > bis - von + 6)) continue;
      const q = path.nearest(x, z);
      if (q.d < 1.9 && q.s > von - DAVOR && q.s < bis + DAVOR) return path.at(q.s, a), y > a.y - 0.2 && y < a.y + 4;
    }
    return false;
  };
  /** Weg der Lokspitze bis zum nächsten Mund, höchstens `bis` weit. 0, wenn sie schon drin ist. */
  private mund(g: Gleis, bis: number): number {
    const drin = (d: number): boolean => (g.at(d, 0, o), this.tief(o.x, o.z) > 0);
    for (let b = 0, vor = 0; b <= bis; vor = b, b += 4) {
      if (!drin(b)) continue;
      if (!b) return 0;
      let c = vor, d = b;
      while (d - c > 0.1) { const m = (c + d) / 2; if (drin(m)) d = m; else c = m; }
      return d;
    }
    return Infinity;
  }
  /** Ist alles zwischen der Kamera und dem Begleiteten wieder im Freien? */
  private draußen(g: Gleis, hinten: number, t = 0, schritt = 2): boolean {
    const a = -hinten - LUFT, b = this.voraus + LUFT, n = Math.ceil((b - a) / schritt);
    for (let i = 0; i <= n; i++) if (g.at(lerp(a, b, i / n), t, o), this.tief(o.x, o.z) > -0.5) return false;
    return true;
  }
  /** So weit hinter der Lokspitze ist der Begleitete, auch wenn er im letzten Wagen sitzt. */
  private hinten(s: Subject, g: Gleis): number {
    const p = { x: 0, y: 0, z: 0 };
    g.at(0, 0, o);
    return s.at(0, p) ? Math.max(g.mitte, Math.hypot(p.x - o.x, p.z - o.z)) : g.mitte;
  }

  /** Vor der Lok, in `t` Sekunden */
  private vorn(g: Gleis, t: number, out: View): View {
    g.at(this.voraus, t, o);
    const von = { x: o.x, y: o.y + AUGE, z: o.z };
    g.at(-0.4, t, o);
    return blickAus(von, { x: o.x, y: o.y + GESICHT, z: o.z }, out);
  }
  private mische(frei: View, vorn: View, u: number, { heran, steigt }: Bahn, dreh: number, out: View): View {
    const e = smoother(u), n = smoother(clamp((u - heran[0]) / (heran[1] - heran[0])));
    for (const k of ['x', 'y', 'z'] as const) out[k] = lerp(frei[k], vorn[k], e);
    out.yaw = frei.yaw + dreh * e;
    out.pitch = lerp(frei.pitch, vorn.pitch, n) + steigt * 4 * n * (1 - n);
    out.dist = Math.exp(lerp(Math.log(frei.dist), Math.log(vorn.dist), n));
    return out;
  }
  /** Beginnt die Suche nach dem ruhigsten Schwenk, der nirgends anstößt und in `zeit` Sekunden noch zu schaffen ist. Gerechnet wird für den Start in `VORLAUF` Sekunden, bis dahin auf die Bilder verteilt. */
  private suche(g: Gleis, frei: View, hin: boolean, zeit = Infinity): Plan {
    const kurz = short(this.vorn(g, 0, this.v).yaw - frei.yaw), wahl: Weg[] = [];
    for (const seite of [-1, 1]) for (const heran of HERAN) for (const steigt of STEIGT) {
      const dreh = kurz < 0 === seite < 0 ? kurz : kurz + seite * 2 * Math.PI, weit = Math.abs(dreh), ruhig = Math.max(KURZ, (1.875 * weit) / DREHT), T = hin ? Math.min(ruhig, zeit - VORLAUF) : 1.1 * ruhig; // zurück drängt nichts
      if (ruhig <= LANG && T > 0.75 * ruhig) wahl.push({ b: { heran, steigt, T }, anfang: dreh, dreh, kosten: 0.5 * weit + 0.6 * steigt + (heran[0] || heran[1] < 1 ? 0.15 : 0), x: NaN, y: 0, z: 0, yaw: NaN, pitch: 0, p: { x: NaN, y: 0, z: 0 } });
    }
    return { hin, wahl, i: 1, rest: VORLAUF };
  }
  /** Ein paar Proben weiter. Rückgabe: So weit ist sie. */
  private rechne({ hin, wahl, rest, i }: Plan, s: Subject, g: Gleis, frei: View, ü: Umfeld): number {
    const ziel: Point = { x: 0, y: 0, z: 0 }, jetzt: Point = { x: 0, y: 0, z: 0 }, f: View = { ...frei }, v: View = { ...frei }, m: View = { ...frei };
    s.at(0, jetzt);
    // Alle Bahnen gemeinsam: Die Fahrzeuge stehen je Zeitpunkt nur einmal auf.
    for (const bis = Math.min(PROBEN, i + JE_BILD); i < bis; i++) for (const T of new Set(wahl.filter((w) => w.kosten < ZU).map((w) => w.b.T))) {
      const u = i / PROBEN, t = Math.max(0, rest) + u * T;
      ü.prepare(t);
      s.at(t, ziel);
      for (const k of ['x', 'y', 'z'] as const) f[k] = frei[k] + ziel[k] - jetzt[k];
      this.vorn(g, t, v);
      for (const w of wahl) {
        if (w.b.T !== T || w.kosten >= ZU) continue;
        const e = hin ? u : 1 - u;
        w.dreh = weiter(w.dreh, v.yaw - f.yaw);
        const { x: ax, y: ay, z: az } = w.p, p = stand(this.mische(f, v, e, w.b, w.dreh, m), w.p);
        const x = p.x - ziel.x, y = p.y - ziel.y, z = p.z - ziel.z, tempo = (Math.hypot(x - w.x, y - w.y, z - w.z) * PROBEN) / T;
        if (tempo > GEMACH) w.kosten += !hin && tempo > HASTIG ? ZU : 0.08 * (tempo - GEMACH);
        const wende = (Math.hypot((m.yaw - w.yaw) * Math.cos(m.pitch), m.pitch - w.pitch) * PROBEN) / T;
        if (wende > 1.12) w.kosten += wende > 1.4 ? ZU : 1;
        Object.assign(w, { x, y, z, yaw: m.yaw, pitch: m.pitch });
        const luft = 0.6 + 1.2 * (1 - e);
        // Auch zwischen zwei Proben: Ein Mast ist dünner als ihr Abstand.
        if ([0, 0.33, 0.67].some((q) => { const x = p.x + (ax - p.x) * q, y = p.y + (ay - p.y) * q, z = p.z + (az - p.z) * q; return ü.sight.crowded(x, y, z, luft) && !this.imRohr(x, y, z); })) w.kosten += ZU;
        else if (!ü.sight.clear(p.x, p.y, p.z, m.x, m.y, m.z, s.key, 0.9)) w.kosten += 0.35;
      }
    }
    ü.prepare(0);
    return i;
  }
  /** Führt die Suche ein Bild weiter. Der Schwenk, sobald es losgehen soll; null, wenn es keinen gibt; undefined, solange sie läuft. */
  private plant(dt: number, s: Subject, g: Gleis, frei: View, ü: Umfeld): Weg | null | undefined {
    const plan = this.plan!;
    plan.rest -= dt;
    if (plan.i < PROBEN) plan.i = this.rechne(plan, s, g, frei, ü);
    const best = plan.wahl.reduce<Weg | null>((a, b) => (b.kosten < (a?.kosten ?? ZU) ? b : a), null);
    if (best && (plan.i < PROBEN || plan.rest > dt / 2)) return undefined;
    this.plan = null;
    return best;
  }
  /** Steht oder fährt dort, wo das Auge in `t` Sekunden wäre, ein Zug? */
  private belegt(g: Gleis, t: number, ü: Umfeld): boolean {
    g.at(this.voraus, t, o);
    const { x, z } = o, y = o.y + AUGE;
    return ü.züge(t).some((q) => {
      if (q.kind !== 'quader' || y < q.y0 - FREI || y > q.y1 + FREI) return false;
      const dx = x - q.x, dz = z - q.z, c = Math.cos(q.ry), n = Math.sin(q.ry);
      return Math.abs(dx * c - dz * n) < q.w / 2 + FREI && Math.abs(dx * n + dz * c) < q.d / 2 + FREI;
    });
  }
  /** Ist das Gleis vor der Lok frei, bis sie wieder ganz im Freien ist? Hält ein Zug im Weg, führe das Auge in ihn hinein: Dann bleibt sie draußen. */
  private freieBahn(s: Subject, g: Gleis, ü: Umfeld): boolean {
    const dt = clamp(4 / Math.max(g.v, 0.1), 0.3, 1), hinten = this.hinten(s, g);
    for (let t = 0, drin = false; t < 40; t += dt) {
      const innen = !this.draußen(g, hinten, t, 9);
      if (drin && !innen) return true;
      drin ||= innen;
      if (drin && this.belegt(g, t, ü)) return false;
    }
    return true;
  }

  private blendet(dunkel: () => void): void {
    this.plan = null;
    this.blende ??= { t: 0, dunkel, da: false };
  }
  /** Je Bild vor dem Blick des Nutzers: Beginnt oder endet etwas? `frei` ist dessen Blick, `s` wem er folgt. Rückgabe: Wer gerade fährt, liegt nicht mehr auf dem Berg, sondern im Berg. */
  schritt(dt: number, s: Subject | null, frei: View, ü: Umfeld, umschalten: () => void): void {
    if (this.blende) {
      const b = this.blende;
      b.t += dt;
      if (b.t >= BLENDE && !b.da) (b.da = true), b.dunkel();
      this.veil = clamp(1.15 * (b.t < BLENDE ? b.t / BLENDE : 2 - b.t / BLENDE)); // rund um den Schnitt ganz zu
      if (b.t >= 2 * BLENDE) (this.blende = null), (this.veil = 0);
    }
    const passt = clamp(1.6 / (ü.half * ü.aspect), VORAUS, 9.5);
    this.weit = clamp(this.weit, VORAUS_VON, VORAUS_BIS);
    this.voraus = damp(this.voraus, clamp(this.weit * (passt / VORAUS), VORAUS_VON, VORAUS_BIS), 5, dt);
    const k = this.kopf;
    if ((k.ruht += dt) > UMSEHEN || this.lage === 'her') k.soll.yaw = damp(k.soll.yaw, 0, 1.6, dt), k.soll.pitch = damp(k.soll.pitch, 0, 1.6, dt);
    k.yaw = damp(k.yaw, k.soll.yaw, 10, dt);
    k.pitch = damp(k.pitch, k.soll.pitch, 10, dt);
    if (this.an) s = this.zug;
    const g = s?.gleis?.();
    if (!s || !g) {
      // Wer begleitet wird, ist ausgestiegen.
      if (this.an && !this.blende) this.blendet(() => (this.aus(), umschalten()));
      return;
    }
    this.warte -= dt;
    const beginnt = (lage: Lage): void => {
      this.zug = s;
      this.lage = lage;
      this.u = lage === 'drin' ? 1 : 0;
      this.voraus = passt;
      this.weit = VORAUS;
      this.sucht = 0;
      Object.assign(k, { yaw: 0, pitch: 0, ruht: 9 });
      k.soll.yaw = k.soll.pitch = 0;
      if (lage === 'drin') umschalten();
    };
    const hinaus = (): void => (this.aus(), umschalten());
    if (this.lage === 'aus') {
      if (!ü.nah || this.blende) return void (this.plan = null);
      const bald = LANG + VORLAUF, weg = this.mund(g, g.v * bald + (g.v < 6 ? (ANFAHRT / 2) * bald ** 2 : 0) + passt + 2 * LUFT);
      if (weg === Infinity) return void (this.plan = null);
      const rest = weg - passt - LUFT, langsam = rest > 0 && g.v < 6;
      // Ein langsamer Zug fährt vielleicht gleich an. Wer zu früh vorn ist, fährt nur etwas länger voraus.
      const zeit = langsam ? (Math.sqrt(g.v ** 2 + 2 * ANFAHRT * rest) - g.v) / ANFAHRT : rest / Math.max(g.v, 0.5);
      if (weg === 0) {
        // Schon im Berg, etwa weil das Begleiten hier begann: Nur wenn er fährt und noch genug davon kommt.
        g.at(Math.max(g.v, 1) * LOHNT, 0, o);
        if (this.warte > 0 || g.v < 0.5 || this.tief(o.x, o.z) <= 0) return;
        this.warte = 0.5;
        if (this.freieBahn(s, g, ü)) this.blendet(() => beginnt('drin'));
      } else if (zeit < BLENDE + 0.1) {
        this.plan = null;
        if (this.warte > 0) return;
        this.warte = 0.2;
        if (this.freieBahn(s, g, ü)) this.blendet(() => beginnt('drin'));
      } else if (this.plan) {
        const weg = this.plant(dt, s, g, frei, ü);
        if (weg === undefined) return;
        this.warte = Math.min(0.2, zeit - BLENDE);
        // Erst los, wenn es Zeit wird; bis dahin gehört das Bild dem Nutzer. Die nächste Suche wäre erst in 0,2 + VORLAUF Sekunden fertig.
        if (weg && zeit < weg.b.T + 0.7) (this.bahn = weg.b), (this.dreh = weg.anfang), beginnt('hin');
      } else if (!ü.calm && this.warte <= 0 && zeit < LANG + VORLAUF && zeit - VORLAUF > 0.75 * KURZ && g.v > 0.5) {
        this.voraus = passt;
        if (this.freieBahn(s, g, ü)) this.plan = this.suche(g, frei, true, zeit);
        else this.warte = 0.5;
      }
    } else if (this.lage === 'hin') {
      const rest = this.mund(g, 200) - this.voraus - 1.5, T = this.bahn!.T;
      // Beschleunigt der Zug, eilt sie mit; reicht auch das nicht, bleibt die Blende.
      const nötig = rest < 190 ? ((1 - this.u) * g.v) / Math.max(rest, 0.01) : 0;
      if (this.warte <= 0) {
        this.warte = 0.2;
        if (VORSICHT.some((t) => this.belegt(g, (1 - this.u) * T + t, ü))) this.blendet(hinaus);
      }
      if (nötig > 1.5 / T && this.u < 0.98) this.blendet(() => ((this.lage = 'drin'), (this.u = 1)));
      this.u = Math.min(1, this.u + dt * clamp(nötig, 1 / T, 1.5 / T));
      if (this.u === 1) this.lage = 'drin';
    } else if (this.lage === 'drin') {
      if (this.blende) return;
      if (this.warte <= 0) {
        this.warte = 0.2;
        // Ein anderer Zug bremst voraus oder steht schon: hinaus, ehe das Auge in ihm steckt.
        if (VORSICHT.some((t) => this.belegt(g, t, ü))) return this.blendet(hinaus);
        const da = this.draußen(g, this.hinten(s, g));
        if (da) this.sucht += 0.2;
        if (!this.plan && da) {
          // Kommt der nächste Tunnel gleich, lohnt der Weg zurück nicht.
          if (this.mund(g, g.v * (2 * LANG + 1)) < Infinity && this.freieBahn(s, g, ü)) return;
          if (ü.calm) return this.blendet(() => this.aus());
          this.plan = this.suche(g, frei, false);
        }
      }
      if (!this.plan) return;
      const weg = this.plant(dt, s, g, frei, ü);
      if (weg) (this.bahn = weg.b), (this.dreh = weg.anfang), (this.lage = 'her');
      else if (weg === null && this.sucht > GEDULD) this.blendet(() => this.aus());
    } else {
      this.u = Math.max(0, this.u - dt / this.bahn!.T);
      if (!this.u) this.aus();
    }
  }
  /** Mischt den Blick dieses Bilds; `v` kommt als Blick des Nutzers und geht als das, was zu sehen ist. */
  blick(v: View): void {
    const g = this.zug?.gleis?.();
    if (!this.an || !g) return;
    const w = this.lage === 'drin' ? 1 : this.u, vorn = this.vorn(g, 0, this.v);
    if (w === 1) Object.assign(v, vorn);
    else {
      this.dreh = weiter(this.dreh, vorn.yaw - v.yaw);
      this.mische({ ...v }, vorn, w, this.bahn!, this.dreh, v);
    }
    const { yaw, pitch } = this.kopf;
    if (Math.abs(yaw) + Math.abs(pitch) < 1e-4) return;
    // Der Kopf dreht sich, das Auge bleibt auf dem Gleis.
    const p = stand(v, { x: 0, y: 0, z: 0 });
    v.yaw += yaw * w;
    // Ein schon steilerer Blick bleibt, wie er ist, sonst spränge das Bild am Ende dorthin zurück.
    v.pitch = clamp(v.pitch + pitch * w, Math.min(-0.9, v.pitch), Math.max(0.9, v.pitch));
    const q = stand({ ...v, x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
    v.x = p.x - q.x;
    v.y = p.y - q.y;
    v.z = p.z - q.z;
  }

  /* ------------------------------------------------------------ Eingaben */
  dreht(yaw: number, pitch: number): void {
    const { soll } = this.kopf;
    soll.yaw = clamp(soll.yaw + yaw, -Math.PI, Math.PI);
    // Weiter hinauf sieht man vor dem Berg nur die Zimmerdecke.
    soll.pitch = clamp(soll.pitch + pitch, -0.25, 0.6);
    this.kopf.ruht = 0;
  }
  zoomt(k: number): void {
    this.weit = clamp(this.weit * k, VORAUS_VON, VORAUS_BIS);
  }
  /** Losgelassen vor der Lok: Die Fahrt geht bis ins Dunkel weiter, dann gilt der Blick von außen. */
  verlässt(umschalten: () => void): void {
    // Wird es gerade erst wieder hell, schließt die Blende von dort aus.
    const b = this.blende, t = b ? (b.da ? 2 * BLENDE - b.t : b.t) : 0;
    this.plan = null;
    this.blende = { t, da: false, dunkel: () => (this.aus(), umschalten()) };
  }
  /** Doch nicht hinein: Die Suche endet, und eine Blende, die sich gerade schließt, öffnet sich wieder. */
  bleibt(): void {
    const b = this.blende;
    this.plan = null;
    if (b && !b.da) (b.t = 2 * BLENDE - b.t), (b.da = true);
  }
  aus(): void {
    this.lage = 'aus';
    this.zug = null;
    this.bahn = this.plan = null;
    this.u = 0;
  }
  /** Sofort weg, auch der Schleier: Das Bild wechselt ohnehin. */
  weg(): void {
    this.aus();
    this.blende = null;
    this.veil = 0;
  }
}
