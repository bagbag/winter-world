import { BatchedMesh, BufferAttribute, BufferGeometry, Mesh, OrthographicCamera, ShaderMaterial, WebGLRenderTarget, type Material, type Vector3 } from 'three';
import './diagnose.css';
import type { CameraRig } from './view/camera/rig.ts';
import type { Session } from './session.ts';
import type { World } from './sim/world.ts';
import type { Own } from './contract.ts';
import { t } from './sprache/index.ts';
import { h, text } from './ui/dom.ts';
import { einig, gleich, gleicheTeile } from './stufen.ts';
import { QUALITY, type Engine } from './view/engine.ts';
import { bild, type Fein } from './view/fein.ts';
import type { Stage } from './view/stage.ts';
import { Streckennetz, Streckenzug, type Wagen } from './view/strecken.ts';
import { chosen, speak } from './wahl.ts';

/**
 * Was bremst genau dieses Gerät? Mit `?diagnose` misst die Seite das nach dem Herantreten selbst und zeigt eine Tafel zum Abfotografieren. Verschickt wird nichts.
 * Zuerst „Im Spiel“: eine Fahrt im Takt des Bildschirms auf „Mittel“, mit den längsten Bildern und ihrer Ursache. Sie läuft zweimal: sofort, während noch nachgeladen wird, und noch einmal, wenn alles da ist.
 * Nur die zweite Fahrt sagt, was im Spiel bremst.
 * Dann „Ausdauer“: nur die Normalansicht im Takt, denn manches Telefon hält seine Kraft keine halbe Minute. Lang gemessen folgen darauf, am müden Gerät, die Varianten im Takt, immer neben einer Normalansicht.
 * Zuletzt „Volle Kraft“: Die Seite steht, und dasselbe Bild entsteht so schnell hintereinander, wie das Gerät kann. So zeigt auch eines, das im Spiel jedes Bild rechtzeitig schafft, was etwas kostet.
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
type Blick = { readonly x: number; readonly z: number; readonly yaw: number; readonly pitch: number; readonly dist: number };
/** Dieselben Blicke wie in tools/measure.mjs */
const STADT: Blick = { x: 0, z: 6, yaw: 0, pitch: 0.55, dist: 190 }, MARKT: Blick = { x: -12, z: 4, yaw: 0, pitch: 0.62, dist: 45 }, TISCH: Blick = { x: 0, z: 0, yaw: 0, pitch: 0.75, dist: 800 };
/** Feste Stufen, damit sich Geräte vergleichen lassen, egal was dort eingestellt ist: `FAHRSTUFE` für die Fahrt, `STUFE` für alles danach */
const UHR = 15, STUFE = gleich('niedrig'), FAHRSTUFE = gleich('mittel');
/** Die Fahrt: Sekunde des Aufbruchs und Ziel */
const FAHRT: readonly (readonly [number, Blick])[] = [[2.5, MARKT], [7, TISCH], [11, STADT]], FAHRZEIT = 15;
/** Sekunden der Ausdauer, kurz und lang, und wie oft darin gezählt wird. Ein Stück im Takt dauert `TAKT` Sekunden, davor 0,3 zum Eingewöhnen. */
const KURZ = 10, LANG = 50, ABSCHNITT = 5, TAKT = 1.7;

/** Messungen je Variante, Länge einer Messung und die Pause davor in ms. Kurz und mit Pausen, sonst misst man nur noch, wie heiß das Gerät schon ist. */
const RUNDEN = 3, DAUER = 300, PAUSE = 120;
/** So viele Bilder sind höchstens bestellt und noch nicht fertig, zusammen nicht länger als `STAU` ms. Ganz ohne Vorlauf misst man auf schnellen Geräten nur das Warten, zu viel davon kostet Speicher. */
const VORAUS = 8, STAU = 100;
/** So viel gröber ist „Weniger Dreiecke“. Viel weniger werden es auch beim Hundertfachen nicht. */
const GROB = 40;
/** `an` verändert das Bild und liefert den Rückweg. `bewegt`: Zwischen den Bildern geht die Welt weiter. `teurer`: Hilft nie, fehlt darum im Takt und bei dem, was am meisten hilft. `grenze`: Mehr ist an dieser Stelle nicht zu holen; gemessen wird sie überall, als Hilfe zählt sie nicht. */
type Variante = { readonly name: string; readonly an?: (m: Mittel) => () => void; readonly blick?: Blick; readonly bewegt?: true; readonly teurer?: true; readonly grenze?: true };
const NORMAL: Variante = { name: 'Stadt, normal' };
const abweichend = (o: Parameters<Engine['abweichend']>[0]) => ({ eng }: Mittel): (() => void) => {
  eng.abweichend(o);
  return () => eng.setLevel(STUFE);
};
/**
 * Dieselben Netze, Durchgänge und Ecken, aber jeder Bildpunkt der Szene bekommt ungerechnet dieselbe Farbe: Was dann an Zeit fehlt, kostet der Bildpunkt-Shader.
 * Schatten und Nachbearbeitung bleiben, wie sie sind. Wieder angeschaltet übersetzt three nichts neu, jedes Material behält seine Shader.
 */
function einfarbig({ scene }: Engine): () => void {
  const alt = new Map<Material, Pick<Material, 'onBeforeCompile' | 'customProgramCacheKey'>>();
  scene.traverse((o) => {
    if (!('material' in o)) return;
    for (const m of [o.material as Material | Material[]].flat()) {
      if (alt.has(m)) continue;
      const { onBeforeCompile, customProgramCacheKey } = m, schlüssel = `einfarbig ${m.customProgramCacheKey()}`;
      alt.set(m, { onBeforeCompile, customProgramCacheKey });
      // Die Ecken rechnen weiter mit allem, was das Material an ihnen ändert.
      m.onBeforeCompile = (s, gl) => {
        onBeforeCompile.call(m, s, gl);
        s.fragmentShader = 'void main(){ gl_FragColor=vec4(0.2,0.25,0.3,1.0); }';
      };
      m.customProgramCacheKey = () => schlüssel;
      m.needsUpdate = true;
    }
  });
  return () => {
    for (const [m, q] of alt) Object.assign(m, q).needsUpdate = true;
  };
}
/** Ab diesem Abstand zur Kamera lässt „Ohne ferne Häuser“ eine Kachel weg. Über der Stadt (Blickpunkt 190) bleibt damit die nahe Hälfte, und ein Fünftel bis knapp ein Drittel aller Dreiecke entfällt. */
const FERN = 170;
/** Die festen Kacheln in der Ferne fehlen im Bild, im Schatten bleiben sie. So viel wäre mit einfacheren fernen Häusern höchstens zu holen. Gilt für den Blick, der beim Anschalten steht. */
function ohneFerne({ stage: { tiles }, eng: { camera } }: Mittel): () => void {
  const fern = (): Set<unknown> => new Set(tiles.list.filter((t) => t.whole.distanceToPoint(camera.position) > FERN).flatMap((t) => [t.mesh, t.fern?.mesh]));
  // Netze, die selbst zeichnen
  const einzeln = [...fern()].flatMap((m) => (m instanceof Streckennetz ? [[m, m.intersectsFrustum] as const] : []));
  for (const [m, alt] of einzeln) m.intersectsFrustum = (k) => !!bild.sonne?.istLicht(k) && alt!.call(m, k);
  // Was schon im Zug mitfährt, fragt niemand einzeln. Seine Liste entsteht neu, sobald sich etwas regt.
  const zug = tiles.group.children.find((o) => o instanceof Streckenzug);
  let alle: readonly Wagen[] = [], nah: readonly Wagen[] = [];
  const setze = (l: readonly Wagen[]): void => {
    const weg = fern();
    alle = l;
    nah = l.filter((w) => !weg.has(w.mesh));
  };
  if (zug) {
    setze(zug.imBild);
    Object.defineProperty(zug, 'imBild', { get: () => nah, set: setze, configurable: true });
  }
  return () => {
    for (const [m, alt] of einzeln) m.intersectsFrustum = alt;
    if (zug) Object.defineProperty(zug, 'imBild', { value: alle, writable: true, configurable: true });
  };
}
const LEICHT: readonly Variante[] = [
  { name: 'Weniger Dreiecke', an: (m) => abweichend({ fein: Object.fromEntries(Object.entries(m.eng.fein).map(([k, v]) => [k, v * GROB])) as Fein })(m) },
  {
    // Dasselbe Bild aus mehr einzelnen Zeichnungen: Was kostet ein Stück? In Sammelnetzen hängt die Lage an der Nummer des Stücks, sie bleiben ganz.
    name: 'Feste Netze in Vierteln',
    teurer: true,
    an: ({ eng: { gl } }) => {
      const c = gl.getContext() as WebGL2RenderingContext, viele = c.getExtension('WEBGL_multi_draw') as null | { multiDrawElementsWEBGL: (art: number, zahl: Int32Array, a: number, typ: number, ab: Int32Array, b: number, n: number) => void };
      // Nach einem Grafikverlust gibt es sie nicht mehr.
      if (!viele) return () => {};
      const zeichne = gl.renderBufferDirect, eins = c.drawElements, mehrere = viele.multiDrawElementsWEBGL;
      // Die Kacheln zeichnen an three vorbei (`Streckenzug`), und sie sind fest.
      let fest = true;
      const viertel = (art: number, zahl: ArrayLike<number>, typ: number, ab: ArrayLike<number>, n: number): void => {
        const z: number[] = [], o: number[] = [], bytes = typ === c.UNSIGNED_INT ? 4 : 2;
        for (let i = 0; i < n; i++) {
          // Ein Stück beginnt auf einem Vielfachen von vier Byte, sonst schreibt Metall die Liste um.
          // Geteilt wird nur das erste Stück jedes Aufrufs, sonst hinge die Zeile daran, in wie viele Stücke eine Kachel ohnehin zerfällt.
          const teil = i ? 0 : Math.floor(zahl[i]! / 24) * 6;
          for (let k = 0; k < (teil ? 4 : 1); k++) z.push(k < 3 && teil ? teil : zahl[i]! - k * teil), o.push(ab[i]! + k * teil * bytes);
        }
        mehrere.call(viele, art, Int32Array.from(z), 0, typ, Int32Array.from(o), 0, z.length);
      };
      gl.renderBufferDirect = (...a) => {
        fest = !(a[4] instanceof BatchedMesh);
        zeichne(...a);
        fest = true;
      };
      c.drawElements = (art, zahl, typ, ab) => (fest && art === c.TRIANGLES ? viertel(art, [zahl], typ, [ab], 1) : eins.call(c, art, zahl, typ, ab));
      viele.multiDrawElementsWEBGL = (art, zahl, a, typ, ab, b, n) => (fest ? viertel(art, zahl, typ, ab, n) : mehrere.call(viele, art, zahl, a, typ, ab, b, n));
      return () => {
        gl.renderBufferDirect = zeichne;
        c.drawElements = eins;
        viele.multiDrawElementsWEBGL = mehrere;
      };
    },
  },
  {
    name: 'Halbe Auflösung',
    an: (m) => {
      // Die Feinheit richtet sich nach der Bildhöhe. Bliebe sie nicht stehen, sänken mit den Bildpunkten auch die Dreiecke.
      const { eng } = m, fest = ['height', 'rows'] as const;
      for (const k of fest) Object.defineProperty(eng, k, { value: eng[k], configurable: true });
      const zurück = abweichend({ pixel: eng.gl.getPixelRatio() / 2 })(m);
      return () => {
        for (const k of fest) Reflect.deleteProperty(eng, k);
        zurück();
      };
    },
  },
  { name: 'Einfarbig', grenze: true, an: ({ eng }) => einfarbig(eng) },
  {
    // Das Schattenbild bleibt stehen, nur gezeichnet wird es nicht mehr.
    name: 'Ohne Schattenbild',
    an: ({ eng: { gl: { shadowMap } } }) => {
      const { render } = shadowMap;
      shadowMap.render = () => {};
      return () => void (shadowMap.render = render);
    },
  },
  {
    // Leute, Züge, Autos, Türen und Kleinkram: je ein Aufruf, aber für manche Grafikkarte Hunderte einzelne Zeichnungen
    name: 'Ohne Sammelnetze',
    an: ({ eng: { gl } }) => {
      const zeichne = gl.renderBufferDirect;
      gl.renderBufferDirect = (...a) => void (a[4] instanceof BatchedMesh || zeichne(...a));
      return () => void (gl.renderBufferDirect = zeichne);
    },
  },
  { name: 'Ohne ferne Häuser', grenze: true, an: ohneFerne },
  { name: 'Mit Welt und ganzer Bühne', bewegt: true },
  { name: 'Markt, ganz nah', blick: MARKT },
  { name: 'Der ganze Tisch', blick: TISCH },
];
/** Eine nach der anderen, was am meisten Speicher braucht zuletzt: Ein iPhone schließt dann womöglich die Seite. */
const schwer = (eng: Engine): readonly Variante[] => [
  { name: 'Mit vollen Shadern', an: abweichend({ leicht: false }) },
  { name: 'Mit Kantenglättung', an: abweichend({ samples: QUALITY.mittel.samples }) },
  { name: 'Mit Schatten von Mittel', an: abweichend({ shadow: QUALITY.mittel.shadow }) },
  { name: 'Mit Kleinteilen von Mittel', an: abweichend({ fein: QUALITY.mittel.fein, reihen: QUALITY.mittel.reihen }) },
  // „Mittel“ zeichnet so fein wie „Hoch“, siehe `gleich`.
  ...(eng.ratio(FAHRSTUFE) > eng.ratio(STUFE) ? [{ name: 'Mit Auflösung von Mittel', an: abweichend({ pixel: QUALITY.hoch.pixel }) }] : []),
  { name: 'Stufe Mittel', an: () => (eng.setLevel(FAHRSTUFE), () => eng.setLevel(STUFE)) },
  { name: 'Stufe Hoch', an: () => (eng.setLevel(gleich('hoch')), () => eng.setLevel(STUFE)) },
];

/** Zählt je Bild, was three nicht verrät: die einzelnen Zeichnungen in den Sammelaufrufen, was an Daten zur Grafikkarte geht und was zurückkommt. */
class Zähler {
  /** Zeichnungen über die gezählten Aufrufe hinaus */
  mehr = 0;
  bytes = 0;
  /** So oft las jemand von der Grafikkarte, und so lange stand die Seite dabei, in ms */
  gelesen = 0;
  gewartet = 0;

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
    for (const k of ['readPixels', 'getBufferSubData'] as const) {
      const echt = (c[k] as (...a: unknown[]) => void).bind(c);
      c[k] = (...a: unknown[]): void => {
        const ab = performance.now();
        echt(...a);
        this.gelesen++;
        this.gewartet += performance.now() - ab;
      };
    }
  }
  /** Seit dem letzten Ruf */
  nimm(): { mehr: number; kb: number; gelesen: number; gewartet: number } {
    const q = { mehr: this.mehr, kb: this.bytes / 1024, gelesen: this.gelesen, gewartet: this.gewartet };
    this.mehr = this.bytes = this.gelesen = this.gewartet = 0;
    return q;
  }
}

type Teil = 'welt' | 'bühne' | 'zeichnen' | 'rest';
/** Ein Bild im Spiel: Sekunden seit Beginn der Aufnahme, Zeiten in ms und was darin neu war. `nachladen` ist der Teil von `bühne`, in dem `Tiles.work` nachreicht. */
type Bild = Record<Teil, number> & { nachladen: number; ab: number; dauer: number; nah: number; shader: number; texturen: number; kb: number; gelesen: number; gewartet: number; /** So viele Bilder hatte die Grafikkarte zu Beginn noch nicht fertig. */ hinter: number };
type Messwert = { readonly ms: number; readonly rechnen: number };
/** `normal`: ms der Normalansicht davor und danach */
type Paar = Messwert & { readonly normal: number };
type Probe = { readonly hz: number; readonly rechnen: number; readonly ecken: number };
/** Ein langes Bild: wann, wie lang, Rechnen darin, Ursachen */
type Lang = readonly [ab: string, dauer: string, rechnen: string, dabei: readonly string[]];
/** Alles für die Tafel, auf Deutsch. Bis sie steht, liegt es im Speicher des Tabs: Schließt das Gerät die Seite, ist nichts verloren. */
type Stand = {
  gerät: string; kopf: string[]; vorher: Probe; nachher?: Probe;
  /** Die Fahrt beim Nachladen */ spiel: string[]; lang: Lang[]; /** Im Spiel: Bilder je Sekunde, Mitte und Rechnen in ms */ fahrt?: readonly [jeSekunde: number, mitte: number, rechnen: number];
  /** Dieselbe Fahrt, wenn alles geladen ist */ geladen?: Pick<Stand, 'spiel' | 'lang' | 'fahrt'>;
  /** Bilder je Sekunde, alle fünf Sekunden neu gezählt */ ausdauer: number[];
  zahlen: string; normal: Messwert[]; werte: Record<string, Paar[]>; /** Dasselbe im Takt des Bildschirms, nur lang gemessen */ takt: Record<string, Paar[]>;
  /** Woran gerade gearbeitet wird */
  bei: string;
};
const MERK = 'tischrand.messung';
function merke(s: Stand | null): void {
  try {
    if (s) sessionStorage.setItem(MERK, JSON.stringify(s));
    else sessionStorage.removeItem(MERK);
  } catch {
    // Ohne Speicher gibt es nach einem Abbruch eben keine Tafel.
  }
}

const NAMEN = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch', voll: 'Voll' } as const, MENGE = { niedrig: 'Wenige', mittel: 'Mehr', hoch: 'Alle' } as const;
const rang = (l: readonly number[], p = 0.5): number => [...l].sort((a, b) => a - b)[Math.floor(l.length * p)]!;
const komma = (v: number): string => v.toFixed(1).replace('.', ',');
const rechnen = (b: Bild): number => b.welt + b.bühne + b.zeichnen + b.rest;
const jeSekunde = (l: readonly Bild[]): number => (l.length * 1000) / l.reduce((s, b) => s + b.dauer, 0);
/** Bilder je Sekunde, alle fünf Sekunden neu gezählt: Lässt das Gerät nach? */
const verlauf = (l: readonly Bild[], sekunden: number): number[] => Array.from({ length: sekunden / ABSCHNITT }, (_, k) => l.filter((b) => Math.floor(b.ab / ABSCHNITT) === k)).map((q) => (q.length ? Math.round(jeSekunde(q)) : 0));

/** Was in einem langen Bild geschah. Eine Grafikkarte stockt oft erst ein, zwei Bilder nach dem Anlass, deshalb zählen die zwei davor mit. */
function ursachen(l: readonly Bild[], i: number): string[] {
  const b = l[i]!, nahe = l.slice(Math.max(0, i - 2), i + 1), summe = (k: keyof Bild): number => nahe.reduce((s, q) => s + q[k], 0), kb = Math.max(...nahe.map((q) => q.kb));
  const wer = ([[b.welt, 'Welt rechnet'], [b.bühne - b.nachladen, 'Bühne rechnet'], [b.nachladen, 'Nachladen rechnet'], [b.zeichnen, 'Zeichnen rechnet'], [b.rest, 'Übriges rechnet']] as const).reduce((x, y) => (y[0] > x[0] ? y : x))[1];
  const out = [
    rechnen(b) > b.dauer / 2 && wer,
    summe('nah') > 0 && `Nahdetails (${summe('nah')})`,
    summe('shader') > 0 && `neue Shader (${summe('shader')})`,
    summe('texturen') > 0 && `neue Texturen (${summe('texturen')})`,
    kb > 2 * rang(l.map((q) => q.kb)) + 50 && `${Math.round(kb)} KB hochgeladen`,
    summe('gelesen') > 0 && `zurückgelesen (${komma(summe('gewartet'))} ms)`,
    b.hinter > rang(l.map((q) => q.hinter)) + 1 && `Grafik ${b.hinter} Bilder zurück`,
  ].filter((q) => q !== false);
  return out.length ? out : ['Gerät wartet'];
}
/** Wie oft es ruckelte, und ob in gleichen Abständen */
function ruckler(l: readonly Bild[], m: number): string {
  const i = l.flatMap((b, k) => (b.dauer > 2 * m ? [k] : [])), s = i.slice(1).map((k, j) => l[k]!.ab - l[i[j]!]!.ab);
  if (i.length < 2) return i.length ? 'Ein Ruckler' : 'Keine Ruckler';
  return i.length > 3 && rang(s, 0.75) - rang(s, 0.25) < rang(s) / 4 ? `${i.length} Ruckler, regelmäßig alle ${komma(rang(s))} s (${rang(i.slice(1).map((k, j) => k - i[j]!))} Bilder)` : `${i.length} Ruckler, ohne festen Abstand`;
}
function auswerten(l: readonly Bild[]): Pick<Stand, 'spiel' | 'lang' | 'fahrt'> {
  const d = l.map((b) => b.dauer), m = rang(d), hinter = l.map((b) => b.hinter), mitte = (k: (b: Bild) => number): string => komma(rang(l.map(k)));
  return {
    fahrt: [jeSekunde(l), m, rang(l.map(rechnen))],
    spiel: [
      `${komma(jeSekunde(l))} Bilder je Sekunde (alle 5 s: ${verlauf(l, FAHRZEIT).join(', ')})`,
      `Bilddauer: Mitte ${komma(m)} ms, 95 % bis ${komma(rang(d, 0.95))} ms. ${ruckler(l, m)}`,
      `Rechnen ${mitte(rechnen)} ms (Welt ${mitte((b) => b.welt)}, Bühne ${mitte((b) => b.bühne - b.nachladen)}, Nachladen ${mitte((b) => b.nachladen)}, Zeichnen ${mitte((b) => b.zeichnen)})`,
      `Grafik hinkt nach: meist ${rang(hinter)}, höchstens ${Math.max(...hinter)} Bilder`,
    ],
    lang: l.map((_, i) => i).filter((i) => d[i]! > 1.5 * m).sort((a, b) => d[b]! - d[a]!).slice(0, 3).map((i) => [komma(l[i]!.ab), String(Math.round(d[i]!)), String(Math.round(rechnen(l[i]!))), ursachen(l, i)]),
  };
}
/** Unterschied zur Normalansicht daneben. Was unter drei Hundertsteln liegt oder mal so, mal so ausging, ist keiner: 0, und `null`, wenn es dabei weit auseinanderlag. */
function gegen(l: readonly Paar[]): number | null {
  // Bei zwei Runden zählt die vorsichtigere: Ein Sprung des Geräts trifft nur eine von beiden.
  const q = l.map((w) => w.ms / w.normal - 1), lo = Math.min(...q), hi = Math.max(...q), m = q.length === 2 ? (Math.abs(lo) < Math.abs(hi) ? lo : hi) : rang(q);
  return lo < 0 && hi > 0 ? (hi - lo > 0.15 ? null : 0) : Math.abs(m) < 0.03 ? 0 : m;
}
const prozent = (v: number | null): string => (v === null ? 'unklar' : v ? `${v < 0 ? '−' : '+'}${Math.round(Math.abs(v) * 100)} %` : '±0 %');

/** Das Ergebnis in wenigen Sätzen: was bremst, ob Nachladen stört, ob es durchhält, was am meisten half. Am müden Gerät gilt der Takt, sonst die volle Kraft. */
function klartext({ fahrt, geladen, vorher, nachher, ausdauer, werte, takt }: Stand): string[] {
  const out: string[] = [];
  // Was bremst, sagt nur die Fahrt ohne Nachladen.
  if (geladen?.fahrt) {
    const [je, mitte, r] = geladen.fahrt;
    out.push(je > vorher.hz * 0.93 && vorher.hz < 50 ? `Das Gerät zeigt höchstens ${Math.round(vorher.hz)} Bilder je Sekunde, vielleicht spart es Strom.` : je > vorher.hz * 0.93 ? 'Im Spiel bremst nichts: Das Gerät schafft fast jedes Bild.' : r > mitte * 0.7 ? 'Im Spiel bremst vor allem das Rechnen.' : r > mitte * 0.4 ? 'Im Spiel bremsen Rechnen und Grafik.' : 'Im Spiel bremst nicht das Rechnen, sondern die Grafik oder der Takt des Bildschirms.');
    if (fahrt && fahrt[0] < je * 0.85) out.push(`Beim Nachladen ruckelt es mehr: ${Math.round(fahrt[0])} statt ${Math.round(je)} Bilder je Sekunde.`);
  }
  if (ausdauer.length) {
    // Wer schon vor dem Ausdauertest langsamer wurde, läuft darin gleichmäßig. Das verrät nur dieselbe Probe vorher und nachher.
    // Die Uhr im iPhone kennt nur ganze Millisekunden: Ein Schritt von 1 auf 2 ist noch keine Verlangsamung.
    const mehr = (v: number, n: number, f: number): boolean => n > v * f && n - v > 1.5;
    const lahm = nachher && (mehr(vorher.rechnen, nachher.rechnen, 1.2) || mehr(vorher.ecken, nachher.ecken, 1.5)), von = ausdauer[0]!, bis = ausdauer.at(-1)!, tief = Math.min(...ausdauer);
    out.push(bis < von * 0.9 ? `Es hält nicht durch: erst ${von}, am Ende ${bis} Bilder je Sekunde.` : tief < von * 0.9 ? `Es schwankt: erst ${von}, zwischendurch nur ${tief} Bilder je Sekunde.` : lahm ? 'Es wurde langsamer: Dieselbe Probe braucht nachher deutlich länger.' : `Im Ausdauertest blieb es gleich schnell: ${bis} Bilder je Sekunde.`);
  }
  const hilft = (l: Record<string, Paar[]>) => LEICHT.filter((v) => v.an && !v.teurer && !v.grenze && l[v.name]).map((v) => [v.name, gegen(l[v.name]!) ?? 0] as const).sort((a, b) => a[1] - b[1])[0];
  const a = hilft(takt), b = hilft(werte);
  if (a && a[1] < 0) out.push(`Am meisten half „${a[0]}“: ${prozent(a[1])} Zeit je Bild.`);
  else if (b) out.push(b[1] < 0 ? `Mit voller Kraft half am meisten „${b[0]}“: ${prozent(b[1])} Zeit je Bild.` : 'Nichts davon half deutlich.');
  return out;
}

/** `abbruch`: Mehr als das hier kam nicht zustande, meist weil das Gerät die Seite schloss. */
function tafel(s: Stand, abbruch: boolean): HTMLElement {
  const { gerät, kopf, vorher: v, nachher: n, spiel, lang, geladen, ausdauer, zahlen, normal, werte, takt, bei } = s, imTakt = Object.keys(takt).length > 0;
  const zeile = (name: string, ...z: (string | Node)[]): HTMLElement => h('tr', {}, h('th', { scope: 'row' }, name), ...z.map((q) => h('td', {}, q)));
  const tabelle = (spalten: readonly string[], zeilen: readonly HTMLElement[]): HTMLElement => h('table', {}, h('thead', {}, h('tr', {}, ...spalten.map((q) => h('th', { scope: 'col' }, q)))), h('tbody', {}, ...zeilen));
  const mitte = (l: readonly Messwert[], k: keyof Messwert): string => komma(rang(l.map((w) => w[k]))), ms = normal.map((w) => w.ms), halb = Math.max(0, (ms.length >> 1) - 1);
  const kopiere = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText([...el.querySelectorAll('h1, h2, p:not(.knöpfe), tr, pre')].map((z) => (z.matches('tr') ? [...z.children].map((q) => q.textContent).join(' | ') : z.textContent)).join('\n'));
      text(knopf, 'Kopiert!');
    } catch {
      // Ohne sichere Verbindung gibt es keine Zwischenablage. Dann steht alles markiert da.
      getSelection()?.selectAllChildren(el);
      text(knopf, 'Markiert, bitte selbst kopieren');
    }
  };
  const knopf = h('button', { type: 'button', onclick: () => void kopiere() }, 'Ergebnis kopieren');
  const fahrtTeil = (name: string, { spiel, lang }: Pick<Stand, 'spiel' | 'lang'>): (HTMLElement | null)[] => [
    h('h2', {}, name),
    ...spiel.map((z) => h('p', {}, z)),
    lang.length ? tabelle(['Längste Bilder', 'ms', 'Rechnen', 'Dabei'], lang.map(([ab, d, r, dabei]) => zeile(`nach ${ab} s`, d, r, document.createTextNode(dabei.map(t).join(', '))))) : null,
  ];
  const el = h('div', { id: 'messung', class: 'fertig', role: 'status' },
    h('h1', {}, 'Fertig! Bitte diese Tafel fotografieren.'),
    ...klartext(s).map((z) => h('p', { class: 'klar' }, z)),
    h('p', {}, document.createTextNode(gerät)),
    ...kopf.map((z) => h('p', {}, z)),
    n ? h('p', {}, `Vorher → nachher: Bildschirm ${Math.round(v.hz)} → ${Math.round(n.hz)} Hz, Rechenprobe ${komma(v.rechnen)} → ${komma(n.rechnen)} ms, Eckenprobe ${komma(v.ecken)} → ${komma(n.ecken)} ms`) : h('p', {}, `Bildschirm ${Math.round(v.hz)} Hz, Rechenprobe ${komma(v.rechnen)} ms, Eckenprobe ${komma(v.ecken)} ms`),
    abbruch && h('p', {}, `Abgebrochen bei „${bei}“`),
    h('div', { class: 'teile' },
      h('section', {},
        ...fahrtTeil('Im Spiel auf Mittel, beim Nachladen', { spiel, lang }),
        ...(geladen ? fahrtTeil('Im Spiel auf Mittel, alles geladen', geladen) : []),
        ausdauer.length ? h('p', {}, `Ausdauer, Stadt auf Niedrig, alle 5 s: ${ausdauer.join(', ')} Bilder je Sekunde`) : null),
      normal.length ? h('section', {},
        h('h2', {}, 'Volle Kraft, Stufe Niedrig'),
        tabelle(['Ansicht', 'ms je Bild', 'Unterschied', ...(imTakt ? ['im Takt'] : []), 'Rechnen'], [zeile(NORMAL.name, mitte(normal, 'ms'), '', ...(imTakt ? [''] : []), mitte(normal, 'rechnen')), ...Object.entries(werte).map(([name, l]) => zeile(name, mitte(l, 'ms'), prozent(gegen(l)), ...(imTakt ? [takt[name] ? prozent(gegen(takt[name])) : ''] : []), mitte(l, 'rechnen')))]),
        h('p', {}, `Normal am Anfang ${komma(rang(ms.slice(0, 3)))}, mittendrin ${komma(rang(ms.slice(halb, halb + 3)))}, am Ende ${komma(rang(ms.slice(-3)))} ms (${komma(Math.min(...ms))} bis ${komma(Math.max(...ms))})`),
        h('p', {}, zahlen)) : null),
    // Neu geladen steht alles wieder so da, wie es vor der Messung gespeichert wurde.
    h('p', { class: 'knöpfe' }, knopf, h('button', { type: 'button', onclick: () => location.assign(location.pathname) }, 'Zurück zur Welt')),
    document.querySelector('#diagnose')!);
  return el;
}

/** Jemand drehte das Gerät oder legte es weg, und alles beginnt von vorn. */
const NEU = Symbol();

export class Messung {
  private readonly m: Mittel;
  private readonly el = h('div', { id: 'messung', class: 'läuft', role: 'status' });
  private readonly zähler: Zähler;
  /** Was vor der Messung eingestellt war */
  private readonly vorher: Own;
  /** Der gewöhnliche Bildtakt, auch während die Seite angehalten ist */
  private readonly takt = window.requestAnimationFrame.bind(window);
  private stand!: Stand;
  /** Sekunden der Ausdauer */
  private dauer = KURZ;
  /** Je Bild im Spiel einer: offen, solange die Grafikkarte daran arbeitet */
  private zäune: WebGLSync[] = [];
  /** Viele Ecken auf wenig Fläche */
  private readonly ecken: { readonly netz: Mesh; readonly ziel: WebGLRenderTarget; readonly kamera: OrthographicCamera };
  /** Die Bilder im Spiel, solange sie jemand sammelt */
  private bilder: Bild[] | null = null;
  private bild: Bild | null = null;
  private start = 0;
  /** Beginn des letzten Bildes und die letzte Marke */
  private last = 0;
  private t = 0;
  private vorrat = { nah: 0, shader: 0, texturen: 0 };
  /** Zählt die Anfänge; `dran` ist der, der gerade läuft. */
  private anlauf = 0;
  private dran = 0;
  private läuft: Promise<void> = Promise.resolve();
  private getan = 0;
  private gesamt = 1;
  private readonly neu = (): void => this.vonVorn();
  private readonly weg = (): void => void (this.m.eng.gl.getContext().isContextLost() || merke(null));

  constructor(m: Mittel) {
    this.m = m;
    const { own, eng } = m;
    this.vorher = eng.level;
    this.zähler = new Zähler(eng);
    const { tiles } = m.stage, { work } = tiles;
    tiles.work = (...a) => {
      const ab = performance.now(), offen = work.apply(tiles, a);
      if (this.bild) this.bild.nachladen += performance.now() - ab;
      return offen;
    };
    // Diese Welt wird nicht mehr gespeichert, siehe main.ts. Darum muss hier auch nichts zurückgestellt werden.
    own.hour = UHR;
    own.events.auto = false;
    Object.assign(own.weather, { kind: 'klar', auto: false, snowfall: 0, wind: 0.15, cloud: 0, mist: 0, cover: 0.45 });
    document.querySelector<HTMLElement>('#pult')!.inert = true;
    eng.gl.domElement.style.pointerEvents = 'none';
    const form = new BufferGeometry().setAttribute('position', new BufferAttribute(Float32Array.from({ length: 2.7e6 }, (_, i) => ((i * 0.618034) % 1) * 0.1 + (i % 9 < 3 ? 0.01 : 0)), 3));
    this.ecken = { netz: new Mesh(form, new ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main(){ vec3 p=position; for(int i=0;i<4;i++) p=p*0.9+p.yzx*0.1; gl_Position=vec4(p,1.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.0); }' })), ziel: new WebGLRenderTarget(64, 64, { depthBuffer: false }), kamera: new OrthographicCamera() };
    this.ecken.netz.frustumCulled = false;
    // Sonst hielte main.ts diesen Shader für einen vergessenen.
    eng.bekannt++;
    const wahl = (name: string, dauer: number): HTMLElement => h('button', { type: 'button', onclick: () => this.los(dauer) }, name);
    this.el.append(h('p', {}, 'Was bremst dieses Gerät? Die lange Messung sagt mehr.'), h('p', { class: 'knöpfe' }, wahl('Kurz, gut eine Minute', KURZ), wahl('Lang, rund drei Minuten', LANG)));
    document.body.append(this.el);
  }
  private los(dauer: number): void {
    this.dauer = dauer;
    // Ein verdeckter Tab zeichnet nicht, und ein gedrehtes Gerät zeichnet ein anderes Bild. Beides verdirbt den Vergleich.
    document.addEventListener('visibilitychange', this.neu);
    addEventListener('resize', this.neu);
    // Wer selbst geht, braucht keine Tafel mehr.
    addEventListener('pagehide', this.weg);
    this.vonVorn();
  }
  private vonVorn(): void {
    const n = ++this.anlauf;
    text(this.el, 'Die Messung wird vorbereitet. Bitte nichts antippen.');
    // Ohne Berührung ginge sonst mittendrin der Bildschirm aus. Wo es das nicht gibt oder der Akku spart, geht es ohne.
    if (!document.hidden) void navigator.wakeLock?.request('screen').catch(() => {});
    this.läuft = this.läuft.then(() => this.laufe(n)).catch((e: unknown) => {
      if (e === NEU) return;
      console.error(e);
      if (this.stand) this.zeige(true);
      else text(this.el, 'Das hat nicht geklappt. Bitte die Seite neu laden.');
    });
  }
  /** Ein Bild der Seite lang warten, oder nur so lange, dass der Browser zum Zug kommt */
  private async atem(kurz = false): Promise<number> {
    if (this.dran !== this.anlauf) throw NEU;
    const now = await new Promise<number>((r) => (kurz ? setTimeout(r, 0, 0) : this.takt(r)));
    if (this.dran !== this.anlauf) throw NEU;
    return now;
  }
  private async bis(zeit: number): Promise<void> {
    while (performance.now() < zeit) await this.atem();
  }
  /** Hält die Seite an, damit nichts anderes mitzählt. Wer derweil ein Bild bestellt, bekommt es danach. */
  private async angehalten(tu: () => Promise<void>): Promise<void> {
    const bestelle = window.requestAnimationFrame, später: FrameRequestCallback[] = [];
    window.requestAnimationFrame = (f) => später.push(f);
    try {
      // Ein Bild der Seite ist schon bestellt.
      for (let i = 0; i < 3; i++) await this.atem();
      await tu();
    } finally {
      window.requestAnimationFrame = bestelle;
      for (const f of später) this.takt(f);
    }
  }
  private async laufe(n: number): Promise<void> {
    this.dran = n;
    await this.atem();
    const { eng, stage, view, rig, vorlauf } = this.m;
    merke(null);
    eng.setLevel(FAHRSTUFE);
    view.order({ kind: 'frei' });
    rig.jump(STADT, true);
    await vorlauf(300);
    await eng.geholt;
    await this.angehalten(async () => void (this.stand = { ...this.kopf(), vorher: await this.probe(), spiel: [], lang: [], ausdauer: [], zahlen: '', normal: [], werte: {}, takt: {}, bei: 'Fahrt' }));
    merke(this.stand);
    text(this.el, 'Fahrt über den Tisch. Bitte nichts antippen.');
    const ruhig = document.documentElement.dataset.motion === 'ruhig';
    const fahre = async (): Promise<Pick<Stand, 'spiel' | 'lang' | 'fahrt'>> => auswerten(await this.sammle(FAHRZEIT, FAHRT.map(([s, ziel]) => [s, () => rig.travel(ziel, '', ruhig)])));
    // Nach einem Neubeginn gibt es nichts mehr nachzuladen.
    const schonDa = !stage.tiles.pending && !stage.tiles.lückenhaft;
    Object.assign(this.stand, await fahre());
    if (schonDa) {
      this.stand.spiel.push('Beim Start war schon alles geladen.');
      // Dann vergleicht auch niemand die beiden Fahrten.
      delete this.stand.fahrt;
    }
    this.stand.bei = 'Vorbereitung';
    merke(this.stand);
    text(this.el, 'Die Messung wird vorbereitet. Bitte nichts antippen.');
    await this.angehalten(async () => {
      for (; stage.tiles.pending; await this.atem(true)) for (const ab = performance.now(); performance.now() - ab < 30 && stage.tiles.work(stage.view, 30); );
      // Ohne die Pakete für Verdecktes mäße jede Runde etwas anderes. Kommen sie nicht, misst er trotzdem.
      for (const bis = performance.now() + 20_000; stage.tiles.lückenhaft && performance.now() < bis; await this.atem(true)) stage.tiles.work(stage.view, 30);
      this.stand.kopf.push(`Listen für Verdecktes: ${stage.tiles.passend} von ${stage.tiles.kachelzahl} passen`);
      // Auch Zimmer und Leute an den anderen Orten entstehen nach und nach. Gezeichnet liegt alles auf der Grafikkarte.
      for (const b of [MARKT, TISCH, STADT]) {
        for (let i = 0; i < 20; i++, await this.atem(true)) this.sieh(b, 1 / 30);
        this.zeichne(b);
      }
    });
    rig.jump(STADT, true);
    this.stand.bei = 'Fahrt, alles geladen';
    merke(this.stand);
    text(this.el, 'Dieselbe Fahrt noch einmal, jetzt ist alles geladen. Bitte nichts antippen.');
    this.stand.geladen = await fahre();
    this.stand.bei = 'Vorbereitung';
    merke(this.stand);
    text(this.el, 'Die Messung wird vorbereitet. Bitte nichts antippen.');
    const l = schwer(eng);
    await this.angehalten(async () => {
      eng.setLevel(STUFE);
      eng.aperture = 0;
      eng.luft = 0;
      this.zeichne(STADT);
      // Die Listen richten sich nach der Stufe.
      for (const b of [MARKT, TISCH, STADT]) for (let i = 0; i < 20; i++, await this.atem(true)) this.sieh(b, 1 / 30);
      for (const v of l) v.an?.(this.m)();
      this.zeichne(STADT);
      await eng.geholt;
      // Erst jetzt, denn gebraucht werden diese Shader nur hier. `warmAlso` wartet nicht auf sie, sonst stünde die Seite.
      const zurück = einfarbig(eng);
      try {
        eng.warmAlso(eng.scene);
        while (eng.ready < 1) await this.atem(true);
        this.zeichne(STADT);
      } finally {
        zurück();
      }
      this.zeichne(STADT);
      eng.bekannt = eng.gl.info.programs!.length;
    });
    text(this.el, `Hält das Gerät durch? Das dauert ${this.dauer} s. Bitte nichts antippen.`);
    this.stand.bei = 'Ausdauer';
    merke(this.stand);
    this.stand.ausdauer = verlauf(await this.sammle(this.dauer), this.dauer);
    if (this.dauer === LANG) await this.imTakt();
    this.getan = 0;
    this.gesamt = RUNDEN * (LEICHT.length + Math.ceil(LEICHT.length / 2) + 1) + l.length * (RUNDEN + Math.ceil(RUNDEN / 2) + 1);
    await this.angehalten(async () => {
      for (let r = 0; r < RUNDEN; r++) await this.reihe([...LEICHT.slice(r * 2), ...LEICHT.slice(0, r * 2)]);
      for (const v of l) await this.reihe(Array.from({ length: RUNDEN }, () => v));
      this.stand.nachher = await this.probe();
    });
    this.zeige(false);
  }

  private kopf(): Pick<Stand, 'gerät' | 'kopf'> {
    const { eng, wahl } = this.m, { vorher } = this, gl = eng.gl.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), stufe = einig(vorher), ua = navigator.userAgent;
    const teile = gleicheTeile(vorher.parts, 'niedrig') ? 'Wenige' : 'Alle';
    // Gerundet wie `setSize` von three
    const maß = (o: Own): string => `${Math.floor(innerWidth * eng.ratio(o))} × ${Math.floor(innerHeight * eng.ratio(o))}`;
    return {
      // Auf dem Home-Bildschirm und in anderen Apps nennt ein iPhone keine Version, dann steht da, was es sonst sagt.
      gerät: `${String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/^ANGLE \([^,]+, (?:ANGLE Metal Renderer: )?([^,]+),.*$/, '$1')} · ${/(?:SamsungBrowser|Firefox|FxiOS|CriOS|Edg|Chrome|Version)\/[\d.]+/.exec(ua)?.[0] ?? ua.split(') ').at(-1)} · ${import.meta.env.VITE_STAND as string}`,
      kopf: [
        `Fenster ${innerWidth} × ${innerHeight}, Pixeldichte ${String(Math.round(devicePixelRatio * 100) / 100).replace('.', ',')}. Gezeichnet: Niedrig ${maß(STUFE)}, Mittel ${maß(FAHRSTUFE)}, Hoch ${maß(gleich('hoch'))}`,
        stufe ? (wahl.auto ? `Eingestellt: Automatisch, gerade ${NAMEN[stufe]}` : `Eingestellt: ${NAMEN[stufe]}`)
          : wahl.auto ? `Eingestellt: Automatisch, gerade ${maß(vorher)}, Schatten ${NAMEN[vorher.shadow]}, Kleinteile ${teile}, Effekte ${MENGE[vorher.effects]}`
            : `Eingestellt: Auflösung ${NAMEN[vorher.pixel]}, Schatten ${NAMEN[vorher.shadow]}, Kleinteile ${teile}, Effekte ${MENGE[vorher.effects]}`,
        ...(wahl.gespart ? ['Sparsamer geladen als sonst.'] : []),
      ],
    };
  }
  /** Bilder je Sekunde, die der Bildschirm abholt, und wie lange Prozessor und Grafikkarte für immer dieselbe Arbeit brauchen, in ms. Nur daran sieht man, ob das Gerät selbst gedrosselt ist. */
  private async probe(): Promise<Probe> {
    const feld = new Float32Array(4096), takte: number[] = [], { eng: { gl } } = this.m, { netz, ziel, kamera } = this.ecken;
    // Erst warmlaufen: Aus der Ruhe takten Prozessor und Grafikkarte niedrig.
    const stoppe = (arbeit: () => void): number => {
      const zeiten: number[] = [];
      for (const ab = performance.now(); performance.now() - ab < 300 || zeiten.length < 9; ) {
        const t = performance.now();
        arbeit();
        zeiten.push(performance.now() - t);
      }
      return rang(zeiten.slice(-9));
    };
    for (let t = await this.atem(), ende = t + 700; t < ende; ) {
      const n = await this.atem();
      takte.push(n - t);
      t = n;
    }
    const rechnen = stoppe(() => {
      for (let i = 0, x = 1; i < 4e6; i++) {
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        feld[x & 4095] = Math.sqrt(feld[(x >>> 12) & 4095]! + i);
      }
    });
    await this.atem();
    const ecken = stoppe(() => {
      gl.setRenderTarget(ziel);
      for (let i = 0; i < 4; i++) gl.render(netz, kamera);
      gl.readRenderTargetPixels(ziel, 0, 0, 1, 1, new Uint8Array(4));
      gl.setRenderTarget(null);
    });
    return { hz: 1000 / rang(takte), rechnen, ecken };
  }

  /* -------------------------------------------------------------- Im Spiel */
  /** Sammelt so viele Sekunden lang jedes Bild und tut dabei, was zu seiner Sekunde ansteht. */
  private async sammle(sekunden: number, plan: readonly (readonly [number, () => void])[] = [], vorlauf = 1000): Promise<readonly Bild[]> {
    // Der erste Augenblick nach dem Umstellen zählt nicht.
    await this.bis(performance.now() + vorlauf);
    const l: Bild[] = [], start = performance.now();
    this.start = start;
    this.bild = null;
    this.bilder = l;
    try {
      for (const [s, tu] of plan) {
        await this.bis(start + s * 1000);
        tu();
      }
      await this.bis(start + sekunden * 1000);
    } finally {
      this.bilder = null;
    }
    return l;
  }
  /** Was weglässt, jetzt am müden Gerät und im Takt des Bildschirms: immer zwei Sekunden neben zwei Sekunden Normalansicht */
  private async imTakt(): Promise<void> {
    const l = LEICHT.filter((v) => v.an && !v.teurer), miss = async (): Promise<number> => 1000 / jeSekunde(await this.sammle(TAKT, [], 300));
    text(this.el, 'Was hilft dem Gerät jetzt? Bitte nichts antippen.');
    let davor = await miss();
    for (let r = 0; r < 2; r++) for (const { name, an } of l) {
      this.stand.bei = name;
      merke(this.stand);
      const zurück = an!(this.m);
      let ms: number;
      try {
        ms = await miss();
      } finally {
        zurück();
      }
      const danach = await miss();
      (this.stand.takt[name] ??= []).push({ ms, rechnen: 0, normal: (davor + danach) / 2 });
      davor = danach;
    }
  }
  /** Zu Beginn jedes Bildes. Erst jetzt steht fest, wie lange das vorige gedauert hat. */
  beginn(now: number): void {
    const { own, eng: { gl }, stage: { tiles } } = this.m, { kb, gelesen, gewartet } = this.zähler.nimm(), alt = this.vorrat, c = gl.getContext() as WebGL2RenderingContext;
    // Jedes Mal, denn `SimPort.tick` stellt den Gang der Uhr immer wieder ein.
    own.hour = UHR;
    this.vorrat = { nah: tiles.pending, shader: gl.info.programs!.length, texturen: gl.info.memory.textures };
    if (this.bild) this.bilder?.push({ ...this.bild, dauer: now - this.last, nah: Math.max(0, alt.nah - this.vorrat.nah), shader: Math.max(0, this.vorrat.shader - alt.shader), texturen: Math.max(0, this.vorrat.texturen - alt.texturen), kb, gelesen, gewartet });
    this.last = now;
    while (this.zäune[0] && c.getSyncParameter(this.zäune[0], c.SYNC_STATUS) === c.SIGNALED) c.deleteSync(this.zäune.shift()!);
    this.bild = this.bilder && { ab: (now - this.start) / 1000, dauer: 0, welt: 0, bühne: 0, zeichnen: 0, rest: 0, nachladen: 0, nah: 0, shader: 0, texturen: 0, kb: 0, gelesen: 0, gewartet: 0, hinter: this.zäune.length };
    this.t = performance.now();
  }
  /** Was seit der letzten Marke verging, gehört zu `teil`. */
  marke(teil: Teil): void {
    const t = performance.now();
    if (this.bild) {
      const c = this.m.eng.gl.getContext() as WebGL2RenderingContext, zaun = teil === 'zeichnen' && c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (zaun) this.zäune.push(zaun);
      this.bild[teil] += t - this.t;
    }
    this.t = t;
  }

  /* ------------------------------------------------------------ Volle Kraft */
  /** Stellt Kamera und Bühne für einen Blick, ohne dass die Welt weitergeht. Ohne `dt` gilt es als Schnitt: Alles ist sofort so, wie es bleibt. */
  private sieh(b: Blick, dt = 0): Vector3 {
    const { own, stage, view, rig } = this.m;
    rig.jump(b, true);
    const { look } = view.update(0);
    stage.update(own, dt, look, !dt);
    return look;
  }
  /** Nach einem Wechsel der Schattenkarte muss sofort ein Bild entstehen: Eine leere Karte lehnt die Grafikkarte ab, und was sich im Hintergrund vorbereitet, liefe ins Leere. */
  private zeichne(b: Blick): void {
    this.sieh(b);
    this.m.eng.begin();
    this.m.eng.render();
  }
  /** Nach höchstens zwei Varianten kommt wieder die Normalansicht, und nur mit der davor und danach wird verglichen. */
  private async reihe(l: readonly Variante[]): Promise<void> {
    const { normal, werte } = this.stand;
    let davor = await this.miss(NORMAL);
    normal.push(davor);
    for (let i = 0; i < l.length; i += 2) {
      const paar = l.slice(i, i + 2), neu: Messwert[] = [];
      for (const v of paar) neu.push(await this.miss(v));
      const danach = await this.miss(NORMAL);
      normal.push(danach);
      paar.forEach((v, k) => (werte[v.name] ??= []).push({ ...neu[k]!, normal: (davor.ms + danach.ms) / 2 }));
      davor = danach;
    }
  }
  private async miss({ name, an, blick = STADT, bewegt }: Variante): Promise<Messwert> {
    const { own, eng, stage } = this.m, c = eng.gl.getContext(), eins = new Uint8Array(4), zeit: number[] = [];
    this.stand.bei = name;
    merke(this.stand);
    text(this.el, `Messung läuft, ${Math.round((this.getan++ / this.gesamt) * 100)} %. Bitte nichts antippen.`);
    await this.bis(performance.now() + PAUSE);
    const zurück = an?.(this.m);
    try {
      const look = this.sieh(blick);
      const male = (): void => {
        if (bewegt) {
          own.step(1 / 60);
          stage.update(own, 1 / 60, look);
        }
        eng.begin();
        eng.render();
      };
      // Wer ein Ergebnis liest, wartet, bis es da ist.
      const fertig = (): void => c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, eins);
      // Das erste Bild nach dem Umstellen legt noch an, was es braucht.
      male();
      fertig();
      await this.atem();
      this.zähler.nimm();
      const t = performance.now();
      male();
      fertig();
      const { calls, triangles } = eng.gl.info.render, voraus = Math.max(1, Math.min(VORAUS, Math.floor(STAU / (performance.now() - t))));
      this.stand.zahlen ||= `Normal: ${calls} Aufrufe, ${calls + this.zähler.nimm().mehr} einzelne Zeichnungen, ${Math.round(triangles / 1000)} Tausend Dreiecke`;
      let n = 0;
      const ab = performance.now();
      do {
        for (let i = 0; i < voraus; i++, n++) {
          const t = performance.now();
          male();
          // Nur das erste: Ist noch etwas bestellt, kann das Zeichnen auf die Grafikkarte warten.
          if (!i) zeit.push(performance.now() - t);
        }
        fertig();
      } while (performance.now() - ab < DAUER);
      return { ms: (performance.now() - ab) / n, rechnen: rang(zeit) };
    } finally {
      zurück?.();
    }
  }

  private zeige(abbruch: boolean): void {
    document.removeEventListener('visibilitychange', this.neu);
    removeEventListener('resize', this.neu);
    removeEventListener('pagehide', this.weg);
    merke(null);
    this.el.replaceWith(tafel(this.stand, abbruch));
    this.m.fertig();
  }
}

// Ein Ergebnis von vor dem Neuladen: Das Gerät schloss die Seite mitten in der Messung. Dann steht die Tafel sofort da, und die Welt bleibt ungebaut, denn der Speicher reichte eben schon nicht.
const rest = ((): Stand | null => {
  try {
    return JSON.parse(sessionStorage.getItem(MERK) ?? 'null') as Stand | null;
  } catch {
    return null;
  }
})();
if (rest) {
  merke(null);
  await speak(chosen().sprache);
  document.body.append(tafel(rest, true));
  await new Promise(() => {});
}
