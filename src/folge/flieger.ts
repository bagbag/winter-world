import type { XZ } from '../core/path.ts';
import { lerp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import { punkt } from '../regions/buecherkuppen/ort.ts';
import { ABWURF } from '../regions/buecherkuppen/bibliothek/rampe.ts';
import { abwurf } from '../regions/buecherkuppen/bibliothek/index.ts';
import { STAND } from '../regions/buecherkuppen/bibliothek/masse.ts';
import { bibliothek, starte } from '../regions/buecherkuppen/bibliothek/zustand.ts';
import { TEMPO } from '../regions/buecherkuppen/bibliothek/flieger.ts';
import { GALLERY_Y, TOWER } from '../regions/harzmeer/leuchtturm/masse.ts';
import { leuchtturm } from '../sim/stories/leuchtturm.ts';
import type { Auftritt } from '../sim/regie.ts';
import type { Blick } from '../regions/shots.ts';
import type { World } from '../sim/world.ts';
import { zebraFrei, zugHält } from './aufstellung.ts';
import { FLIEGER, buehne, fest, filmlicht, fliegt, halt, lage, neben, requisiten, unterwegs, type Flugplan } from './flug.ts';
import type { Einstellung, Figur, Folge, Kapitel } from './typen.ts';

const { fliegerrampe: R } = STAND, r = (x: number, z: number): XZ => punkt(R, x, z);
const FALZ = 'Fliegerkind Falz', KOMMA = 'Schulkind Komma', POLLER = 'Hafenmeister Poller', QUAST = 'Leuchtturmwärter Quast';
const klar = (w: World, stunde: number): void => {
  w.hour = stunde;
  w.events.auto = w.people.auto = false;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
};
const wer = (w: World, name: string) => w.people.list.find((p) => p.name === name)!;
const figur = (name: string) => (w: World): Figur => {
  const p = wer(w, name);
  return { x: p.x, y: p.y, z: p.z, hoch: 1.3 * p.size, heading: p.heading };
};
const führe = (w: World, name: string, plan: readonly Auftritt[], ab?: string): void => w.regie.führe(name, wer(w, name), plan, ab);
/** Dreht jemanden weich dorthin, ohne dass er geht */
const schau = (w: World, name: string, [x, z]: XZ): void => {
  const p = wer(w, name);
  p.goal = Math.atan2(x - p.x, z - p.z);
};
/** Die Rampe gehört der Folge: Falz startet nur, wenn das Drehbuch es sagt, und der nächste Flieger ist der Brief. */
const rampe = (w: World): void => void Object.assign(bibliothek(w), { film: true, nummer: 3, start: -Infinity });
const licht = (w: World, x: number, z: number, y: number, r: number): void => void Object.assign(buehne(w), { x, z, y, r });
/** Die Lampe auf dem Sims leuchtet Komma ins Gesicht. */
const fensterlicht = (w: World): void => {
  licht(w, FENSTER.x, FENSTER.z, FENSTER.y, 2.5);
  filmlicht(w).ist = { x: FENSTER.x, z: FENSTER.z - 1.4, r: 3.2, farbe: 0xffc890, power: 1.5 };
};
/** Lampen auf der Rampe leuchten auf ihren Boden. */
const rampenlicht = (w: World): void => {
  licht(w, R.x, R.z, R.y + 0.3, 11);
  filmlicht(w).ist = null;
};

/* ------------------------------------------------------ 1 Das Bild */
/** Kommas Fenster: oben hinten im Haus Zeilenend, zur Rampe hin. Mitte und Fensterbrett */
export const FENSTER = { x: -242.1, y: 2.94, z: -141 } as const;
const HOCKER = r(-2.7, -0.7), HEBEL = r(-3.9, 3.68);
/** Sekunden nach Beginn von 1.3, bis Falz loslässt */
const LOSLASSEN = 2.9;
/** Sekunden nach dem Loslassen, in denen er an Kommas Fenster vorbeisegelt */
export const VORBEI = 8.6;
const start = abwurf(), n = Math.hypot(...start.kurs), v0 = start.kurs.map((q) => (q / n) * TEMPO) as unknown as [number, number, number];
const daneben: Flugplan = {
  etappen: [{ name: 'rampe', ort: halt(...start.von), bleibt: ABWURF.nach }, {
    name: 'fort', ort: halt(-262, 16, -120),
    strecke: {
      ab: v0, an: [2, 3, 9], dauer: 14, gross: () => 1,
      ueber: [
        { t: 1.6, an: fest(-226, 34, -168) }, { t: 4, an: fest(-219, 23, -152) }, { t: 6.2, an: fest(-228, 9, -144.6) },
        { t: 7.6, an: fest(-240.4, FENSTER.y + 0.85, -142.3), v: [-1.7, -0.5, 0] }, { t: VORBEI, an: fest(FENSTER.x + 0.15, FENSTER.y + 0.55, -142.2), v: [-1.6, 0, 0] },
        { t: 9.8, an: fest(-244.3, FENSTER.y + 0.85, -142.5), v: [-2.6, 0.7, -0.3] }, { t: 12, an: fest(-256, 11, -143), v: [-6, 3.5, 3] },
      ],
    },
  }],
};
/** Sekunden seit dem Loslassen, vorher −1 */
const flug = (w: World): number => unterwegs(w, 'fort');
/** Von oben, das Blatt füllt das Bild. Der Kopf von Falz bleibt draußen. Höher geht es nicht, dort hängt das Dach der Falterei: Hochkant öffnet sich der Blick weiter. */
const zeichnung: Blick = {
  free: true, ap: 0.2, fov: [32, 80],
  frame: (u, _, p, l) => {
    const [x, z] = r(-2.7, -1.42), [a, b] = r(-2.7, -1.53);
    p.set(x, R.y + 2.93 - u * 0.12, z);
    l.set(a, R.y + 1.31, b);
  },
};
const amFenster: Blick = {
  free: true, ap: 0.4,
  frame: (u, _, p, l) => {
    p.set(FENSTER.x + 0.3, FENSTER.y + 0.46, FENSTER.z - 2.75 + u * 0.2);
    l.set(FENSTER.x, FENSTER.y + 0.27, FENSTER.z);
  },
};
/** Fest und etwas weiter: Der Flieger zieht zwischen uns und Komma vorbei. */
const amFensterFest: Blick = {
  free: true, ap: 0.3,
  frame: (_, __, p, l) => {
    p.set(FENSTER.x + 0.2, FENSTER.y + 0.55, FENSTER.z - 3.5);
    l.set(FENSTER.x, FENSTER.y + 0.36, FENSTER.z);
  },
};
/** Von vorn über die Rampe: links Falz am Hebel, rechts der Flieger. Beim Start saust er auf uns zu und vorbei. */
const vorDerRampe = ([x, y, z]: readonly [number, number, number], [a, b, c]: readonly [number, number, number]): Blick['frame'] => (_, __, p, l) => {
  const [px, pz] = r(x, z), [lx, lz] = r(a, c);
  p.set(px, R.y + y, pz);
  l.set(lx, R.y + b, lz);
};
const amHebel: Blick = { free: true, ap: 0.5, frame: vorDerRampe([-1.3, 1.62, 3.5], [-4.1, 0.98, 3.12]), hochkant: vorDerRampe([-0.1, 2.05, 3.5], [-4.1, 1, 3.22]) };
/** Seit wann 1.3 läuft */
const uhr = perWorld('folge/flieger/uhr', () => ({ ziel: Infinity }));
const bild: Kapitel = {
  id: '1', titel: 'Das Bild', bild: 'zeichnung', einstieg: null, vorlauf: 20,
  lage: (w) => klar(w, 15.8),
  aufstellung: (w) => {
    rampe(w);
    führe(w, FALZ, [
      { name: 'malt', ort: HOCKER, schaut: r(-2.7, -1.8), dort: { pose: 'sitz', lift: 0.13, mood: 'ruhig', note: 'malt ein Bild' } },
      { name: 'zielt', ort: HEBEL, schaut: r(4, 3.4), dort: { pose: 'zielt', mood: 'froh', note: 'zielt mit geschlossenen Augen' } },
      { name: 'los', ort: HEBEL, schaut: r(4, 2.6), dort: { mood: 'froh', note: 'lässt los' } },
    ]);
    führe(w, KOMMA, [{ name: 'fenster', ort: [FENSTER.x, FENSTER.z - 0.24], schaut: [FENSTER.x, FENSTER.z - 9], dort: { pose: 'lehnt', lift: FENSTER.y - 0.66, mood: 'froh', note: 'schaut aus dem Fenster' } }]);
    Object.assign(requisiten(w), { blatt: w.time, sims: true });
    rampenlicht(w);
  },
  ablauf: (w) => {
    if (w.time >= uhr(w).ziel + LOSLASSEN) {
      uhr(w).ziel = Infinity;
      starte(w);
      fliegt(w, daneben);
      w.regie.stelle(FALZ, 'los');
    }
    // Komma sieht ihn kommen und schaut ihm nach.
    const f = lage(w);
    if (f && flug(w) > 5) schau(w, KOMMA, [Math.max(FENSTER.x - 2.2, Math.min(FENSTER.x + 2.2, f.x)), FENSTER.z - 2.2]);
  },
  einstellungen: [
    { id: '1.1', dauer: 8, blick: zeichnung, text: 'Falz malt ein Bild. Zwei halten sich an der Hand.' },
    { id: '1.2', dauer: 8, davor: 'blende', beginn: (w) => (fensterlicht(w), (requisiten(w).blatt = null), w.regie.stelle(FALZ, 'zielt')), blick: amFenster, figur: figur(KOMMA), text: 'Das ist für Komma, im Haus da drüben.' },
    { id: '1.3', dauer: 8, davor: 'blende', beginn: (w) => (rampenlicht(w), void (uhr(w).ziel = w.time)), blick: amHebel, figur: figur(FALZ), text: 'Falten, zielen … und los!' },
    {
      id: '1.4', dauer: 7, davor: 'blende', wenn: (w) => flug(w) >= VORBEI - 2.6, frist: 8, ersatz: { text: null },
      beginn: (w) => fensterlicht(w), blick: amFensterFest, text: 'Huch! Daneben. Wo will der Flieger denn hin?',
    },
  ],
};

/* ------------------------------------------------------ 2 Hier? Nein! */
/** Krone seiner Melone, aufrecht gedacht. Das Wippen beim Rennen kennt nur die Ansicht. */
const eiligsHut = (w: World) => {
  const e = w.people.eilig;
  return { x: e.x, y: e.y + 1.31 * e.size, z: e.z, ry: e.heading };
};
/** Sekunden ab dem Wald bis zum Hut, auf dem Hut und vom Hut bis über Poller */
export const HIN = 20.4, SITZT = 3.4, KAI = 9.3;
/** Pollers Platz an der Kante. Die Kaikante liegt bei y −5,4. */
const EINWEISER: XZ = [3.9, 84.6];
const überDieStadt: Flugplan = {
  hut: { halt: 'hut', tempo: (w) => (w.people.eilig.rush ? 2.9 : 0) },
  etappen: [
    { name: 'wald', ort: halt(-200, 26, -98), bleibt: 0 },
    {
      name: 'hut', ort: eiligsHut, bleibt: SITZT,
      strecke: {
        ab: [3, -2.6, 15.5], an: [0, 0, 0], dauer: HIN, gross: (t) => lerp(2.4, 1, smooth(HIN - 3.4, HIN - 1.2, t)),
        ueber: [
          { t: 2.4, an: fest(-192, 21, -60) }, { t: 5.8, an: fest(-176, 19, -10) }, { t: 9, an: fest(-134, 19, 18) }, { t: 13, an: fest(-70, 21, 26) }, { t: 16, an: fest(-22, 17, 20) }, { t: 18.2, an: fest(9, 9, 25) },
          // Von hinten über die Schulter: Er läuft hier nach Westen.
          { t: HIN - 0.9, an: neben(eiligsHut, 2.6, 1.5, 0.8), v: [-2.2, -1.5, -0.6] },
        ],
      },
    },
    {
      name: 'meer', ort: halt(34, 3, 150),
      strecke: {
        ab: [0, 0, 0], an: [6, 1, 11], dauer: 16, gross: (t) => 1 + 0.35 * smooth(0.4, 2.6, t) + 0.75 * smooth(KAI + 1, KAI + 3, t),
        ueber: [
          { t: 1.6, an: fest(-13, 10, 48) }, { t: 3.4, an: fest(-19, 6, 72) }, { t: 5, an: fest(-12, -1.6, 87) },
          // Vom Meer her auf Poller zu, langsam wie ein Schiff, dann über ihn hinweg
          { t: 6.4, an: fest(-1.6, -3.9, 85.7), v: [2.2, -0.2, -0.05] }, { t: 8.2, an: fest(1.9, -4, 85.5), v: [1.7, 0.1, 0] },
          { t: KAI, an: fest(EINWEISER[0], -3.55, 85.5), v: [2.3, 0.6, 0.1] }, { t: KAI + 1.8, an: fest(11, -1.4, 91) },
        ],
      },
    },
  ],
};
const weiter = (w: World): number => unterwegs(w, 'meer');
/** Mitfliegen: schräg hinter ihm. `d`: Abstand, `voraus`: wie weit der Blick vor ihm liegt */
const mitflug = (d: number, voraus: number): Blick['frame'] => (u, w, p, l) => {
  const f = lage(w);
  if (!f) return;
  const a = f.ry + lerp(2.5, 2.85, u), c = d * 0.93, s = Math.sin(f.ry), k = Math.cos(f.ry);
  p.set(f.x + Math.sin(a) * c, f.y + d * 0.3, f.z + Math.cos(a) * c);
  l.set(f.x + s * voraus, f.y - d * 0.02, f.z + k * voraus);
};
const überDemWald: Blick = { free: true, ap: 0.15, frame: mitflug(6.2, 2.2), hochkant: mitflug(9.5, 0.6) };
/** Vor ihm her, Hut und Gesicht groß: erst den Gehsteig entlang, dann mit ihm um die Ecke. Zwischen beiden steht nie die Laterne (z 33,4). */
const aufDemHut: Blick = {
  free: true, ap: 0.5,
  frame: (_, w, p, l) => {
    const e = w.people.eilig, ecke = smooth(32.5, 35, e.z);
    p.set(e.x - lerp(3, 1.8, ecke), 1.42, Math.min(37.3, e.z + lerp(0.5, 2.5, ecke)));
    l.set(e.x, 1.24, e.z);
  },
};
/** Vom Wasser her, seitlich: rechts Poller, von links kommt, wen er einweist. */
const vomWasser = (weit: number, x: number): Blick['frame'] => (_, __, p, l) => {
  p.set(x - 0.3, -4.2, EINWEISER[1] + weit);
  l.set(x, -4.35, EINWEISER[1]);
};
const amKai: Blick = { free: true, ap: 0.3, frame: vomWasser(4.3, 2.9), hochkant: vomWasser(6.4, 3.35) };
const ruf = perWorld('folge/flieger/ruf', () => ({ zug: false }));
const nein: Kapitel = {
  id: '2', titel: 'Hier? Nein!', bild: 'hut', einstieg: 'Der Flieger von Falz hat sich verflogen.', vorlauf: 20,
  lage: (w) => klar(w, 15.8),
  aufstellung: (w) => {
    rampe(w);
    führe(w, POLLER, [{ name: 'kai', ort: EINWEISER, schaut: [-9, 90], dort: { pose: 'einwink', note: 'weist ein. Ein sehr kleines Schiff' } }]);
    zebraFrei(w, [[-6.6, 36]]);
    fliegt(w, überDieStadt);
  },
  ablauf: (w) => {
    // Der Zug hält, wenn Herr Eilig vor der Landung noch zehn Sekunden braucht.
    if (unterwegs(w, 'hut') >= HIN - 10.6 && !ruf(w).zug) {
      ruf(w).zug = true;
      zugHält(w, 6.5);
    }
    if (ruf(w).zug && !w.people.eilig.visible) w.people.aufbruch('schuh');
    if (weiter(w) > KAI - 0.1) schau(w, POLLER, [22, 104]);
  },
  einstellungen: [
    { id: '2.1', dauer: 8, blick: überDemWald, text: 'Der Wind trägt ihn fort, weit über die Bäume.' },
    { id: '2.2', dauer: 5.8, davor: 'blende', wenn: (w) => unterwegs(w, 'hut') >= HIN - 2.2 || w.regie.ist(FLIEGER, 'hut'), frist: 14, blick: aufDemHut, figur: figur('Herr Eilig'), text: 'Hier? Auf dem Hut? Nein!' },
    { id: '2.3', dauer: 7.5, davor: 'blende', wenn: (w) => weiter(w) >= 5.2, frist: 9, blick: amKai, figur: figur(POLLER), text: 'Hier? Im Hafen? Nein!' },
  ],
};

/* ------------------------------------------ 4 Blink, blink, blink (Probe) */
const GRÖSSE = 0.68, HAND = 0.285;
/** Mit dem Rücken zum Geländer: Vor ihnen steht nichts, und hinter ihnen ist nur noch die Nacht. */
const MITTE: XZ = [5.9, -1], VORN: XZ = [-1, 0], amGeländer = (s: number): XZ => r(MITTE[0] - VORN[1] * HAND * GRÖSSE * s, MITTE[1] + VORN[0] * HAND * GRÖSSE * s);
const mitte = r(...MITTE);
const vorBeiden = (weit: number): Blick['frame'] => (u, _, p, l) => {
  const d = weit + u * 0.12, [x, z] = r(MITTE[0] + VORN[0] * d, MITTE[1] + VORN[1] * d);
  p.set(x, R.y + 1.6 + u * 0.05, z);
  l.set(mitte[0], R.y + 0.76, mitte[1]);
};
const zuZweit: Blick = { free: true, ap: 0.4, fov: [26, 34], frame: vorBeiden(2.4), hochkant: vorBeiden(3.9) };
const turm: Blick = {
  free: true, ap: 0, fov: [5, 7],
  frame: (_, __, p, l) => {
    const [x, z] = r(6, 0);
    p.set(x, R.y + 1.6, z);
    l.set(TOWER[0], TOWER[1] + 14.4, TOWER[2]);
  },
};
/** Dieselbe Richtung, aber so nah, dass man Quast erkennt */
const quast: Blick = {
  free: true, ap: 0, fov: [5, 7],
  frame: (_, __, p, l) => {
    const [x, z] = r(6, 0), k = 1 - 46 / Math.hypot(TOWER[0] - x, TOWER[2] - z);
    p.set(lerp(x, TOWER[0], k), TOWER[1] + 16.4, lerp(z, TOWER[2], k));
    l.set(TOWER[0], TOWER[1] + 15.1, TOWER[2]);
  },
};
const blinkt: Kapitel = {
  id: '4', titel: 'Blink, blink, blink', bild: 'lampe', einstieg: 'Quast hat den Flieger gefunden.', vorlauf: 20,
  lage: (w) => {
    klar(w, 18.3);
    w.stories.load({ [leuchtturm.id]: { state: 'leuchtet', since: 0, facts: {}, beats: [] } });
  },
  aufstellung: (w) => {
    rampe(w);
    // Falz links im Bild, die Hände innen
    for (const [name, s, pose] of [[FALZ, 1, 'handlinks'], [KOMMA, -1, 'handrechts']] as const) {
      const ort = amGeländer(s);
      führe(w, name, [{ name: 'paar', ort, schaut: [ort[0] + (r(...VORN)[0] - r(0, 0)[0]) * 9, ort[1] + (r(...VORN)[1] - r(0, 0)[1]) * 9], dort: { pose, hold: 'laterne', mood: 'froh' } }]);
    }
    führe(w, QUAST, [{ name: 'winkt', ort: [TOWER[0] - 1.75, TOWER[2] - 2.05], schaut: mitte, dort: { pose: 'wink', hold: 'laterne' } }]);
  },
  einstellungen: [
    { id: '4.2', dauer: 6, blick: turm, text: null },
    { id: '4.2a', dauer: 6, beginn: (w) => licht(w, TOWER[0], TOWER[2], TOWER[1] + GALLERY_Y, 5), blick: quast, figur: figur(QUAST), text: null },
    { id: '4.5', dauer: 13, beginn: rampenlicht, blick: zuZweit, figur: () => ({ x: mitte[0], y: R.y + 0.3, z: mitte[1], hoch: 0.9 }), text: 'Zwei halten sich an der Hand. Blink, blink. Bis morgen, Quast!' },
  ] satisfies readonly Einstellung[],
};
export const papierflieger: Folge = { id: 'flieger', titel: 'Der Papierflieger', bild: 'zeichnung', kapitel: [bild, nein, blinkt] };
