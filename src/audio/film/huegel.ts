import { hügel as miene } from '../../regions/wollweiden/land/miene.ts';
import { HÜPFER } from '../../regions/wollweiden/schafweide/schaf.ts';
import { zählung } from '../../regions/wollweiden/schafweide/zaehlen.ts';
import type { World } from '../../sim/world.ts';
import type { FilmTon } from './filmton.ts';
import { instrumente, type Stück } from './stueck.ts';
import type { Folgenton, Szene } from './szenen.ts';

/** Folge 3. Zwirn stapft: „Das ist ein Hü-gel, das ist ein Hü-gel.“ Viermal derselbe Schritt, sehr überzeugt, auf der Tuba. */
export const STAPFEN: Stück = {
  tempo: 116, gain: 0.95,
  spuren: { tuba: { noten: "f'4 f' c' c' | f' g' a'2 | g'4 g' c' c' | g' a' f'2", klang: [['tuba', -12, 0.34, 0.62]] } },
};
/** Krümel hüpft hoch auf dem Xylophon darüber hin, zwei Töne je Hüpfer, in derselben Tonart. */
export const HÜPFEN = [[77, 81], [84, 81], [79, 82], [84, 79], [81, 84], [89, 84]] as const;

/** Dieser Teil eines Hüpfers vergeht, bis er abhebt (folge/huegel.ts). */
const HEBT_AB = 0.2;
/** Zwei Töne je Hüpfer, auch auf der Stelle. Auf dem Hügel federt es: boing! */
const hüpft = (f: FilmTon, w: World, federt = false): void => {
  const k = w.regie.lage('krümel');
  if (!k) return;
  f.gang('krümel', k, 0.42, (n) => k.haltung === 'schleicht' && f.nah(['knirsch', 0, 0.16, n % 2 ? 1.5 : 1.35]));
  const t = (w.time - k.seit) / HÜPFER - HEBT_AB, n = Math.floor(t);
  if (k.haltung !== 'hüpfen' || t < 0 || t - n > 0.3) return;
  f.einmalImKapitel(`hüpfer/${k.seit}/${n}`, () => {
    f.töne('klangstab', HÜPFEN[f.zähle('hüpfer') % HÜPFEN.length]!, 0.2, 0.2);
    if (federt) f.laut('plopp', 0.16, { tempo: 0.62 });
    f.nah(['schneeball', 0.55, 0.12, 1.5]);
  });
};
/** Ein Atemzug des Hügels dauert so lange, und so viel davon holt er Luft (sim/gesten.ts). */
const ATEMZUG = 7.5, EIN = 0.42;
/** Er atmet hörbar, im selben Takt wie im Bild. */
const schnauft = (f: FilmTon, w: World, züge: number): void => {
  const n = Math.floor(w.time / ATEMZUG), p = (w.time / ATEMZUG) % 1;
  if (p < 0.1 && f.dauert < züge * ATEMZUG) f.einmal(`ein${n}`, () => f.laut('luftholen', 0.2, { tempo: 0.62 }));
  if (p > EIN && p < EIN + 0.1 && f.dauert < züge * ATEMZUG) f.einmal(`aus${n}`, () => f.laut('sausen', 0.14, { tempo: 1.1 }));
};
/** Zwirns Worte auf der Tuba, ohne Melodie: ein Hm, ein Na ja */
const brummt = (f: FilmTon, was: string, midi: readonly number[], nach = 0, abstand = 0.34): void => f.einmal(was, () => f.töne('tuba', midi, abstand, 0.34, nach));
/** Er wühlt im Pantoffel. */
const rumpelt = (f: FilmTon): void => f.stufen(Math.floor(f.dauert / 1.3), (n) => f.nah(['wumms', 0, 0.16, 1.2 + (n % 3) * 0.15, 900], ['holz', 0.16, 0.14, 0.8 + (n % 2) * 0.2, 1500]));
/** F-Dur hinunter, von der Mütze bis zur Nasenspitze */
const RUTSCHT = [89, 86, 84, 82, 81, 79, 77, 74] as const;
const weide = (k: number) => (id: string): number => (id === 'schafweide/herde' ? k : 0);
const SCHNEE = [['wind', 0.035, 0.8, 900]] as const;

const szenen: Record<string, Szene> = {
  '1.1': { grund: SCHNEE, welt: weide(0.35), weiter: hüpft },
  '1.2': { grund: SCHNEE, musik: { stück: STAPFEN, warte: 0.25 } },
  // Ein tiefer Atemzug, ein und aus. Danach gehört die Stille den Kindern: Das ist ein Schaf!
  '1.3': { grund: SCHNEE, weiter: (f, w) => schnauft(f, w, 0.6) },
  '1.4': { grund: SCHNEE, weiter: (f, w) => { const k = w.regie.lage('krümel'); if (k?.haltung === 'schleicht') f.einmal('schwupp', () => f.laut('quietschen', 0.13, { tempo: 1.5 })); hüpft(f, w); } },

  // Klack, noch eine. Die gelbe bleibt, und Zwirn wundert sich.
  '2.1': {
    grund: SCHNEE, welt: weide(0.25),
    weiter: (f, w) => { const { perlen } = zählung(w); f.stufen(perlen, () => { f.nah(['holz', 0, 0.6, 1.95, 3600]); brummt(f, 'fehlt', [53, 55, 57], 1.6); }, perlen); },
  },
  '2.2': { grund: SCHNEE, musik: { stück: STAPFEN, tempo: 0.72, laut: 0.55, warte: 0.2 }, beginn: (f) => f.nah(['becher', 1.5, 0.34, 1.7], ['becher', 2.1, 0.18, 1.72], ['becher', 2.6, 0.09, 1.7]) },
  '2.3': { grund: SCHNEE, beginn: (f) => f.nah(['wuff', 1.9, 0.26, 1.15], ['wuff', 2.25, 0.2, 1.2]), weiter: rumpelt },
  // Krümel steht hinter ihm. Still ist es, damit die Kinder rufen können. Zwirn kommt zu spät heraus.
  '2.4': {
    grund: SCHNEE,
    weiter: (f, w) => {
      hüpft(f, w);
      if (w.regie.stand('zwirn')?.station === 'raus') f.einmal('raus', () => f.laut('plopp', 0.24, { tempo: 0.8 }));
      if (w.regie.ist('zwirn', 'raus')) brummt(f, 'niemand', [57, 53], 0.3);
    },
  },
  '2.5': {
    grund: SCHNEE,
    weiter: (f, w) => {
      hüpft(f, w, true);
      if (w.regie.stand('krümel')?.station === 'rutscht') f.einmal('rutscht', () => { f.laut('quietschen', 0.12, { tempo: 1.3 }); f.töne('klangstab', [84, 81, 77], 0.22, 0.16, 0.1); });
    },
  },

  '3.1': { grund: SCHNEE, weiter: (f, w) => hüpft(f, w, true) },
  '3.2': { grund: SCHNEE, weiter: (f, w) => { hüpft(f, w, true); } },
  '3.2b': { grund: SCHNEE, weiter: (f, w) => { const s = w.regie.stand('zwirn'); if (s?.station === 'dreht' && s.da && w.time - s.seit > 3.4) brummt(f, 'nichts', [55, 53], 0.1, 0.5); } },
  // Hier gehört die Bühne seinem Atem.
  '3.3': { grund: SCHNEE, weiter: (f, w) => schnauft(f, w, 2) },

  '4.1': { grund: SCHNEE, musik: { stück: STAPFEN, tempo: 0.85, laut: 0.75, warte: 0.3 } },
  // Er denkt nach, dann zuckt er mit den Schultern: na ja.
  '4.2': { grund: SCHNEE, weiter: (f, w) => { const s = w.regie.stand('zwirn'); if (s?.station === 'zuckt' && s.da && w.time - s.seit > 1.7) brummt(f, 'schulter', [57, 53], 0.1, 0.42); } },
  '4.3': { grund: SCHNEE, beginn: (f) => f.töne('klangstab', [77], 0.4, 0.16, 0.8), weiter: (f, w) => hüpft(f, w, true) },
  '4.4': { grund: SCHNEE, weiter: (f, w) => { hüpft(f, w, true); if (w.time >= miene(w).auf) f.einmal('auf', () => f.töne('klangstab', [89, 93], 0.13, 0.2)); } },
  // Die Tonleiter rutscht mit ihm hinunter, dann plumpst er weich.
  '4.5': {
    grund: SCHNEE,
    weiter: (f, w) => {
      const k = w.regie.lage('krümel');
      if (k?.station !== 'arm') return;
      f.stufen(Math.floor(k.u * RUTSCHT.length), (n) => f.ton(RUTSCHT[n - 1]!), 0);
      if (k.da) f.einmal('plumps', () => f.nah(['wumms', 0, 0.26, 1.3, 1200], ['schneeball', 0.03, 0.2, 1]));
    },
  },
  '4.6': { grund: SCHNEE, musik: { stück: STAPFEN, warte: 0.4 } },

  '5.1': { grund: SCHNEE, weiter: (f, w) => { if (w.regie.ist('zwirn', 'verneigt')) brummt(f, 'danke', [57, 55, 53], 0.3, 0.5); } },
  // Das tiefste Mäh der Welt. Die Mütze rutscht. Danach ist es lange still.
  '5.2': { grund: SCHNEE, weiter: (f, w) => { if (w.time >= miene(w).mäht) f.einmal('mäh', () => { f.nah(['mäh', 0, 0.55, 0.52]); f.laut('quietschen', 0.1, { nach: 0.5, tempo: 0.6 }); }); } },
  '5.3': { grund: SCHNEE, weiter: (f, w) => { const s = w.regie.stand('krümel'); if (s?.station === 'hoch' && s.da && w.time - s.seit > 2.4) brummt(f, 'tief', [53, 48, 45], 0.2, 0.5); } },
  // Zwirn stapft davon, überzeugt wie am Anfang: einmal das ganze Lied. Der Hügel rückt die Mütze zurecht, dann zwinkert er: Pling.
  '5.4': { grund: SCHNEE, musik: { stück: STAPFEN, tempo: 1.06, laut: 0.9, warte: 0.7 } },
  '5.4b': {
    grund: SCHNEE, musik: { stück: STAPFEN, tempo: 1.06, laut: 0.9 },
    weiter: (f, w) => {
      if (w.time >= miene(w).zwinkert) f.einmal('zwinkert', () => f.töne('klangstab', [89, 93], 0.13, 0.22));
      if (w.time >= miene(w).schiebt) f.einmal('schiebt', () => { f.laut('quietschen', 0.1, { tempo: 0.9 }); f.nah(['schneeball', 0.35, 0.12, 0.9]); });
      if (f.dauert > 4.3) f.einmal('aus', () => f.musik.aus(0.8));
    },
  },
};
const spielt = [...instrumente(STAPFEN), 'klangstab', 'schneeball', 'wind', 'wumms'] as const;
export const hügel: Folgenton = {
  szenen,
  vorrat: { 1: [...instrumente(STAPFEN), 'klangstab', 'knirsch', 'schneeball', 'wind'], 2: [...spielt, 'knirsch', 'holz', 'becher', 'wuff'], 3: [...spielt, 'knirsch'], 4: [...spielt, 'knirsch'], 5: [...spielt, 'mäh'] },
  laute: { 1: ['luftholen', 'sausen', 'quietschen'], 2: ['plopp', 'quietschen'], 3: ['plopp', 'luftholen', 'sausen'], 4: ['plopp'], 5: ['quietschen'] },
};
