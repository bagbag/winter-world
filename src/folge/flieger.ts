import { Vector3 } from 'three';
import type { XZ } from '../core/path.ts';
import { clamp, lerp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import { punkt } from '../regions/buecherkuppen/ort.ts';
import { ABWURF } from '../regions/buecherkuppen/bibliothek/rampe.ts';
import { abwurf } from '../regions/buecherkuppen/bibliothek/index.ts';
import { STAND } from '../regions/buecherkuppen/bibliothek/masse.ts';
import { bibliothek, starte } from '../regions/buecherkuppen/bibliothek/zustand.ts';
import { TEMPO } from '../regions/buecherkuppen/bibliothek/flieger.ts';
import { spiegel } from '../regions/harzmeer/leuchtturm/dienst.ts';
import { GALLERY_Y, TOWER } from '../regions/harzmeer/leuchtturm/masse.ts';
import { leuchtturm } from '../sim/stories/leuchtturm.ts';
import type { Auftritt } from '../sim/regie.ts';
import type { Blick } from '../regions/shots.ts';
import type { World } from '../sim/world.ts';
import { GEBLENDET, blinken } from '../view/folk/acts.ts';
import { zebraFrei, zugHält } from './aufstellung.ts';
import { FLIEGER, aufgefaltet, buehne, fest, filmlicht, fliegt, halt, lage, neben, requisiten, unterwegs, type Flugplan } from './flug.ts';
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
/** Auf der Rampe ist sonst niemand: Besuch bleibt unsichtbar. */
const unterSich = (w: World): void => {
  for (const p of w.people.list) if (p.name !== FALZ && p.name !== KOMMA && p.y > R.y - 1 && Math.hypot(p.x - R.x, p.z - R.z) < 14) p.visible = false;
};
/** Quasts Geschichte ist so weit: Abends brennt oben die Kerze. */
const leuchtet = (w: World): void => w.stories.load({ [leuchtturm.id]: { state: 'leuchtet', since: 0, facts: {}, beats: [] } });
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

/** Warmes Licht von vorn, für Falz' Gesicht am Hebel */
const aufFalz = (w: World): void => {
  const [x, z] = r(-3.4, 4.4);
  filmlicht(w).ist = { x, z, r: 2, farbe: 0xffc890, power: 1.1 };
};

/* ------------------------------------------------------ 1 Das Bild */
/** Kommas Fenster: oben hinten im Haus Zeilenend, zur Rampe hin. Mitte und Fensterbrett */
export const FENSTER = { x: -242.1, y: 2.94, z: -141 } as const;
const HOCKER = r(-2.7, -0.7), HEBEL = r(-3.9, 3.68);
/** Sekunden nach Beginn von 1.3, bis Falz loslässt */
const LOSLASSEN = 3.6;
/** Sekunden nach dem Loslassen, in denen er an Kommas Fenster vorbeisegelt */
export const VORBEI = 8.6;
const start = abwurf(), n = Math.hypot(...start.kurs), v0 = start.kurs.map((q) => (q / n) * TEMPO) as unknown as [number, number, number];
const daneben: Flugplan = {
  etappen: [{ name: 'rampe', ort: halt(...start.von), bleibt: ABWURF.nach }, {
    name: 'fort', ort: halt(-262, 16, -120),
    strecke: {
      ab: v0, an: [2, 3, 9], dauer: 14, gross: (t) => 1 + 1.3 * smooth(0, 1.5, t) * (1 - smooth(5, 7, t)),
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
  free: true, ap: 0.3, fov: [26, 40],
  frame: (_, __, p, l) => {
    p.set(FENSTER.x + 0.2, FENSTER.y + 0.55, FENSTER.z - 3.5);
    l.set(FENSTER.x, FENSTER.y + 0.36, FENSTER.z);
  },
};
const vorDerRampe = ([x, y, z]: readonly [number, number, number], [a, b, c]: readonly [number, number, number]): Blick['frame'] => (_, __, p, l) => {
  const [px, pz] = r(x, z), [lx, lz] = r(a, c);
  p.set(px, R.y + y, pz);
  l.set(lx, R.y + b, lz);
};
/** Von vorn: links Falz' Gesicht, dann der Hebel, rechts frei der Flieger. Beim Start saust er an uns vorbei. */
const amHebel: Blick = { free: true, ap: 0.4, fov: [30, 56], frame: vorDerRampe([-1.3, 1.72, 3.85], [-4.05, 1.08, 3.22]), hochkant: vorDerRampe([-1, 1.75, 3.9], [-4, 1, 3.22]) };
/** Über Falz' Schulter zu Kommas Fenster. `a`: wo Falz steht, `weit`: Abstand dahinter, `quer`: nach rechts */
const zuKomma = (a: XZ, weit: number, quer: number, hoch: number, tief: number): Blick['frame'] => (_, __, p, l) => {
  const [x, z] = r(...a), dx = FENSTER.x - x, dz = FENSTER.z - z, n = Math.hypot(dx, dz), ex = dx / n, ez = dz / n;
  p.set(x - ex * weit - ez * quer, R.y + hoch, z - ez * weit + ex * quer);
  l.set(p.x + ex * 10, p.y - tief * 10, p.z + ez * 10);
};
const VORNE: XZ = [3.2, 4.45];
const drüben: Blick = { free: true, ap: 0.15, fov: [20, 25], frame: zuKomma(VORNE, 4.2, 0.45, 4.25, 0.68), hochkant: zuKomma(VORNE, 4.4, 0.3, 4.35, 0.65) };
/** Vor Falz und dem Hebel, über der Bahn: Der Flieger saust hinauf, und sobald er fliegt, fliegt der Blick ihm nach. */
const davon: Blick = {
  free: true, ap: 0.1, fov: [34, 50],
  frame: (_, w, p, l) => {
    const [x, z] = r(-3.4, 2.5), [a, b] = r(3.6, 2.5), f = lage(w), k = smooth(-0.1, 1.3, flug(w));
    p.set(x, R.y + 2.1, z);
    l.set(a, R.y + 1.2, b);
    if (!f || !k) return;
    const [ex, ez] = [(a - x) / 7, (b - z) / 7];
    p.lerp(ZIEL.set(f.x - ex * 4, f.y + 0.9, f.z - ez * 4), k);
    l.lerp(ZIEL.set(f.x, f.y, f.z), smooth(0, 0.7, flug(w)));
  },
};
const ZIEL = new Vector3();
const verdutzt: Blick = { free: true, ap: 0.5, fov: [30, 40], frame: vorDerRampe([-2.75, 1.25, 5.3], [-3.9, 0.98, 3.68]) };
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
      { name: 'zeigt', ort: r(...VORNE), schaut: [FENSTER.x, FENSTER.z], dort: { pose: 'zeigt', mood: 'froh', note: 'zeigt zu Komma hinüber' } },
      { name: 'verdutzt', ort: HEBEL, schaut: r(-2.6, 5.6), dort: { pose: 'verdutzt', mood: 'staunt', note: 'hat sich das anders vorgestellt' } },
    ]);
    const amSims = { ort: [FENSTER.x, FENSTER.z - 0.24], schaut: [FENSTER.x, FENSTER.z - 9] } as const, dort = { pose: 'lehnt', lift: FENSTER.y - 0.66, note: 'schaut aus dem Fenster' } as const;
    führe(w, KOMMA, [{ name: 'fenster', ...amSims, dort: { ...dort, mood: 'froh' } }, { name: 'staunt', ...amSims, dort: { ...dort, mood: 'staunt' } }]);
    Object.assign(requisiten(w), { blatt: w.time, sims: true });
    rampenlicht(w);
  },
  ablauf: (w) => {
    unterSich(w);
    if (w.time >= uhr(w).ziel + LOSLASSEN) {
      uhr(w).ziel = Infinity;
      starte(w);
      fliegt(w, daneben);
      w.regie.stelle(FALZ, 'los');
    }
    // Komma sieht ihn kommen und schaut ihm nach.
    const f = lage(w);
    if (w.regie.ist(KOMMA, 'fenster') && flug(w) > VORBEI - 0.9) w.regie.stelle(KOMMA, 'staunt');
    if (f && flug(w) > 5) schau(w, KOMMA, [Math.max(FENSTER.x - 2.2, Math.min(FENSTER.x + 2.2, f.x)), FENSTER.z - 2.2]);
  },
  einstellungen: [
    // Etwas später als der Rest: Solange die Sonne kräftig scheint, liegt der Schatten der Hand quer über den gemalten Kindern.
    { id: '1.1', dauer: 8, beginn: (w) => void (w.hour = 17.15), blick: zeichnung, text: 'Falz malt ein Bild. Zwei halten sich an der Hand.' },
    { id: '1.2', dauer: 4.6, davor: 'blende', beginn: (w) => ((w.hour = 16.8), fensterlicht(w), (requisiten(w).blatt = null), w.regie.stelle(FALZ, 'zeigt')), blick: drüben, figur: figur(FALZ), text: 'Das ist für Komma, im Haus da drüben.' },
    { id: '1.2a', dauer: 3.6, blick: amFenster, figur: figur(KOMMA), text: 'Das ist für Komma, im Haus da drüben.' },
    { id: '1.3', dauer: 3.75, davor: 'blende', beginn: (w) => (rampenlicht(w), aufFalz(w), w.regie.stelle(FALZ, 'zielt'), void (uhr(w).ziel = w.time)), blick: amHebel, figur: figur(FALZ), text: 'Falten, zielen … und los!' },
    { id: '1.3a', dauer: 3.3, blick: davon, text: null },
    {
      id: '1.4', dauer: 6, davor: 'blende', wenn: (w) => flug(w) >= VORBEI - 2.6, frist: 8, ersatz: { text: null },
      beginn: (w) => fensterlicht(w), blick: amFensterFest, textWenn: (w) => flug(w) >= VORBEI - 0.3, text: 'Huch! Daneben. Wo will der Flieger denn hin?',
    },
    { id: '1.4a', dauer: 3.8, beginn: (w) => (rampenlicht(w), aufFalz(w), w.regie.stelle(FALZ, 'verdutzt')), blick: verdutzt, figur: figur(FALZ), text: null },
  ],
};

/* ------------------------------------------------------ 2 Hier? Nein! */
/** Krone seiner Melone, aufrecht gedacht. Das Wippen beim Rennen kennt nur die Ansicht. */
const eiligsHut = (w: World) => {
  const e = w.people.eilig;
  return { x: e.x, y: e.y + 1.31 * e.size, z: e.z, ry: e.heading };
};
/** Sekunden ab dem Wald bis zum Hut, auf dem Hut und vom Hut bis über Poller */
export const HIN = 20.4, SITZT = 3.4, KAI = 9.3, MEER = 26;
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
      name: 'meer', ort: halt(114, 11, 188),
      strecke: {
        ab: [0, 0, 0], an: [7, 0, 5], dauer: MEER, gross: (t) => 1 + 0.35 * smooth(0.4, 2.6, t) + 0.75 * smooth(KAI + 1, KAI + 3, t),
        ueber: [
          { t: 1.6, an: fest(-13, 10, 48) }, { t: 3.4, an: fest(-19, 6, 72) }, { t: 5, an: fest(-12, -1.6, 87) },
          // Vom Meer her auf Poller zu, langsam wie ein Schiff, dann über ihn hinweg
          { t: 6.2, an: fest(0.4, -4.1, 85.1), v: [1.3, -0.1, -0.1] }, { t: 8.4, an: fest(2.85, -4.15, 84.75), v: [1.05, 0.05, -0.05] },
          { t: KAI, an: fest(EINWEISER[0], -3.78, 84.7), v: [1.5, 0.45, 0.1] }, { t: KAI + 1.8, an: fest(11, -1.4, 91) }, { t: KAI + 4, an: fest(24, 3, 107) }, { t: 19, an: fest(66, 11, 147) },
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
  free: true, ap: 0.5, fov: [36, 46],
  frame: (_, w, p, l) => {
    const e = w.people.eilig, ecke = smooth(32.5, 35, e.z);
    p.set(e.x - lerp(3, 1.8, ecke), 1.42, Math.min(37.3, e.z + lerp(0.5, 2.5, ecke)));
    l.set(e.x, 1.02, e.z);
  },
  // Weiter weg und dem Rennenden etwas voraus: So bleibt sein Gesicht auch um die Ecke im schmalen Bild.
  hochkant: (_, w, p, l) => {
    const e = w.people.eilig, ecke = smooth(32.5, 35, e.z), v = e.rush ? 0.35 : 0;
    p.set(e.x - lerp(3, 3.4, ecke), 1.42, Math.min(37.3, e.z + lerp(0.5, 1.6, ecke)));
    l.set(e.x + Math.sin(e.heading) * v, 1.1, e.z + Math.cos(e.heading) * v);
  },
};
/** Vom Wasser her, seitlich: rechts Poller, von links kommt, wen er einweist. */
const vomWasser = (weit: number, x: number): Blick['frame'] => (_, __, p, l) => {
  p.set(x - 0.3, -4.3, EINWEISER[1] + weit);
  l.set(x, -4.32, EINWEISER[1]);
};
const amKai: Blick = { free: true, ap: 0.3, frame: vomWasser(2.95, 3.15), hochkant: vomWasser(4, 3.45) };
/** Hinter ihm her, auf das Licht zu */
const zumLicht = (d: number): Blick['frame'] => (_, w, p, l) => {
  const f = lage(w);
  if (!f) return;
  const dx = TOWER[0] - f.x, dz = TOWER[2] - f.z, n = Math.hypot(dx, dz), q = d + 3;
  p.set(f.x - (dx / n) * d - (dz / n) * 1.6, f.y + 2.6, f.z - (dz / n) * d + (dx / n) * 1.6);
  l.set(f.x + (dx / n) * q, f.y + 1.6, f.z + (dz / n) * q);
};
const überDemMeer: Blick = { free: true, ap: 0.1, frame: zumLicht(8), hochkant: zumLicht(10) };
const ruf = perWorld('folge/flieger/ruf', () => ({ zug: false }));
const nein: Kapitel = {
  id: '2', titel: 'Hier? Nein!', bild: 'hut', einstieg: 'Der Flieger von Falz hat sich verflogen.', vorlauf: 20,
  lage: (w) => {
    klar(w, 15.8);
    leuchtet(w);
  },
  aufstellung: (w) => {
    rampe(w);
    führe(w, POLLER, [{ name: 'kai', ort: EINWEISER, schaut: [-9, 90], dort: { pose: 'einwink', note: 'weist ein. Ein sehr kleines Schiff' } }]);
    zebraFrei(w, [[-6.6, 36]]);
    requisiten(w).warm = true;
    // Der Löffel steht hinter der Flamme: Das Licht zeigt übers Meer zu uns.
    spiegel(w).hand = () => Math.atan2(30 - TOWER[0], 110 - TOWER[2]);
    fliegt(w, überDieStadt);
  },
  ablauf: (w) => {
    // Der Zug hält, wenn Herr Eilig vor der Landung noch zehn Sekunden braucht.
    if (unterwegs(w, 'hut') >= HIN - 10.6 && !ruf(w).zug) {
      ruf(w).zug = true;
      zugHält(w, 6.5);
    }
    if (ruf(w).zug && !w.people.eilig.visible) w.people.aufbruch('schuh');
    // Am Kai geht gerade niemand zwischen ihm und uns.
    if (weiter(w) > 4) for (const p of w.people.list) if (p.name !== POLLER && Math.hypot(p.x - EINWEISER[0], p.z - EINWEISER[1]) < 6) p.visible = false;
    if (weiter(w) > KAI - 0.1) schau(w, POLLER, [22, 104]);
  },
  einstellungen: [
    { id: '2.1', dauer: 8, blick: überDemWald, text: 'Der Wind trägt ihn fort, weit über die Bäume.' },
    { id: '2.2', dauer: 5.8, davor: 'blende', wenn: (w) => unterwegs(w, 'hut') >= HIN - 2.2 || w.regie.ist(FLIEGER, 'hut'), frist: 14, beginn: (w) => void (requisiten(w).warm = false), blick: aufDemHut, figur: figur('Herr Eilig'), textWenn: (w) => w.regie.ist(FLIEGER, 'hut') || weiter(w) >= 0, text: 'Hier? Auf dem Hut? Nein!' },
    { id: '2.3', dauer: 7.5, davor: 'blende', wenn: (w) => weiter(w) >= 5.2, frist: 9, blick: amKai, figur: figur(POLLER), textWenn: (w) => weiter(w) >= KAI - 1, text: 'Hier? Im Hafen? Nein!' },
    { id: '2.4', dauer: 8, davor: 'blende', wenn: (w) => weiter(w) >= 13.4, frist: 9, beginn: (w) => void (requisiten(w).warm = true), blick: überDemMeer, text: 'Jetzt kommt nur noch Meer. Flieg, kleiner Flieger!' },
  ],
};

/* ---------------------------------------------------- 3 Ganz falsch */
/** Punkt auf der Galerie: Winkel um den Turm (0 = +z), Abstand von der Achse, Höhe über dem Boden */
const T = (a: number, weit: number, hoch: number): readonly [number, number, number] => [TOWER[0] + Math.sin(a) * weit, TOWER[1] + GALLERY_Y + hoch, TOWER[2] + Math.cos(a) * weit];
const T2 = (a: number, weit: number): XZ => [TOWER[0] + Math.sin(a) * weit, TOWER[2] + Math.cos(a) * weit];
/** Quasts Platz am Geländer, zum Hafen hin. Links von ihm ist die Luke, rechts der freie Rundgang. */
const Q = -2.76, QR = 2.55;
/** Dorthin blinkt er. Zwischen zwei Geländerstäben und weit genug von der Luke */
const ZUM_MEER = Q - 0.39;
const vomTurm = (von: readonly [number, number, number], nach: readonly [number, number, number], fov: readonly [number, number], hochkant = von, hin = nach): Blick => {
  const frame = (a: typeof von, b: typeof von): Blick['frame'] => (_, __, p, l) => {
    p.set(...T(...a));
    l.set(...T(...b));
  };
  return { free: true, ap: 0.3, fov, frame: frame(von, nach), hochkant: frame(hochkant, hin) };
};
/** Seit wann das läuft, worauf es gerade ankommt */
const takt = perWorld('folge/flieger/takt', () => ({ seit: 0 }));
const seit = (w: World): number => w.time - takt(w).seit;
const kerzenlicht = (w: World, power: number, a = Q, weit = QR): void => {
  licht(w, TOWER[0], TOWER[2], TOWER[1] + GALLERY_Y, 5);
  const [x, z] = T2(a, weit);
  filmlicht(w).ist = { x, z, r: 2.4, farbe: 0xffc27a, power };
};
/** Ein heller Fleck auf der Galerie, dort, wohin der Löffel leuchtet */
const fleck = (w: World, a: number): void => {
  const [x, z] = T2(a, QR);
  filmlicht(w).ist = { x, z, r: 1.25, farbe: 0xffe4ac, power: 5.5 };
};
const LANDUNG = 7.5, LIEGT = Q - 0.45;
const zuQuast: Flugplan = {
  etappen: [
    { name: 'anflug', ort: halt(...T(Q - 1.5, 30, 6)), bleibt: 0 },
    {
      name: 'gelandet', liegt: true, ort: halt(...T(LIEGT, 2.5, 0.17), LIEGT + Math.PI / 2),
      strecke: {
        ab: [2, -0.6, 5], an: [Math.cos(LIEGT) * 0.25, -0.02, -Math.sin(LIEGT) * 0.25], dauer: LANDUNG, gross: () => 1,
        ueber: [{ t: 4.6, an: fest(...T(Q - 1.32, 5, 2.2)) }, { t: 5.9, an: fest(...T(Q - 1.02, 3.1, 1.25)) }, { t: 6.8, an: fest(...T(Q - 0.68, 2.62, 0.5)) }],
      },
    },
  ],
};
/** Der Löffel deckt die Flamme für den zu, vor dem er steht. `d`: 1 zu, 0 frei. So weit muss er dafür zur Seite. */
const SCHWUNG = 0.62;
const löffel = (richtung: number, d: number): number => richtung + Math.PI + SCHWUNG * (1 - d);
/** 3.4: Wohin er zeigt. Er kommt quietschend herum, bis er Quast ins Gesicht leuchtet; der Lichtfleck wandert mit. */
const herum = (w: World): number => Q - 1.9 * (1 - smooth(0.2, GEBLENDET + 0.3, seit(w)));
/** 3.5: hell, dunkel, hell, dunkel. Quast schiebt den Stiel in kleinen Schritten hin und her. */
const HELL = 2.4;
const zugedeckt = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * clamp(dreieck(t) * 1.7 - 0.35));
const dreieck = (t: number): number => { const u = (((t - 0.6) / HELL) % 1 + 1) % 1; return t < 0.6 ? 0 : 1 - Math.abs(2 * u - 1); };
const schiebt = (w: World): void => {
  const a = löffel(ZUM_MEER, zugedeckt(seit(w))) - Math.PI - 0.34, p = wer(w, QUAST);
  [p.x, p.z] = T2(a, 2.2);
  p.heading = p.goal = a + Math.PI / 2 + 0.25;
};
const ganz: Kapitel = {
  id: '3', titel: 'Ganz falsch', bild: 'leuchtturm', einstieg: 'Der Flieger ist über dem Meer.', vorlauf: 20,
  lage: (w) => {
    klar(w, 18.3);
    leuchtet(w);
  },
  aufstellung: (w) => {
    rampe(w);
    const ort = T2(Q, QR), hinaus = T2(Q, 30), hinein = T2(Q, 0);
    führe(w, QUAST, [
      { name: 'winkt', ort, schaut: hinaus, dort: { pose: 'wink', mood: 'froh', note: 'winkt aufs Meer hinaus' } },
      { name: 'findet', ort, schaut: T2(LIEGT, 2.5), dort: { pose: 'findet', mood: 'staunt', note: 'findet einen Papierflieger' } },
      { name: 'schaut', ort, schaut: hinein, dort: { pose: 'blatt', note: 'schaut sich ein Bild an' } },
      { name: 'drückt', ort, schaut: hinein, dort: { pose: 'drückt', mood: 'froh', note: 'drückt ein Bild an seine Jacke' } },
      { name: 'grüßt', ort, schaut: hinein, dort: { pose: 'grüßt', mood: 'froh', note: 'grüßt ein Schiff. Es ist sein eigenes Licht' } },
      { name: 'blinkt', ort: T2(ZUM_MEER, 2.2), schaut: T2(ZUM_MEER + 1, 2.2), dort: { pose: 'schieb', mood: 'froh', note: 'blinkt mit einem Teelöffel' } },
    ]);
    wer(w, QUAST).hutab = true;
    spiegel(w).hand = () => Q + 0.5;
    kerzenlicht(w, 1);
  },
  ablauf: (w, t) => {
    // Er ist schon in der Luft, während Quast noch winkt, und landet bald nach dem Schnitt.
    if (t >= 5 && !w.regie.stand(FLIEGER)) fliegt(w, zuQuast);
    if (w.regie.ist(QUAST, 'winkt') && w.regie.ist(FLIEGER, 'gelandet')) w.regie.los(QUAST, 'findet');
    if (w.regie.ist(QUAST, 'grüßt')) fleck(w, herum(w));
    if (w.regie.ist(QUAST, 'blinkt')) {
      schiebt(w);
      kerzenlicht(w, 1.5 - 1.2 * zugedeckt(seit(w)));
    }
  },
  einstellungen: [
    { id: '3.1', dauer: 9, blick: vomTurm([Q, 4.15, 1.32], [Q, QR, 0.92], [42, 56], [Q, 4.4, 1.35]), figur: figur(QUAST), text: 'Das ist Quast. Er winkt jeden Abend. Keiner winkt zurück.' },
    {
      id: '3.2', dauer: 8, davor: 'blende', wenn: (w) => unterwegs(w, 'gelandet') >= 4.2, frist: 4, blick: vomTurm([Q - 1.25, 2.95, 1.7], [Q - 0.2, 2.68, 0.25], [52, 64], [Q - 1.04, 3.02, 1.4], [Q - 0.12, 2.68, 0.36]),
      figur: figur(QUAST), textWenn: (w) => w.regie.ist(FLIEGER, 'gelandet'), text: 'Hier? Bei Quast? Ja!',
    },
    {
      id: '3.3', dauer: 4.5, davor: 'blende', beginn: (w) => (aufgefaltet(w), (requisiten(w).bild = true), (takt(w).seit = w.time), w.regie.stelle(QUAST, 'schaut'), kerzenlicht(w, 1.3, Q, 2)),
      blick: vomTurm([Q + 0.42, 2.75, 1.95], [Q + 0.02, 2.08, 0.78], [31, 60], [Q + 0.42, 2.95, 2], [Q - 0.01, 2.2, 0.8]), text: null,
    },
    {
      id: '3.3a', dauer: 6, beginn: (w) => w.regie.stelle(QUAST, 'drückt'), blick: vomTurm([Q - 0.5, 1.4, 1.35], [Q, QR, 0.68], [52, 66], [Q - 0.5, 1.5, 1.35], [Q, QR, 0.82]), figur: figur(QUAST), text: null,
    },
    {
      id: '3.4', dauer: 8.6, davor: 'blende', beginn: (w) => {
        requisiten(w).bild = false;
        takt(w).seit = w.time;
        spiegel(w).hand = herum;
        w.regie.stelle(QUAST, 'grüßt');
        kerzenlicht(w, 0.5);
        fleck(w, herum(w));
      },
      blick: vomTurm([Q + 0.22, 1.1, 1.6], [Q, QR, 0.98], [37, 60]), figur: figur(QUAST), textWenn: (w) => seit(w) > GEBLENDET + 0.4, text: 'Hoppla! Falsch herum, Quast!',
    },
    {
      id: '3.5', dauer: 10, davor: 'blende', beginn: (w) => {
        takt(w).seit = w.time;
        spiegel(w).hand = (q) => löffel(ZUM_MEER, zugedeckt(seit(q)));
        w.regie.stelle(QUAST, 'blinkt');
        schiebt(w);
      },
      blick: vomTurm([ZUM_MEER, 5.7, 2.6], [ZUM_MEER, 0, 2.26], [70, 66], [ZUM_MEER + 0.06, 6.7, 2.65], [ZUM_MEER, 0, 2.35]), figur: figur(QUAST), text: 'Quast sagt danke, mit einem Löffel! Hell! Dunkel! Hell! Dunkel!',
    },
  ],
};

/* ------------------------------------------ 4 Blink, blink, blink */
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
/** Vom Turm aus gesehen steht dort die Rampe. */
const ZUR_RAMPE = Math.atan2(R.x - TOWER[0], R.z - TOWER[2]);
/** Quasts Platz am Geländer, zur Rampe hin */
const WINKT = ZUR_RAMPE;
/** Von der Rampe her auf die Flamme, von etwas oben: Dahinter ist nur dunkles Wasser, kein anderes Licht. */
const turm: Blick = { ...vomTurm([ZUR_RAMPE, 34, 13], [0, 0, 1.75], [15.5, 20]), ap: 0 };
/** Dieselbe Richtung, aber so nah, dass man Quast lachen sieht */
const quast: Blick = vomTurm([ZUR_RAMPE + 0.08, 4.3, 1.5], [WINKT, 2.6, 0.92], [36, 50]);
/** Falz' Ausguck am Geländer und die Höhe des Buchs, auf dem Falz steht */
export const AUSGUCK: XZ = [6.02, -0.98], TRITT = 0.3;
/** Daneben auf Büchern steht die Laterne, solange Falz beide Hände braucht. */
export const LATERNE: XZ = [6.1, -0.53];
/** Von draußen, vor dem Geländer. Hinter Falz liegt die Rampe. */
const vonDraußen = (weit: number, hoch: number, z = AUSGUCK[1] + 0.2, seitlich = 0): Blick['frame'] => (_, __, p, l) => {
  const [x, k] = r(AUSGUCK[0] + weit, z + seitlich), [a, b] = r(AUSGUCK[0], z);
  p.set(x, R.y + 1.55, k);
  l.set(a, R.y + hoch, b);
};
/** Komma kommt über die Rampe gelaufen und steigt zu Falz auf das Buch. */
const KOMMT: XZ = [0.4, -1.5], NEBEN: XZ = [6.02, -1.23], FALZ_DA: XZ = [6.02, -0.78];
/** Dreimal kurz zu, nach `ab` Sekunden */
const dreimal = (t: number, ab: number): number => {
  const u = t - ab, i = Math.floor(u / 1.25), v = u - i * 1.25;
  return i < 0 || i > 2 ? 0 : smooth(0, 0.25, v) * (1 - smooth(0.6, 0.85, v));
};
const aufBuch = (w: World, name: string, k: number): void => {
  const p = wer(w, name);
  p.lift = TRITT * k;
  w.people.erde(p);
};
const blinkt: Kapitel = {
  id: '4', titel: 'Blink, blink, blink', bild: 'lampe', einstieg: 'Quast hat den Flieger gefunden.', vorlauf: 20,
  lage: (w) => {
    klar(w, 18.3);
    leuchtet(w);
  },
  aufstellung: (w) => {
    rampe(w);
    // Am Schluss steht Falz links im Bild, die Hände innen.
    const paar = (s: number, pose: 'handlinks' | 'handrechts'): Auftritt => {
      const ort = amGeländer(s);
      return { name: 'paar', ort, schaut: [ort[0] + (r(...VORN)[0] - r(0, 0)[0]) * 9, ort[1] + (r(...VORN)[1] - r(0, 0)[1]) * 9], dort: { pose, hold: 'laterne', mood: 'froh' } };
    }, aus = { ort: r(...FALZ_DA), schaut: r(FALZ_DA[0] + 9, FALZ_DA[1]) };
    requisiten(w).aus = true;
    führe(w, FALZ, [
      { name: 'wartet', ...aus, schaut: [TOWER[0], TOWER[2]], dort: { pose: 'steh', hold: 'laterne', mood: 'traurig', lift: TRITT, note: 'schaut in die Nacht' } },
      { name: 'blinkt', ...aus, dort: { pose: 'blinkt', mood: 'froh', lift: TRITT, note: 'winkt zurück, mit Licht' } },
      { name: 'freut', ...aus, schaut: r(NEBEN[0] + 0.6, NEBEN[1]), dort: { pose: 'steh', hold: 'laterne', mood: 'froh', lift: TRITT } },
      paar(1, 'handlinks'),
    ]);
    führe(w, KOMMA, [
      { name: 'daheim', ort: [FENSTER.x, FENSTER.z - 0.24], schaut: [FENSTER.x, FENSTER.z - 9] },
      { name: 'läuft', ort: r(...KOMMT), schaut: r(...NEBEN), dort: { hold: 'laterne', mood: 'froh' } },
      { name: 'da', ort: r(...NEBEN), schaut: r(NEBEN[0] + 1.2, NEBEN[1] + 0.35), tempo: 2.5, unterwegs: { hold: 'laterne', mood: 'froh' }, dort: { pose: 'steh', hold: 'laterne', mood: 'froh', lift: TRITT, note: 'ist ganz außer Atem' } },
      paar(-1, 'handrechts'),
    ]);
    requisiten(w).tritt = true;
    rampenlicht(w);
    spiegel(w).hand = (q) => löffel(ZUR_RAMPE, dreimal(seit(q), 0.9));
    führe(w, QUAST, [{ name: 'winkt', ort: T2(WINKT, 2.6), schaut: mitte, dort: { pose: 'wink', mood: 'lacht' } }]);
  },
  ablauf: (w) => {
    unterSich(w);
    // Die Stirnlampe blinkt mit der Laterne mit.
    const s = w.regie.stand(FALZ)!;
    if (s.station === 'blinkt') {
      const { zu } = blinken(w.time - s.seit), [lx, lz] = r(LATERNE[0] + 0.25, LATERNE[1] - 0.1);
      requisiten(w).aus = zu > 0.5;
      filmlicht(w).ist = { x: lx, z: lz, r: 2.4, farbe: 0xffb861, power: 1.7 * (1 - zu) };
    }
    // Mit dem letzten Schritt steigt Komma auf das Buch.
    const { station, da } = w.regie.stand(KOMMA)!, p = wer(w, KOMMA), [x, z] = r(...NEBEN);
    if (station === 'da' && !da) aufBuch(w, KOMMA, 1 - smooth(0.3, 0.75, Math.hypot(p.x - x, p.z - z)));
  },
  einstellungen: [
    { id: '4.1', dauer: 8, blick: { free: true, ap: 0.5, fov: [30, 40], frame: vonDraußen(1.75, 1.12, AUSGUCK[1] + 0.2, -0.95), hochkant: vonDraußen(2.3, 1.05, AUSGUCK[1] + 0.32, -1.25) }, figur: figur(FALZ), text: 'Falz schaut in die Nacht. Ist der Flieger weg?' },
    { id: '4.2', dauer: 5.2, davor: 'blende', beginn: (w) => void (takt(w).seit = w.time), blick: turm, text: 'Da ist ein Licht! Blink, blink, blink.' },
    { id: '4.2a', dauer: 4.8, beginn: (w) => (takt(w).seit = w.time - 0.2, kerzenlicht(w, 2.6, WINKT, 3.2)), blick: quast, figur: figur(QUAST), text: null },
    { id: '4.3', dauer: 7, beginn: (w) => (rampenlicht(w), (requisiten(w).steht = true), (requisiten(w).aus = false), w.regie.stelle(FALZ, 'blinkt')), blick: { free: true, ap: 0.5, fov: [34, 44], frame: vonDraußen(2.2, 0.98) }, figur: figur(FALZ), text: 'Falz winkt zurück, mit Licht! Eins, zwei, drei!' },
    {
      id: '4.4', dauer: 8, beginn: (w) => (rampenlicht(w), (requisiten(w).steht = requisiten(w).aus = false), w.regie.stelle(FALZ, 'freut'), w.regie.stelle(KOMMA, 'läuft'), w.regie.los(KOMMA, 'da')),
      blick: { free: true, ap: 0.3, fov: [34, 46], frame: vonDraußen(2.3, 0.95, -1), hochkant: vonDraußen(2.7, 0.95, -1) }, figur: figur(FALZ), textWenn: (w) => w.regie.ist(KOMMA, 'da'), text: 'Wer kommt denn da? Komma! Mit einer Lampe.',
    },
    { id: '4.5', dauer: 13, davor: 'blende', beginn: (w) => ((requisiten(w).tritt = false), void (takt(w).seit = w.time), w.regie.stelle(FALZ, 'paar'), w.regie.stelle(KOMMA, 'paar'), rampenlicht(w)), blick: zuZweit, figur: () => ({ x: mitte[0], y: R.y + 0.3, z: mitte[1], hoch: 0.9 }), textWenn: (w) => seit(w) >= 4, text: 'Zwei halten sich an der Hand. Blink, blink. Bis morgen, Quast!' },
  ] satisfies readonly Einstellung[],
};
export const papierflieger: Folge = { id: 'flieger', titel: 'Der Papierflieger', bild: 'zeichnung', kapitel: [bild, nein, ganz, blinkt] };
