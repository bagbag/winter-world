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
 * Was bremst: das Rechnen, die Shader, das Glühen, die Karten oder die Zahl der Bildpunkte? Mit `?diagnose` misst die Seite das nach dem Herantreten selbst,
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
type Bild = Record<Teil, number> & { dauer: number; aufrufe: number; dreiecke: number; grafik: Grafik | null };
/** `an` verändert das Bild und liefert den Rückweg. */
type Schritt = { readonly name: string; readonly an?: (m: Mittel) => () => void };

/** Über der Stadt, derselbe Blick wie in tools/measure.mjs */
const STADT = { x: 0, z: 6, yaw: 0, pitch: 0.55, dist: 190 };
const UHR = 15, RUHE = 2500, DAUER = 6000, STUFE = gleich('niedrig');
/** Überdeckt Methoden, bis der Rückweg sie wieder freigibt. */
const stumm = <T extends object>(o: T, ...namen: (keyof T & string)[]): (() => void) => {
  for (const n of namen) Object.defineProperty(o, n, { value: () => {}, configurable: true });
  return () => namen.forEach((n) => Reflect.deleteProperty(o, n));
};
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
    name: 'Ohne Glühen',
    an: ({ eng }) => {
      eng.abweichend({ bloom: false });
      return () => eng.setLevel(STUFE);
    },
  },
  {
    name: 'Karten stehen',
    an: ({ stage: { maps, scenery } }) => {
      const a = stumm(maps, 'follow', 'snow', 'shine'), b = stumm(scenery.interiors, 'update');
      return () => (a(), b());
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
    this.spalten = [];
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
    const { own, eng, stage } = this.m, { calls, triangles } = eng.gl.info.render;
    // Jedes Mal, denn `SimPort.tick` stellt den Gang der Uhr immer wieder ein.
    own.hour = UHR;
    if (this.bild) this.bilder.push({ ...this.bild, dauer: now - this.last, aufrufe: calls, dreiecke: triangles });
    this.last = now;
    // Nahdetails entstehen sonst nach und nach, und der erste Schritt trüge mehr Arbeit als der letzte.
    if (this.n < 0 && stage.tiles.pending) stage.tiles.work(stage.view, 20);
    else if (this.n < 0 ? this.bereit && now - this.ab > RUHE : now - this.ab > RUHE + DAUER) this.weiter();
    const zählt = this.n >= 0 && now - this.ab > RUHE, g = this.uhr.beginn(zählt);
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
    const s = SCHRITTE[++this.n];
    if (!s) return this.zeige();
    this.stelle();
    this.zurück = s.an?.(this.m);
    text(this.el, `Messung ${this.n + 1} von ${SCHRITTE.length}. Bitte nichts antippen.`);
  }
  private zeige(): void {
    const { eng, fertig, wahl } = this.m, gl = eng.gl.getContext(), c = eng.gl.domElement, x = gl.getExtension('WEBGL_debug_renderer_info');
    const { vorher } = this, stufe = einig(vorher), browser = /(?:SamsungBrowser|Firefox|Edg|Chrome|Version)\/\d+/.exec(navigator.userAgent)?.[0] ?? '';
    document.removeEventListener('visibilitychange', this.neu);
    removeEventListener('resize', this.neu);
    this.el.className = 'fertig';
    this.el.replaceChildren(
      h('h1', {}, 'Fertig! Bitte diese Tafel fotografieren.'),
      h('p', {}, document.createTextNode(`${String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))} · ${browser} · ${import.meta.env.VITE_STAND as string}`)),
      h('p', {}, `Fenster ${innerWidth} × ${innerHeight}, Pixeldichte ${String(Math.round(devicePixelRatio * 100) / 100).replace('.', ',')}, gezeichnet ${c.width} × ${c.height}`),
      h('p', {}, stufe ? wahl.auto ? `Gemessen auf Niedrig, eingestellt war Automatisch und gerade ${NAMEN[stufe]}` : `Gemessen auf Niedrig, eingestellt war ${NAMEN[stufe]}` : `Gemessen auf Niedrig, eingestellt war Auflösung ${NAMEN[vorher.pixel]}, Schatten ${NAMEN[vorher.shadow]}, Kleinteile ${gleicheTeile(vorher.parts, 'niedrig') ? 'Wenige' : 'Alle'}, Effekte ${MENGE[vorher.effects]}`),
      ...(wahl.gespart ? [h('p', {}, 'Nach einem Bildverlust sparsamer als sonst.')] : []),
      h('table', {},
        h('thead', {}, h('tr', {}, h('td', {}), ...SCHRITTE.map((s) => h('th', { scope: 'col' }, s.name)))),
        h('tbody', {}, ...[...ZEILEN.map(([name]) => name), 'Bildpunkte (Tausend)'].map((name, i) => h('tr', {}, h('th', { scope: 'row' }, name), ...this.spalten.map((l) => h('td', {}, l[i]!)))))),
      // Neu geladen steht alles wieder so da, wie es vor der Messung gespeichert wurde.
      h('button', { type: 'button', onclick: () => location.assign(location.pathname) }, 'Zurück zur Welt'),
      document.querySelector('#diagnose')!,
    );
    fertig();
  }
}
