import { clamp } from '../core/math.ts';
import { DAUER, FLOSS, PROGRAMM, RUHIG, type Art, type Rakete } from '../sim/feuerwerk.ts';
import { SEA } from '../world/table/shapes.ts';
import type { Strip } from './kit.ts';
import type { Scape, Voice } from './scape.ts';
import type { TakeName } from './takes.ts';

/**
 * Klang der Vorführung, durchweg aus echten Aufnahmen: Abschuss, Pfeifen, ein Atemzug Stille, dann der Knall, der nach dem Licht ankommt, und sein Echo von den Bergen.
 * Alles läuft über den Weg `himmel`, sonst fehlten von weitem die Tiefen. Der Begrenzer dahinter nimmt jedem Knall die scharfe Spitze.
 */
const NAH = 74, WEIT = 950;
/** Einheiten, die der Schall in einer Sekunde schafft */
const SCHALL = 420;
/** Mehr pfeifen nie zugleich: Im Finale ginge der Knall sonst im Pfeifen unter. */
const PFEIFEN = 2;
/** Ab so vielen laufenden Klängen spart jede Rakete Abschuss, Echo und einen der beiden Knalle. Im Finale fehlen sie niemandem, und das Handy kommt mit. */
const GEDRÄNGE = 22;
/** So lange schweigen die Leute zwischen zwei „Oooh“ */
const ATEM = 5.5;
type Ort = { readonly x: number; readonly y: number; readonly z: number };

/** Was eine Vorführung an Aufnahmen braucht: liegt bereit, bevor die erste Rakete steigt */
const VORRAT: readonly TakeName[] = ['feuerwerk', 'rakete', 'prasseln', 'funkenregen', 'fontäne', 'verpufft', 'staunen', 'gelächter', 'jubel', 'klangstab', 'miau'];
type Stand = {
  /** Je ein Mischpultzug für links, Mitte und rechts am Himmel. Den teilen sich alle Knalle dort, sonst reichten die Züge im Finale nicht. */
  himmel: (Voice | undefined)[];
  /** Bis wann die letzten Raketen pfeifen */
  pfeift: number[];
  /** Ab wann wieder gestaunt wird */
  staunt: number;
};
const stände = new WeakMap<Scape, Stand>();
const stand = (s: Scape): Stand => {
  let a = stände.get(s);
  if (!a) stände.set(s, (a = { himmel: [], pfeift: [], staunt: 0 }));
  return a;
};

/** Bestimmte Fassung einer Aufnahme; so klingt keine Rakete wie die vorige. */
const spiel = (s: Strip, name: TakeName, nr: number, t: number, gain: number, rate = 1, filter?: BiquadFilterOptions, dur?: number): void => {
  s.sobald(name, t, (b, um) => void s.play(b[nr % b.length]!, um, gain, rate, filter, dur));
};
const töne = (s: Strip, t: number, midi: readonly number[], abstand: number, stark: number): void => midi.forEach((m, i) => s.tone('klangstab', m, t + i * abstand, stark));

/** Die ersten Fassungen von `feuerwerk` sind tief, die übrigen hell (tools/audio/rezept.mjs). */
const TIEF = 3, HELL = 4;
/** Ein tiefer und ein heller Knall zugleich, je Rakete anders gepaart: Der tiefe gibt die Wucht, der helle den Körper, den auch ein Handy wiedergibt. Danach das Echo. Je größer, desto tiefer und länger. */
function knall(s: Strip, t: number, nr: number, groß: number, stark = 1): void {
  const tempo = clamp(1.24 - 0.28 * groß, 0.84, 1.12), laut = stark * (0.9 + 1.8 * Math.min(groß, 1.3)), hell = TIEF + (nr % HELL);
  if (s.kit.hits > GEDRÄNGE) return spiel(s, 'feuerwerk', nr % 2 ? hell : nr % TIEF, t, laut, tempo);
  spiel(s, 'feuerwerk', nr % TIEF, t, laut * 0.36, tempo);
  spiel(s, 'feuerwerk', hell, t, laut * 1.05, tempo);
  spiel(s, 'feuerwerk', hell, t + 0.7 + (nr % 3) * 0.13, laut * 0.06, tempo * 0.92, { type: 'lowpass', frequency: 1100, Q: 0.4 });
}
const glitzern = (s: Strip, t: number, nr: number): void => spiel(s, 'prasseln', nr, t, 0.16, 1.25);

type Platzt = (s: Strip, t: number, q: Rakete, nr: number, stark: number) => void;
/** Bilder aus Funken: ein echter Knall, dann leise ihr Einfall, am Ende glitzern sie kurz. */
const bild = (midi: readonly number[], mehr?: (s: Strip, t: number) => void): Platzt => (s, t, q, nr, stark) => {
  knall(s, t, nr, q.groß * 0.9, stark * 0.9);
  töne(s, t + 0.5, midi, 0.13, 0.035);
  mehr?.(s, t);
  glitzern(s, t + 4, nr);
};
const PLATZT: Readonly<Record<Exclude<Art, 'fontäne' | 'blindgänger'>, Platzt>> = {
  kugel: (s, t, q, nr, stark) => knall(s, t, nr, q.groß, stark),
  ring: (s, t, q, nr, stark) => {
    knall(s, t, nr, q.groß * 0.75, stark);
    spiel(s, 'prasseln', nr, t + 0.3, 0.28, 1.15);
  },
  doppel: (s, t, q, nr, stark) => {
    knall(s, t, nr, q.groß, stark);
    knall(s, t + 0.5, nr + 3, q.groß * 0.6, stark * 0.7);
  },
  knister: (s, t, q, nr, stark) => {
    knall(s, t, nr, q.groß * 0.85, stark * 0.9);
    spiel(s, 'prasseln', nr, t + 1, 0.6);
    spiel(s, 'prasseln', nr + 1, t + 1.5, 0.5, 0.92);
  },
  weide: (s, t, q, nr, stark) => {
    knall(s, t, nr, q.groß, stark * 0.9);
    spiel(s, 'funkenregen', 1, t + 0.15, 0.5, 0.9);
    spiel(s, 'funkenregen', 0, t + 0.5, 0.17, 1.2);
    spiel(s, 'prasseln', nr, t + 2.2, 0.16, 0.8);
    spiel(s, 'prasseln', nr + 1, t + 3.3, 0.09, 0.75);
  },
  goldregen: (s, t, q, nr, stark) => {
    knall(s, t, nr, q.groß, stark);
    spiel(s, 'funkenregen', 1, t + 0.15, 0.5, 0.8);
    spiel(s, 'funkenregen', 0, t + 0.6, 0.2, 0.85);
    for (let i = 0; i < 3; i++) spiel(s, 'prasseln', nr + i, t + 2.4 + i * 1.5, 0.18 - i * 0.045, 0.8);
  },
  herz: bild([72, 76, 79, 84, 88]),
  stern: bild([79, 84, 91]),
  flocke: bild([88, 84, 91, 96]),
  baum: bild([67, 72, 76, 79]),
  katze: bild([79, 84], (s, t) => void s.hit('miau', t + 1, 0.5, 1.12)),
};

/** Sie geht los: Alles andere tritt zurück, bis der letzte Funke sinkt. */
export function vorführung(s: Scape): void {
  // Zuerst, was gleich pfeift und knallt; danach lädt die Bank das zuletzt Gewünschte zuerst.
  for (const n of VORRAT.toReversed()) s.kit.bank.take(n, n === 'rakete' || n === 'feuerwerk');
  s.zurück(0.35, s.now + DAUER - 3);
}

/** Eine Rakete hebt jetzt ab und platzt nach `q.steigt` Sekunden bei `ort`. `nr` sorgt nur für Abwechslung. */
export function rakete(s: Scape, q: Rakete, ort: Ort, nr: number): void {
  const e = s.ear, los = s.now + 0.02, weg = clamp(Math.hypot(ort.x - e.x, ort.y - e.y, ort.z - e.z) / SCHALL, 0.05, 0.9), t = los + q.steigt + weg;
  if (q.art === 'fontäne') return sprüht(s, ort, los, q.dauer ?? 0);
  steigt(s, q, ort, nr, los);
  const v = himmel(s, ort);
  if (!v) return;
  if (q.art === 'blindgänger') {
    spiel(v.strip, 'verpufft', 0, t, 0.5, 0.8);
    leute(s, 'gelächter', 0, t + 0.6 - weg, 1.6);
    return;
  }
  PLATZT[q.art](v.strip, t, q, nr, q.sanft ? 0.6 : 1);
  if (q === PROGRAMM.at(-1) || q === RUHIG.at(-1)) {
    leute(s, 'staunen', 1, t + 0.8, 1);
    leute(s, 'jubel', 0, t + 2, 1.5);
    leute(s, 'jubel', 1, t + 2.4, 0.65);
  } else if (q.groß >= 1 && q.art !== 'ring') staunen(s, t + 0.8);
}

/** Abschuss, dann das Pfeifen, das mit ihr nach oben zieht. Es endet kurz vor dem Knall. */
function steigt(s: Scape, q: Rakete, hoch: Ort, nr: number, los: number): void {
  const a = stand(s), voll = s.kit.hits > GEDRÄNGE;
  a.pfeift = a.pfeift.filter((bis) => bis > los);
  const pfeift = a.pfeift.length < PFEIFEN;
  if (voll && !pfeift) return;
  const v = s.open({
    at: (_, out) => {
      const e = (t: number): number => 1 - Math.exp(-0.8 * t), u = e(clamp(s.now - los, 0, q.steigt)) / e(q.steigt);
      Object.assign(out, { x: FLOSS.x + (hoch.x - FLOSS.x) * u, y: SEA.level + (hoch.y - SEA.level) * u, z: FLOSS.z });
    },
    near: NAH, reach: WEIT, gain: 1.25,
  }, 'himmel', true);
  if (!v) return;
  v.once = true;
  // Der dumpfe Abschuss aus dem Rohr
  if (!voll) spiel(v.strip, 'feuerwerk', TIEF + ((nr + 1) % HELL), los, 0.2, 0.8, { type: 'lowpass', frequency: 800, Q: 0.4 }, 0.35);
  if (!pfeift) return;
  const ende = los + q.steigt - 0.12;
  a.pfeift.push(ende);
  v.strip.sobald('rakete', los + 0.05, (b, um) => {
    // Gedehnt nur so weit, dass es noch nach Rakete klingt; was fehlt, ist am Anfang still.
    const p = b[nr % b.length]!, tempo = clamp(p.duration / (q.steigt - 0.3), 0.72, 1.15);
    v.strip.play(p, Math.max(um, ende - p.duration / tempo), q.art === 'blindgänger' ? 0.17 : 0.1, tempo);
  });
}
/** Der Mischpultzug für diese Seite des Himmels, offen, solange dort noch etwas ausklingt */
function himmel(s: Scape, ort: Ort): Voice | null {
  const { himmel: h } = stand(s), i = clamp(Math.round((ort.x - FLOSS.x) / 34), -1, 1) + 1, da = h[i];
  // Der Pegel null heißt: Ein Weltwechsel hat ihn geschlossen.
  if (da && da.strip.gain > 0 && (da.strip.wartet || da.strip.tail > s.now)) return da;
  const v = s.open({ at: [FLOSS.x + (i - 1) * 40, ort.y, FLOSS.z], near: NAH, reach: WEIT, gain: 1.25 }, 'himmel', true);
  if (v) v.once = true;
  h[i] = v ?? undefined;
  return v;
}
/** Eine Fontäne: überlappende Stücke, bis sie versiegt */
function sprüht(s: Scape, ort: Ort, los: number, dauer: number): void {
  const v = s.open({ at: [ort.x, ort.y, ort.z], near: NAH, reach: WEIT, gain: 1 }, 'himmel', true);
  if (!v) return;
  v.once = true;
  v.strip.sobald('fontäne', los, ([b], um) => {
    for (let t = 0; t < dauer - 1; t += b!.duration * 0.72) v.strip.play(b!, um + t, 0.09, 1, undefined, Math.max(1.2, dauer - t));
  });
}

/* ------------------------------------------------------- Die Leute am Kai */
function leute(s: Scape, name: TakeName, nr: number, t: number, laut: number): void {
  const v = s.open({ at: [2, -3, 84], near: 50, reach: 620, gain: 1 }, 'welt', true);
  if (!v) return;
  v.once = true;
  spiel(v.strip, name, nr, t, laut);
}
function staunen(s: Scape, t: number): void {
  const a = stand(s);
  if (t < a.staunt) return;
  a.staunt = t + ATEM;
  leute(s, 'staunen', Math.floor(t / ATEM), t, 0.85);
}
