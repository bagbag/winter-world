import { clamp, lerp } from '../../core/math.ts';
import { FALL, FIGUREN } from '../../sim/spielnacht.ts';
import type { World } from '../../sim/world.ts';
import type { FilmTon, Schlag } from './filmton.ts';
import { instrumente, type Stück } from './stueck.ts';
import type { Folgenton, Szene } from './szenen.ts';

/** Folge 5. Eine Spieluhr: „Ti-ta, ti-ta, taaa-ta“, wie Kinder einander rufen. Bei jedem „Stopp!“ bricht sie mitten im Ton ab. */
export const SPIELUHR: Stück = {
  tempo: 100, gain: 0.9,
  spuren: {
    /** Jeder Ton endet mit dem nächsten. Klängen alle nach, würde das Liedende doppelt so laut wie der Rest. */
    dose: { noten: "g'8 e' g' e' | c''4 g' | a'8 f' a' f' | g'2 | g'8 e' g' e' | c''4 g' | f'8 e' d' d' | c'2", klang: [['klangstab', 12, 0.32, 0.98]] },
    /** Dieselbe Melodie, warm und tief */
    tief: { noten: "g'8 e' g' e' | c''4 g' | a'8 f' a' f' | g'2 | g'8 e' g' e' | c''4 g' | f'8 e' d' d' | c'2", klang: [['harfe', 0, 0.34, 1]] },
    bass: { noten: "c4 g | e g | f a | e g | c g | e g | g b | c2", klang: [['harfe', 0, 0.15, 1]] },
  },
};
const DOSE = ['dose', 'bass'], TIEF = ['tief', 'bass'];

/* Augenblicke, die mehrere Einstellungen teilen: Wann jemand hereinschaut, entscheidet die Werkstatt, nicht der Schnitt. */
/** Funzels Schritte, lauter, je näher das Licht kommt */
const schritte = (f: FilmTon, w: World): void => f.gang('funzel', w.workshop.nachtwache, 0.62, (n) => f.nah(['pflaster', 0, lerp(0.1, 0.22, clamp((w.workshop.nachtwache.x + 90) / 14)), n % 2 ? 0.8 : 0.72, 900]));
/** So lange nach dem Schreck liegt der Erste (sim/spielnacht.ts) */
const LIEGT = 1.26;
/** Jeder fällt mit seinem eigenen Gewicht: der Teddy weich, das Pferd hölzern, die Steine purzeln, und der Kreisel klappert nach. */
const PLUMPS: Partial<Record<(typeof FIGUREN)[number]['kind'], readonly Schlag[]>> = {
  steine: [['holz', 0, 0.45, 0.9, 2600], ['holz', 0.07, 0.36, 1.15, 2600], ['holz', 0.16, 0.27, 1.35, 2600], ['wumms', 0, 0.39, 1.2, 1300]],
  teddy: [['wumms', 0, 0.63, 0.9, 1200]],
  pferd: [['wumms', 0, 0.48, 1.05, 1300], ['holz', 0.01, 0.48, 0.7, 1800]],
  bahn: [['wumms', 0, 0.42, 1.25, 1400], ['holz', 0.02, 0.39, 1.0, 2200], ['holz', 0.14, 0.18, 1.2, 2200]],
  kreisel: [['holz', 0, 0.45, 1.45, 3000], ...[0.16, 0.28, 0.37, 0.44].map((t, i): Schlag => ['holz', t, 0.24 - i * 0.045, 1.6, 3000])],
};
const tanzt = (f: FilmTon, w: World): void => {
  const { starr, plumps } = w.workshop.spiel;
  // Stopp heißt still: Außer Funzels Schritten rührt sich nichts.
  if (starr >= 0) f.musik.halte();
  else if (plumps < 0) f.musik.weiter(0.2);
  FIGUREN.forEach(({ kind }, i) => {
    const t = plumps - LIEGT - FALL[i]!;
    if (plumps >= 0 && t >= 0 && t < 0.4) f.einmalImKapitel(`plumps/${kind}`, () => f.nah(...(PLUMPS[kind] ?? [])));
  });
  schritte(f, w);
};
const tanz = (tempo: number): Szene => ({ musik: { stück: SPIELUHR, mit: DOSE, tempo, laut: 0.76 }, weiter: tanzt });
/** Der Augenblick, in dem die Zeit an `bei` vorbeikommt */
const um = (f: FilmTon, t: number, bei: number, tu: () => void): void => {
  if (t >= bei && t < bei + 0.6) f.einmal(`um${bei}`, tu);
};
const tapst = (f: FilmTon, w: World): void => f.gang('teddy', w.workshop.spiel.haltung(0), 0.36, (n) => f.nah(['wumms', 0, 0.13, n % 2 ? 1.5 : 1.35, 1100]));

const szenen: Record<string, Szene> = {
  // Lauter kleine Schnarcher, jeder in seinem Bett
  '1.1': { musik: { stück: SPIELUHR, mit: DOSE, tempo: 0.72, laut: 0.7, warte: 1.2 }, weiter: (f) => f.stufen(Math.floor(f.dauert / 1.5) + 1, (n) => f.laut('schnarchen', [0.2, 0.13, 0.17][n % 3]!, { tempo: [1.5, 1.85, 1.3][n % 3]! })) },
  '1.2': {
    musik: { stück: SPIELUHR, mit: DOSE, tempo: 0.72, laut: 0.4 },
    weiter: (f, w) => {
      const { station, t } = w.workshop.spiel;
      if (station !== 'wach') return;
      for (const [bei, tempo] of [[2, 1.05], [3.6, 0.9], [5.6, 1.1]] as const) um(f, t, bei, () => f.nah(['knarren', 0, 0.2, tempo]));
      um(f, t, 6.5, () => f.laut('seufzer', 0.24, { tempo: 1.75 }));
    },
  },
  '1.3': { ...tanz(1.2), beginn: (f) => { for (let i = 0; i < 5; i++) f.laut('plopp', 0.3 - i * 0.03, { nach: 0.1 + i * 0.3, tempo: 0.8 + i * 0.12 }); } },
  '1.4': tanz(1.2),
  '1.5': tanz(1.2),
  '2.1': tanz(1.4),
  '2.2': tanz(1.4),
  // Er rückt den Kreisel gerade: ein einziges Klick.
  '2.3': { ...tanz(1.4), weiter: (f, w) => { tanzt(f, w); if (w.workshop.spiel.gerade >= 0) f.einmalImKapitel('gerade', () => f.nah(['zahn', 0, 0.36, 0.8])); } },
  '2.4': tanz(1.4),
  '3.1': { musik: { stück: SPIELUHR, mit: DOSE, tempo: 0.66, laut: 0.7, warte: 0.6 }, weiter: tapst },
  '3.2': { grund: [['feuer', 0.16, 0.9, 1800], ['bach', 0.05, 0.6, 700]], weiter: tapst },
  '3.3': { grund: [['feuer', 0.12, 0.9, 1500]], weiter: (f) => f.stufen(Math.floor((f.dauert + 2.6) / 3.8), () => f.laut('schnarchen', 0.34, { tempo: 0.82 }), 0) },
  '3.4': { grund: [['feuer', 0.08, 0.9, 1200]], musik: { stück: SPIELUHR, mit: TIEF, tempo: 0.66, laut: 0.8, warte: 0.5 } },
  // Kommt das Licht näher, zögert sie schon.
  '4.1': { grund: [['feuer', 0.07, 0.9, 1200]], musik: { stück: SPIELUHR, mit: TIEF, tempo: 0.66, laut: 0.7, warte: 0.3 }, weiter: (f, w) => { schritte(f, w); if (w.workshop.nachtwache.x > -87.5) f.musik.eile = 0.45; } },
  '4.2': { grund: [['feuer', 0.07, 0.9, 1200]], musik: { stück: SPIELUHR, mit: TIEF, tempo: 0.45, laut: 0.7 }, weiter: (f, w) => { schritte(f, w); if (w.workshop.nachtwache.pose === 'pst') f.musik.halte(0.12); } },
  '4.3': { grund: [['feuer', 0.07, 0.9, 1200]], weiter: (f, w) => { if ((w.workshop.laterne ?? 1) < 0.95) f.einmal('rädchen', () => f.laut('quietschen', 0.09, { tempo: 1.25 })); } },
  // Sie läuft aus, Ton für Ton, so schwer wie seine Augen. Der letzte fehlt.
  '4.4': { grund: [['feuer', 0.06, 0.9, 1100]], musik: { stück: SPIELUHR, mit: TIEF, tempo: 0.6, laut: 0.75 }, weiter: (f, w) => { f.einmal('ausklang', () => { f.musik.laufAus(8); f.musik.weiter(0.4); }); f.musik.eile = lerp(0.6, 0.26, clamp(w.workshop.spiel.augen ?? 0)); } },
};
const dose = instrumente(SPIELUHR);
export const stopp: Folgenton = {
  szenen,
  vorrat: { 1: [...dose, 'knarren', 'holz', 'pflaster', 'wumms'], 2: [...dose, 'holz', 'pflaster', 'wumms', 'zahn'], 3: [...dose, 'wumms', 'feuer', 'bach'], 4: [...dose, 'pflaster', 'feuer'] },
  laute: { 1: ['schnarchen', 'seufzer', 'plopp'], 3: ['schnarchen'], 4: ['quietschen'] },
};
