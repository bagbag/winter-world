import { BatchedMesh, DataTexture, ShaderMaterial, WebGLRenderTarget, type PixelFormat } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import './diagnose.css';
import type { CameraRig } from './view/camera/rig.ts';
import type { Session } from './session.ts';
import type { World } from './sim/world.ts';
import type { Own } from './contract.ts';
import { h, text } from './ui/dom.ts';
import { einig, gleich, gleicheTeile } from './stufen.ts';
import type { Engine } from './view/engine.ts';
import type { Stage } from './view/stage.ts';

/**
 * Was bremst: das Rechnen, die Shader, das Hochladen, die vielen einzelnen Zeichnungen oder die Zahl der Bildpunkte? Mit `?diagnose` misst die Seite das nach dem Herantreten selbst,
 * immer auf „Niedrig“, und zeigt eine Tafel zum Abfotografieren. Verschickt wird nichts. In keinem Schritt darf noch ein Shader entstehen, darum bereitet `vor` alle Fassungen vorher.
 */
type Mittel = {
  readonly own: World; readonly eng: Engine; readonly stage: Stage; readonly view: Session; readonly rig: CameraRig;
  /** Lässt die Welt vorlaufen, bis nach dem Stellen der Uhr jeder am Platz ist */
  readonly vorlauf: (schritte: number) => Promise<void>;
  /** Ob die Stufe von selbst gewählt war und ob sie nach einem Bildverlust tiefer lag */
  readonly wahl: { readonly auto: boolean; readonly gespart: boolean };
  /** Die Tafel steht, gezeichnet werden muss nichts mehr. */
  readonly fertig: () => void;
};
type Teil = 'welt' | 'bühne' | 'zeichnen' | 'rest';
type Bild = Record<Teil, number> & { dauer: number; aufrufe: number; einzeln: number; kb: number; dreiecke: number; grafik: Grafik | null };
/** `an` verändert das Bild und liefert den Rückweg. */
type Schritt = { readonly name: string; readonly an?: (m: Mittel) => () => void };

/** Über der Stadt, derselbe Blick wie in tools/measure.mjs */
const STADT = { x: 0, z: 6, yaw: 0, pitch: 0.55, dist: 190 };
const UHR = 15, RUHE = 2500, DAUER = 6000, STUFE = gleich('niedrig');
/** So lange bewegt sich die Bühne zu Beginn von „Standbild“ noch: Erst sie nimmt nach „Volle Shader“ die einfachen wieder. */
const NOCH = 1000;
const SCHRITTE: readonly Schritt[] = [
  { name: 'Stadt, normal' },
  {
    name: 'Volle Shader',
    an: ({ eng }) => {
      eng.abweichend({ leicht: false });
      return () => eng.setLevel(STUFE);
    },
  },
  {
    // Dieselben Zeichnungen, aber nichts Neues für die Grafikkarte. Ein Sammelnetz hat nur eine Liste, und die ist im Schatten anders als im Bild:
    // Damit sie nicht zweimal je Bild hinübermuss, bekommt hier jeder der beiden Durchgänge seine eigene.
    name: 'Standbild',
    an: ({ eng: { gl }, stage }) => {
      const ab = performance.now() + NOCH, zeichne = gl.renderBufferDirect, listen = { bild: new Map<BatchedMesh, DataTexture>(), schatten: new Map<BatchedMesh, DataTexture>() };
      let steht = false;
      stage.update = (...a) => {
        steht = performance.now() > ab;
        if (!steht) Object.getPrototypeOf(stage).update.apply(stage, a);
      };
      gl.renderBufferDirect = (kamera, szene, form, stoff, o, gruppe) => {
        if (!steht || !(o instanceof BatchedMesh)) return zeichne(kamera, szene, form, stoff, o, gruppe);
        // Im Schatten nennt three keine Szene.
        const l = o as unknown as { _indirectTexture: DataTexture }, echt = l._indirectTexture, je = listen[szene ? 'bild' : 'schatten'];
        let liste = je.get(o);
        if (!liste) {
          const { data, width, height } = echt.image as { data: Uint32Array<ArrayBuffer>; width: number; height: number };
          je.set(o, (liste = new DataTexture(data.slice(), width, height, echt.format as PixelFormat, echt.type)));
          liste.needsUpdate = true;
        }
        l._indirectTexture = liste;
        zeichne(kamera, szene, form, stoff, o, gruppe);
        l._indirectTexture = echt;
      };
      return () => {
        Reflect.deleteProperty(stage, 'update');
        gl.renderBufferDirect = zeichne;
        for (const je of Object.values(listen)) for (const t of je.values()) t.dispose();
      };
    },
  },
  {
    // Alle Sammelnetze, auch Autos, Türen und Kleinkram: je ein Aufruf, aber für manche Grafikkarte Hunderte einzelne Zeichnungen
    name: 'Ohne Leute und Züge',
    an: ({ eng: { gl } }) => {
      const zeichne = gl.renderBufferDirect;
      gl.renderBufferDirect = (...a) => void (a[4] instanceof BatchedMesh || zeichne(...a));
      return () => void (gl.renderBufferDirect = zeichne);
    },
  },
  {
    name: 'Halbe Auflösung',
    an: ({ eng }) => {
      // Die Feinheit richtet sich nach der Bildhöhe. Bliebe sie nicht stehen, sänken mit den Bildpunkten auch die Dreiecke.
      for (const k of ['height', 'rows'] as const) Object.defineProperty(eng, k, { value: eng[k], configurable: true });
      eng.abweichend({ pixel: eng.gl.getPixelRatio() / 2 });
      return () => {
        for (const k of ['height', 'rows']) Reflect.deleteProperty(eng, k);
        eng.setLevel(STUFE);
      };
    },
  },
  { name: 'Stadt, noch mal' },
];

type Pass = 'karten' | 'schatten' | 'bild' | 'glühen';
/** Was die Grafikkarte an einem Bild tat, in ms. `offen`: So viele Antworten fehlen noch. */
type Grafik = Partial<Record<Pass, number>> & { offen: number };
/**
 * Zeit der Grafikkarte je Durchgang, wo der Browser sie verrät (Chrome). Eine Stoppuhr läuft immer nur von einem Zielbild zum nächsten,
 * die Antwort kommt Bilder später. Handys zeichnen in Kacheln und zählen dabei nicht genau: Es gilt das Verhältnis, nicht die Millisekunde.
 */
class Stoppuhr {
  private readonly c: WebGL2RenderingContext;
  private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private bild: Grafik | null = null;
  private pass: Pass | null = null;
  private wartend: { q: WebGLQuery; pass: Pass; bild: Grafik }[] = [];

  constructor(eng: Engine) {
    const { gl } = eng;
    this.c = gl.getContext() as WebGL2RenderingContext;
    this.ext = this.c.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext;
    if (!this.ext) return;
    // Vor `Engine.render` entstehen die Karten, darin zuerst das Bild samt Schatten und danach das Glühen.
    let malt = false, haupt: unknown = null, schatten = false;
    const ziel = gl.setRenderTarget.bind(gl), render = eng.render.bind(eng), karte = gl.shadowMap.render.bind(gl.shadowMap);
    gl.setRenderTarget = (t, ...rest) => {
      if (malt) haupt ??= t;
      this.wechsel(schatten ? 'schatten' : !malt ? 'karten' : t === haupt ? 'bild' : 'glühen');
      ziel(t, ...rest);
    };
    gl.shadowMap.render = (...a) => {
      // Auch jeder Durchgang des Glühens kommt hier vorbei, dann ohne etwas zu zeichnen.
      if (!gl.shadowMap.needsUpdate) return karte(...a);
      schatten = true;
      karte(...a);
      schatten = false;
      this.wechsel('bild');
    };
    eng.render = () => {
      malt = true;
      haupt = null;
      render();
      malt = false;
      this.wechsel(null);
    };
  }
  private wechsel(pass: Pass | null): void {
    if (pass === this.pass) return;
    if (this.pass) this.c.endQuery(this.ext!.TIME_ELAPSED_EXT);
    this.pass = this.bild && pass;
    if (!this.bild || !pass) return;
    const q = this.c.createQuery()!;
    this.c.beginQuery(this.ext!.TIME_ELAPSED_EXT, q);
    this.wartend.push({ q, pass, bild: this.bild });
    this.bild.offen++;
  }
  /** Ein neues Bild; `null`, wenn es nicht zählt */
  beginn(zählt: boolean): Grafik | null {
    if (!this.ext) return null;
    const { c } = this;
    this.wechsel(null);
    const gestört = c.getParameter(this.ext.GPU_DISJOINT_EXT) as boolean;
    while (this.wartend[0] && c.getQueryParameter(this.wartend[0].q, c.QUERY_RESULT_AVAILABLE)) {
      const { q, pass, bild } = this.wartend.shift()!;
      // Gestört heißt: Die Karte schlief oder änderte ihren Takt. Dann zählt das ganze Bild nicht.
      if (!gestört) bild.offen--;
      bild[pass] = (bild[pass] ?? 0) + (c.getQueryParameter(q, c.QUERY_RESULT) as number) / 1e6;
      c.deleteQuery(q);
    }
    return (this.bild = zählt ? { offen: 0 } : null);
  }
}

/** Zählt je Bild, was three nicht verrät: die einzelnen Zeichnungen in den Sammelaufrufen und was an Daten zur Grafikkarte geht. */
class Zähler {
  /** Zeichnungen über die gezählten Aufrufe hinaus */
  mehr = 0;
  bytes = 0;

  constructor(eng: Engine) {
    const c = eng.gl.getContext() as WebGL2RenderingContext, viele = c.getExtension('WEBGL_multi_draw') as Record<'multiDrawElementsWEBGL' | 'multiDrawArraysWEBGL', (...a: unknown[]) => void> | null;
    const davor = <K extends string>(o: Record<K, (...a: never[]) => unknown>, k: K, zähle: (a: readonly unknown[]) => void): void => {
      const echt = o[k] as (...a: unknown[]) => unknown;
      o[k] = (...a: unknown[]) => (zähle(a), echt.apply(o, a));
    };
    // Die Zahl der Zeichnungen steht in beiden Aufrufen zuletzt.
    if (viele) for (const k of ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL'] as const) davor(viele, k, (a) => (this.mehr += (a.at(-1) as number) - 1));
    const fläche = (w: unknown, h: unknown, format: unknown, daten: unknown): void => {
      if (ArrayBuffer.isView(daten)) this.bytes += (w as number) * (h as number) * ('BYTES_PER_ELEMENT' in daten ? (daten.BYTES_PER_ELEMENT as number) : 1) * (format === c.RGBA || format === c.RGBA_INTEGER ? 4 : format === c.RGB ? 3 : format === c.RG || format === c.RG_INTEGER ? 2 : 1);
    };
    davor(c, 'texImage2D', (a) => fläche(a[3], a[4], a[6], a[8]));
    davor(c, 'texSubImage2D', (a) => fläche(a[4], a[5], a[6], a[8]));
    davor(c, 'bufferData', ([, d]) => (this.bytes += ArrayBuffer.isView(d) ? d.byteLength : 0));
    davor(c, 'bufferSubData', ([, , d, , n]) => (this.bytes += n ? (n as number) * (d as Uint8Array).BYTES_PER_ELEMENT : (d as Uint8Array).byteLength));
  }
  /** Seit dem letzten Ruf */
  nimm(): { mehr: number; kb: number } {
    const q = { mehr: this.mehr, kb: this.bytes / 1024 };
    this.mehr = this.bytes = 0;
    return q;
  }
}

/** Bilder je Sekunde, die der Bildschirm abholt, und wie lange Prozessor und Grafikkarte für immer dieselbe Arbeit brauchen, in ms */
type Probe = { readonly hz: number; readonly rechnen: number; readonly grafik: number };
/** Vor und nach der Messung: Nur daran sieht man, ob das Gerät selbst gedrosselt ist. */
class Proben {
  private readonly eng: Engine;
  private readonly feld = new Float32Array(4096);
  private readonly ziel = new WebGLRenderTarget(1024, 1024, { depthBuffer: false });
  private readonly blatt = new FullScreenQuad(new ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader: 'void main(){ vec4 v=gl_FragCoord.xyxy*vec4(0.013,0.017,0.019,0.023); for(int i=0;i<1024;i++) v=fract(v.yzwx*3.7+v*1.3+0.1); gl_FragColor=v; }',
  }));

  constructor(eng: Engine) {
    this.eng = eng;
    // Sonst hielte main.ts diesen Shader für einen vergessenen.
    eng.bekannt++;
  }
  /** Hält die Seite an, damit nichts anderes mitzählt. Wer derweil ein Bild bestellt, bekommt es danach. */
  async nimm(): Promise<Probe> {
    const bestelle = window.requestAnimationFrame, später: FrameRequestCallback[] = [], bild = (): Promise<number> => new Promise((r) => bestelle.call(window, r));
    window.requestAnimationFrame = (f) => später.push(f);
    try {
      // Ein Bild der Seite ist schon bestellt.
      for (let i = 0; i < 3; i++) await bild();
      const rechnen = this.stoppe(() => this.rechne()), grafik = this.stoppe(() => this.male()), takte: number[] = [];
      for (let i = 0; i < 5; i++) await bild();
      for (let t = await bild(), ende = t + 700; t < ende; ) {
        const n = await bild();
        takte.push(n - t);
        t = n;
      }
      return { hz: 1000 / rang(takte, 0.5), rechnen, grafik };
    } finally {
      window.requestAnimationFrame = bestelle;
      for (const f of später) bestelle.call(window, f);
    }
  }
  /** Erst warmlaufen: Aus der Ruhe takten Prozessor und Grafikkarte niedrig. */
  private stoppe(arbeit: () => void): number {
    const zeit = (): number => ((t) => (arbeit(), performance.now() - t))(performance.now());
    for (const ab = performance.now(); performance.now() - ab < 300; ) arbeit();
    return rang(Array.from({ length: 9 }, zeit), 0.5);
  }
  private rechne(): void {
    const { feld } = this;
    for (let i = 0, x = 1; i < 4e6; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      feld[x & 4095] = Math.sqrt(feld[(x >>> 12) & 4095]! + i);
    }
  }
  private male(): void {
    const { gl } = this.eng;
    gl.setRenderTarget(this.ziel);
    this.blatt.render(gl);
    // Wer ein Ergebnis liest, wartet, bis es da ist.
    gl.readRenderTargetPixels(this.ziel, 0, 0, 1, 1, new Uint8Array(4));
    gl.setRenderTarget(null);
  }
}

const NAMEN = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch', voll: 'Voll' } as const, MENGE = { niedrig: 'Wenige', mittel: 'Mehr', hoch: 'Alle' } as const;
const rang = (l: readonly number[], p: number): number => [...l].sort((a, b) => a - b)[Math.floor(l.length * p)]!;
const komma = (v: number): string => v.toFixed(1).replace('.', ',');
const rechnen = (b: Bild): number => b.welt + b.bühne + b.zeichnen + b.rest;
const lange = (l: readonly Bild[]): readonly Bild[] => ((m) => l.filter((b) => b.dauer > 2 * m))(rang(l.map((b) => b.dauer), 0.5));
const mitte = (l: readonly number[]): string => (l.length ? komma(rang(l, 0.5)) : '–');
const PASS: readonly Pass[] = ['schatten', 'bild', 'karten', 'glühen'];
const grafik = (...p: readonly Pass[]) => (l: readonly Bild[]): string => mitte(l.flatMap(({ grafik: g }) => (g && !g.offen && g.bild !== undefined ? [p.reduce((s, q) => s + (g[q] ?? 0), 0)] : [])));
const ZEILEN: readonly (readonly [string, (l: readonly Bild[]) => string])[] = [
  ['Bilder je Sekunde', (l) => komma((l.length * 1000) / l.reduce((s, b) => s + b.dauer, 0))],
  ['Bilddauer, Mitte (ms)', (l) => komma(rang(l.map((b) => b.dauer), 0.5))],
  ['Bilddauer, 95 % (ms)', (l) => komma(rang(l.map((b) => b.dauer), 0.95))],
  ['Bilder über doppelter Mitte', (l) => String(lange(l).length)],
  ['– Rechnen darin (ms)', (l) => mitte(lange(l).map(rechnen))],
  ['Rechnen gesamt (ms)', (l) => mitte(l.map(rechnen))],
  ['– Welt', (l) => komma(rang(l.map((b) => b.welt), 0.5))],
  ['– Bühne', (l) => komma(rang(l.map((b) => b.bühne), 0.5))],
  ['– Zeichnen', (l) => komma(rang(l.map((b) => b.zeichnen), 0.5))],
  ['Grafik gesamt (ms)', grafik(...PASS)],
  ['– Schatten', grafik('schatten')],
  ['– Bild', grafik('bild')],
  ['– Karten', grafik('karten')],
  ['– Glühen und Ausgabe', grafik('glühen')],
  ['Zeichenaufrufe', (l) => String(rang(l.map((b) => b.aufrufe), 0.5))],
  ['Einzelne Zeichnungen', (l) => String(rang(l.map((b) => b.einzeln), 0.5))],
  ['Hochgeladen (KB)', (l) => String(Math.round(rang(l.map((b) => b.kb), 0.5)))],
  ['Dreiecke (Tausend)', (l) => String(Math.round(rang(l.map((b) => b.dreiecke), 0.5) / 1000))],
];

export class Messung {
  private readonly m: Mittel;
  private readonly el = h('div', { id: 'messung', class: 'läuft', role: 'status' });
  /** −1, solange noch vorbereitet wird */
  private n = -1;
  /** Beginn des Schritts, Beginn des letzten Bildes und die letzte Marke */
  private ab = 0;
  private last = 0;
  private t = 0;
  private bereit = false;
  private bild: (Record<Teil, number> & { grafik: Grafik | null }) | null = null;
  private readonly uhr: Stoppuhr;
  private readonly zähler: Zähler;
  private readonly prüfer: Proben;
  private proben: Probe[] = [];
  /** Gerade läuft eine Probe. */
  private probt = false;
  /** Zählt die Anfänge: Eine Probe von vor dem letzten gilt nicht mehr. */
  private anlauf = 0;
  /** Was vor der Messung eingestellt war */
  private readonly vorher: Own;
  private bilder: Bild[] = [];
  private spalten: string[][] = [];
  private zurück: (() => void) | undefined;
  private readonly neu = (): void => this.vonVorn();

  constructor(m: Mittel) {
    this.m = m;
    const { own, eng, vorlauf } = m;
    this.vorher = eng.level;
    this.uhr = new Stoppuhr(eng);
    this.zähler = new Zähler(eng);
    this.prüfer = new Proben(eng);
    // Diese Welt wird nicht mehr gespeichert, siehe main.ts. Darum muss hier auch nichts zurückgestellt werden.
    own.hour = UHR;
    own.events.auto = false;
    Object.assign(own.weather, { kind: 'klar', auto: false, snowfall: 0, wind: 0.15, cloud: 0, mist: 0, cover: 0.45 });
    document.querySelector<HTMLElement>('#pult')!.inert = true;
    eng.gl.domElement.style.pointerEvents = 'none';
    document.body.append(this.el);
    // Ein verdeckter Tab zeichnet nicht, und ein gedrehtes Gerät zeichnet ein anderes Bild. Beides verdirbt den Vergleich.
    document.addEventListener('visibilitychange', this.neu);
    addEventListener('resize', this.neu);
    this.vonVorn();
    void Promise.all([vorlauf(300), this.vor()]).then(() => (this.bereit = true));
  }
  private async vor(): Promise<void> {
    const { eng } = this.m;
    eng.setLevel(STUFE);
    await eng.geholt;
    eng.abweichend({ leicht: false });
    await eng.geholt;
    eng.setLevel(STUFE);
  }
  private vonVorn(): void {
    this.zurück?.();
    this.zurück = undefined;
    this.n = -1;
    this.anlauf++;
    this.spalten = [];
    this.proben = [];
    this.stelle();
    text(this.el, 'Die Messung wird vorbereitet, das dauert bis zu einer Minute. Bitte nichts antippen.');
    // Ohne Berührung ginge sonst mittendrin der Bildschirm aus. Wo es das nicht gibt oder der Akku spart, geht es ohne.
    if (!document.hidden) void navigator.wakeLock?.request('screen').catch(() => {});
  }
  private stelle(): void {
    const { view, rig } = this.m;
    view.order({ kind: 'frei' });
    // Sonst flöge nach einer Weile der Rundgang los.
    view.busy(true);
    rig.jump(STADT, true);
    this.ab = performance.now();
    this.bild = null;
    this.bilder = [];
  }

  /** Zu Beginn jedes Bildes. Erst jetzt steht fest, wie lange das vorige gedauert hat. */
  beginn(now: number): void {
    const { own, eng, stage } = this.m, { calls, triangles } = eng.gl.info.render, { mehr, kb } = this.zähler.nimm();
    // Jedes Mal, denn `SimPort.tick` stellt den Gang der Uhr immer wieder ein.
    own.hour = UHR;
    if (this.bild) this.bilder.push({ ...this.bild, dauer: now - this.last, aufrufe: calls, einzeln: calls + mehr, kb, dreiecke: triangles });
    this.last = now;
    // Nahdetails entstehen sonst nach und nach, und der erste Schritt trüge mehr Arbeit als der letzte.
    if (this.probt) this.ab = now;
    else if (this.n < 0 && stage.tiles.pending) stage.tiles.work(stage.view, 20);
    else if (this.n < 0 ? this.bereit && now - this.ab > RUHE : now - this.ab > RUHE + DAUER) this.weiter();
    const zählt = this.n >= 0 && !this.probt && now - this.ab > RUHE, g = this.uhr.beginn(zählt);
    this.bild = zählt ? { welt: 0, bühne: 0, zeichnen: 0, rest: 0, grafik: g } : null;
    this.t = performance.now();
  }
  /** Was seit der letzten Marke verging, gehört zu `teil`. */
  marke(teil: Teil): void {
    const t = performance.now();
    if (this.bild) this.bild[teil] += t - this.t;
    this.t = t;
  }
  private weiter(): void {
    const { eng } = this.m;
    if (this.n >= 0) this.spalten.push([...ZEILEN.map(([, f]) => f(this.bilder)), String(Math.round((eng.gl.domElement.width * eng.gl.domElement.height) / 1000))]);
    this.zurück?.();
    this.zurück = undefined;
    if (this.n < 0 || this.n === SCHRITTE.length - 1) void this.probe();
    else this.schritt();
  }
  /** Vor dem ersten und nach dem letzten Schritt */
  private async probe(): Promise<void> {
    const { anlauf } = this;
    this.probt = true;
    const p = await this.prüfer.nimm();
    this.probt = false;
    if (anlauf !== this.anlauf) return;
    if (this.proben.push(p) > 1) this.zeige();
    else this.schritt();
  }
  private schritt(): void {
    const s = SCHRITTE[++this.n]!;
    this.stelle();
    this.zurück = s.an?.(this.m);
    text(this.el, `Messung ${this.n + 1} von ${SCHRITTE.length}. Bitte nichts antippen.`);
  }
  private zeige(): void {
    const { eng, fertig, wahl } = this.m, gl = eng.gl.getContext(), c = eng.gl.domElement, x = gl.getExtension('WEBGL_debug_renderer_info');
    const { vorher, proben: [v, n] } = this, stufe = einig(vorher), browser = /(?:SamsungBrowser|Firefox|Edg|Chrome|Version)\/\d+/.exec(navigator.userAgent)?.[0] ?? '';
    document.removeEventListener('visibilitychange', this.neu);
    removeEventListener('resize', this.neu);
    this.el.className = 'fertig';
    this.el.replaceChildren(
      h('h1', {}, 'Fertig! Bitte diese Tafel fotografieren.'),
      h('p', {}, document.createTextNode(`${String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))} · ${browser} · ${import.meta.env.VITE_STAND as string}`)),
      h('p', {}, `Fenster ${innerWidth} × ${innerHeight}, Pixeldichte ${String(Math.round(devicePixelRatio * 100) / 100).replace('.', ',')}, gezeichnet ${c.width} × ${c.height}`),
      h('p', {}, stufe ? wahl.auto ? `Gemessen auf Niedrig, eingestellt war Automatisch und gerade ${NAMEN[stufe]}` : `Gemessen auf Niedrig, eingestellt war ${NAMEN[stufe]}` : `Gemessen auf Niedrig, eingestellt war Auflösung ${NAMEN[vorher.pixel]}, Schatten ${NAMEN[vorher.shadow]}, Kleinteile ${gleicheTeile(vorher.parts, 'niedrig') ? 'Wenige' : 'Alle'}, Effekte ${MENGE[vorher.effects]}`),
      h('p', {}, `Vorher → nachher: Bildschirm ${Math.round(v!.hz)} → ${Math.round(n!.hz)} Hz, Rechenprobe ${komma(v!.rechnen)} → ${komma(n!.rechnen)} ms, Grafikprobe ${komma(v!.grafik)} → ${komma(n!.grafik)} ms`),
      ...(wahl.gespart ? [h('p', {}, 'Nach einem Bildverlust sparsamer als sonst.')] : []),
      h('table', {},
        h('thead', {}, h('tr', {}, h('td', {}), ...SCHRITTE.map((s) => h('th', { scope: 'col' }, s.name)))),
        // Was das Gerät in keiner Spalte verrät, bekommt keine Zeile.
        h('tbody', {}, ...[...ZEILEN.map(([name]) => name), 'Bildpunkte (Tausend)'].flatMap((name, i) => (this.spalten.every((l) => l[i] === '–') ? [] : [h('tr', {}, h('th', { scope: 'row' }, name), ...this.spalten.map((l) => h('td', {}, l[i]!)))])))),
      // Neu geladen steht alles wieder so da, wie es vor der Messung gespeichert wurde.
      h('button', { type: 'button', onclick: () => location.assign(location.pathname) }, 'Zurück zur Welt'),
      document.querySelector('#diagnose')!,
    );
    fertig();
  }
}
