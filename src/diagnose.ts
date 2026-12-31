import './diagnose.css';
import type { CameraRig } from './view/camera/rig.ts';
import type { Session } from './session.ts';
import type { World } from './sim/world.ts';
import { h, text } from './ui/dom.ts';
import { einig, gemeint, gleicheTeile } from './stufen.ts';
import type { Engine } from './view/engine.ts';
import type { Stage } from './view/stage.ts';
import { chosen } from './wahl.ts';

/**
 * Bremst das Rechnen, die Geometrie oder die Zahl der Bildpunkte? Mit `?diagnose` misst die Seite das nach dem Herantreten selbst und zeigt eine Tafel zum
 * Abfotografieren. Verschickt wird nichts. Kein Schritt darf einen Shader neu übersetzen: Licht, Schattenart und Material bleiben deshalb unangetastet.
 */
type Mittel = {
  readonly own: World; readonly eng: Engine; readonly stage: Stage; readonly view: Session; readonly rig: CameraRig;
  /** Lässt die Welt vorlaufen, bis nach dem Stellen der Uhr jeder am Platz ist */
  readonly vorlauf: (schritte: number) => Promise<void>;
  /** Die Tafel steht, gezeichnet werden muss nichts mehr. */
  readonly fertig: () => void;
};
type Teil = 'welt' | 'bühne' | 'zeichnen' | 'rest';
type Bild = Record<Teil, number> & { dauer: number; aufrufe: number; dreiecke: number };
/** `an` verändert das Bild und liefert den Rückweg. */
type Schritt = { readonly name: string; readonly blick: typeof STADT; readonly an?: (m: Mittel) => () => void };

/** Dieselben Blicke wie in tools/measure.mjs */
const STADT = { x: 0, z: 6, yaw: 0, pitch: 0.55, dist: 190 }, TISCH = { x: 0, z: 0, yaw: 0, pitch: 0.75, dist: 800 };
const UHR = 15, RUHE = 2500, DAUER = 6000;
const SCHRITTE: readonly Schritt[] = [
  { name: 'Stadt, normal', blick: STADT },
  {
    name: 'Schatten stehen', blick: STADT,
    an: ({ eng: { sun: { shadow } } }) => {
      shadow.autoUpdate = false;
      // Einmal noch: Eine nie gezeichnete Karte ließe jeden Zeichenaufruf scheitern.
      shadow.needsUpdate = true;
      return () => (shadow.autoUpdate = true);
    },
  },
  {
    name: 'Halbe Auflösung', blick: STADT,
    an: ({ eng }) => {
      // Die Feinheit richtet sich nach der Bildhöhe. Bliebe sie nicht stehen, sänken mit den Bildpunkten auch die Dreiecke.
      for (const k of ['height', 'rows'] as const) Object.defineProperty(eng, k, { value: eng[k], configurable: true });
      eng.halve();
      return () => {
        for (const k of ['height', 'rows']) Reflect.deleteProperty(eng, k);
        eng.setLevel(eng.level);
      };
    },
  },
  {
    // Der Boden bleibt, sonst fielen mit den Dreiecken auch die Bildpunkte weg. Lichter auszublenden hieße neu übersetzen.
    name: 'Nur der Boden', blick: STADT,
    an: ({ eng, stage }) => {
      const weg = eng.scene.children.filter((o) => o.visible && !('isLight' in o) && o !== stage.ground.group && o !== stage.room.group);
      for (const o of weg) o.visible = false;
      return () => weg.forEach((o) => (o.visible = true));
    },
  },
  { name: 'Tisch, normal', blick: TISCH },
  { name: 'Stadt, noch mal', blick: STADT },
];

const NAMEN = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch', voll: 'Voll' } as const, MENGE = { niedrig: 'Wenige', mittel: 'Mehr', hoch: 'Alle' } as const;
const rang = (l: readonly number[], p: number): number => [...l].sort((a, b) => a - b)[Math.floor(l.length * p)]!;
const komma = (v: number): string => v.toFixed(1).replace('.', ',');
const ZEILEN: readonly (readonly [string, (l: readonly Bild[]) => string])[] = [
  ['Bilder je Sekunde', (l) => komma((l.length * 1000) / l.reduce((s, b) => s + b.dauer, 0))],
  ['Bilddauer, Mitte (ms)', (l) => komma(rang(l.map((b) => b.dauer), 0.5))],
  ['Bilddauer, 95 % (ms)', (l) => komma(rang(l.map((b) => b.dauer), 0.95))],
  ['Rechnen gesamt (ms)', (l) => komma(rang(l.map((b) => b.welt + b.bühne + b.zeichnen + b.rest), 0.5))],
  ['– Welt', (l) => komma(rang(l.map((b) => b.welt), 0.5))],
  ['– Bühne', (l) => komma(rang(l.map((b) => b.bühne), 0.5))],
  ['– Zeichnen', (l) => komma(rang(l.map((b) => b.zeichnen), 0.5))],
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
  private bild: Record<Teil, number> | null = null;
  private bilder: Bild[] = [];
  private spalten: string[][] = [];
  private zurück: (() => void) | undefined;
  private readonly neu = (): void => this.vonVorn();

  constructor(m: Mittel) {
    this.m = m;
    const { own, eng, vorlauf } = m;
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
    void vorlauf(300).then(() => (this.bereit = true));
  }
  private vonVorn(): void {
    this.zurück?.();
    this.zurück = undefined;
    this.n = -1;
    this.spalten = [];
    this.stelle(STADT);
    text(this.el, 'Gleich beginnt die Messung. Bitte nichts antippen.');
    // Ohne Berührung ginge sonst mittendrin der Bildschirm aus. Wo es das nicht gibt oder der Akku spart, geht es ohne.
    if (!document.hidden) void navigator.wakeLock?.request('screen').catch(() => {});
  }
  private stelle(blick: typeof STADT): void {
    const { view, rig } = this.m;
    view.order({ kind: 'frei' });
    // Sonst flöge nach einer Weile der Rundgang los.
    view.busy(true);
    rig.jump(blick, true);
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
    this.bild = this.n >= 0 && now - this.ab > RUHE ? { welt: 0, bühne: 0, zeichnen: 0, rest: 0 } : null;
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
    this.stelle(s.blick);
    this.zurück = s.an?.(this.m);
    text(this.el, `Messung ${this.n + 1} von ${SCHRITTE.length}. Bitte nichts antippen.`);
  }
  private zeige(): void {
    const { eng, fertig } = this.m, gl = eng.gl.getContext(), c = eng.gl.domElement, x = gl.getExtension('WEBGL_debug_renderer_info');
    const { level } = eng, wahl = chosen(), stufe = einig(level), gewählt = gemeint(wahl, 'hoch'), browser = /(?:SamsungBrowser|Firefox|Edg|Chrome|Version)\/\d+/.exec(navigator.userAgent)?.[0] ?? '';
    document.removeEventListener('visibilitychange', this.neu);
    removeEventListener('resize', this.neu);
    this.el.className = 'fertig';
    this.el.replaceChildren(
      h('h1', {}, 'Fertig! Bitte diese Tafel fotografieren.'),
      h('p', {}, document.createTextNode(`${String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))} · ${browser}`)),
      h('p', {}, `Fenster ${innerWidth} × ${innerHeight}, Pixeldichte ${String(Math.round(devicePixelRatio * 100) / 100).replace('.', ',')}, gezeichnet ${c.width} × ${c.height}`),
      h('p', {}, !stufe ? `Eigene Einstellung: Auflösung ${NAMEN[level.pixel]}, Schatten ${NAMEN[level.shadow]}, Kleinteile ${gleicheTeile(level.parts, 'niedrig') ? 'Wenige' : 'Alle'}, Effekte ${MENGE[level.effects]}` : wahl.quality === 'auto' ? `Detailstufe: ${NAMEN[stufe]}, von selbst gewählt` : `Detailstufe: ${NAMEN[stufe]}`),
      ...(wahl.quality !== 'auto' && JSON.stringify(gewählt) !== JSON.stringify(level) ? [h('p', {}, 'Nach einem Bildverlust sparsamer als gewählt.')] : []),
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
