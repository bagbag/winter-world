/**
 * Notenheft. Zeichen wie im Notensatz: c' ist das eingestrichene C, `is`/`es` heben und senken,
 * die Dauer gilt weiter, bis eine neue steht. Akkorde: Name:Schläge.
 *
 * Aufgenommen wird nur, was in Melodie und Satz nachweislich frei ist. Begleitungen und Umspielungen
 * sind eigene Arbeit; der einzige fremde Satz ist der von Praetorius (1609).
 */
export type Feel = 'choral' | 'tanz' | 'lied' | 'nacht';
export type Pattern = 'walzer' | 'marsch' | 'wiege' | 'bordun' | 'sparsam' | 'satz';
export type Piece = {
  id: string; title: string;
  /** Warum das Stück frei verwendbar ist */
  free: string;
  bpm: number;
  /** Schläge je Takt und Länge des Auftakts */
  bar: number; pickup: number;
  feel: Feel; pattern: Pattern;
  melody: string; chords: string;
  /** Vollständige Mittel- und Unterstimmen, nur bei `satz` */
  parts?: readonly string[];
};

const rosA = (a: string): string => `${a} | ${a} |`;
const tanneA = "c'8 | f'8. f'16 f'4 g' | a'8. a'16 a'4. a'8 | g' a' bes'4 e' | g' f' r8";

export const PIECES: readonly Piece[] = [
  {
    id: 'stille-nacht', title: 'Stille Nacht, heilige Nacht', free: 'Melodie Franz Xaver Gruber (1787 bis 1863), 1818', bpm: 58, bar: 3, pickup: 0, feel: 'choral', pattern: 'wiege',
    melody: "g'8. a'16 g'8 e'4. | g'8. a'16 g'8 e'4. | d''4 d''8 b'4. | c''4 c''8 g'4. | a'4 a'8 c''8. b'16 a'8 | g'8. a'16 g'8 e'4. | a'4 a'8 c''8. b'16 a'8 | g'8. a'16 g'8 e'4. | d''8. d''16 d''8 f''8. d''16 b'8 | c''4. e'' | c''8. g'16 e'8 g'8. f'16 d'8 | c'2.",
    chords: 'C:3 C:3 G:3 C:3 F:3 C:3 F:3 C:3 G7:3 C:3 C:1.5 G7:1.5 C:3',
  },
  {
    id: 'tannenbaum', title: 'O Tannenbaum', free: 'Volksweise „Lauriger Horatius“, mit dieser Melodie belegt seit Mitte des 19. Jahrhunderts', bpm: 88, bar: 3, pickup: 0.5, feel: 'tanz', pattern: 'walzer',
    melody: `${tanneA} ${tanneA} c''8 | c'' a' d''4. c''8 | c'' bes' bes'4. bes'8 | bes' g' c''4. bes'8 | bes' a' a'4 r8 ${tanneA}`,
    chords: 'C7:.5 F:6 Gm:2 C7:2 F:1.5 C7:.5 F:6 Gm:2 C7:2 F:2 F:1 Bb:2 C7:6 F:2.5 C7:.5 F:6 Gm:2 C7:2 F:1.5',
  },
  {
    id: 'weihnachtsmann', title: 'Morgen kommt der Weihnachtsmann', free: 'französische Volksweise „Ah! vous dirai-je, Maman“, 18. Jahrhundert', bpm: 104, bar: 4, pickup: 0, feel: 'lied', pattern: 'marsch',
    melody: "c'4 c' g' g' | a' a' g'2 | f'4 f' e' e' | d' d' c'2 | g'4 g' f' f' | e' e' d'2 | g'4 g' f' f' | e' e' d'2 | c'4 c' g' g' | a' a' g'2 | f'4 f' e' e' | d' d' c'2",
    chords: 'C:4 F:2 C:2 F:2 C:2 G7:2 C:2 C:2 F:2 C:2 G:2 C:2 F:2 C:2 G:2 C:4 F:2 C:2 F:2 C:2 G7:2 C:2',
  },
  {
    id: 'kinderlein', title: 'Ihr Kinderlein, kommet', free: 'Melodie Johann Abraham Peter Schulz (1747 bis 1800), 1794', bpm: 82, bar: 2, pickup: 0.5, feel: 'lied', pattern: 'marsch',
    melody: "g'8 | g'4 e'8 g' | g'4 e'8 g' | f'4 d'8 f' | e'4 r8 g' | g'4 e'8 g' | g'4 e'8 g' | f'4 d'8 f' | e'4 r8 e' | d'4 d'8 d' | f'4 f'8 f' | e'4 e'8 e' | a'4 r8 a' | g'4 g'8 g' | c''4 g'8 e' | f'4 d'8 b | c'4.",
    chords: 'C:4.5 G7:2 C:6 G7:2 C:2 G:2 G7:2 C:2 F:2 C:4 G7:2 C:1.5',
  },
  {
    id: 'ros', title: 'Es ist ein Ros entsprungen', free: 'Melodie Speyerer Gesangbuch 1599, Satz Michael Praetorius (1571 bis 1621), 1609', bpm: 76, bar: 4, pickup: 2, feel: 'choral', pattern: 'satz',
    melody: `${rosA("c''2 | c''4 c'' d'' c'' | c''2 a' | bes' a'4 g'2 f'2 e'4 | f'2")} r4 a' | g' e' f' d' | c'2 r4 c'' | c'' c'' d'' c'' | c''2 a' | bes' a'4 g'2 f'2 e'4 | f'2`,
    parts: [
      `${rosA("a'2 | a'4 f' f' f' | e'2 d' | d' c'4 c' | d'4. a8 c'2 | c'")} r4 f' | d' c' c' b | c'8 d' e'4 r e' | g' f' f' f' | e'2 d' | d' f'4 d' | e' f' g' c' | c'2`,
      `${rosA("c'2 | c'4 a bes a | g2 f | f a4 c' | bes a2 g4 | a2")} r4 c' | bes a a g | g2 r4 g | g a bes a | g2 fis | g c'4 bes | a2 g | a`,
      `${rosA('f2 | f4 f bes f | c2 d | bes, f4 e | d2 c | f,')} r4 f | g a f g | c2 r4 c | e f bes, f | c2 d | g, a,4 bes, | c2 c | f,`,
    ],
    chords: 'F:68',
  },
  {
    id: 'froehliche', title: 'O du fröhliche', free: 'Volksweise „O sanctissima“, gedruckt 1792', bpm: 100, bar: 4, pickup: 0, feel: 'choral', pattern: 'sparsam',
    melody: "g'2 a' | g'4. f'8 e'4 f' | g'2 a' | g'4. f'8 e'4 f' | g'2 g' | a' b'4 c'' | b'2 a' | g'1 | d'4. e'8 d'4 e' | f'4. g'8 f'2 | e'4. f'8 e'4 f' | g'4. a'8 g'2 | c''4 b' a' g' | c'' a' g' f' | e'2 d' | c'1",
    chords: 'C:2 F:2 C:4 C:2 F:2 C:4 C:4 F:2 G:1 C:1 G:2 D7:2 G:4 G:4 G7:4 C:4 C:4 C:1 G:1 Am:1 C:1 F:2 C:1 Dm:1 C:2 G7:2 C:4',
  },
  {
    id: 'alle-jahre', title: 'Alle Jahre wieder', free: 'Melodie Friedrich Silcher (1789 bis 1860), 1842', bpm: 84, bar: 4, pickup: 0, feel: 'lied', pattern: 'marsch',
    melody: "a'4. b'8 a'4 g' | fis'2 e' | d'4 e'8 fis' g'4 fis' | e'2. r4 | fis' a' b' a' | d''2 cis''4 b' | a' g'8 fis' g'4 a' | fis'2. r4",
    chords: 'D:4 D:2 A:2 D:2 G:1 D:1 A7:4 D:2 G:1 D:1 D:2 A:1 G:1 D:2 A7:2 D:4',
  },
  {
    id: 'hirten', title: 'Kommet, ihr Hirten', free: 'böhmische Volksweise „Nesem vám noviny“, Erstdruck Olmütz 1847', bpm: 96, bar: 3, pickup: 0, feel: 'tanz', pattern: 'bordun',
    melody: "c''4 c''8 a' d'' bes' | c''4 c''8 a' d'' bes' | c''4 a'8 c'' g' a' | f'2. | c''4 c''8 a' d'' bes' | c''4 c''8 a' d'' bes' | c''4 a'8 c'' g' a' | f'2. | f'4 a'8 f' a' c'' | f'4 a'8 f' g' c' | f'4 a'8 f' a' c'' | f'4 a'8 f' g' c' | c''4 a'8 c'' g' a' | f'2 r4",
    chords: 'F:2 Bb:1 F:2 Bb:1 F:2 C:1 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C:1 F:3 F:3 F:2 C:1 F:3 F:2 C:1 F:2 C:1 F:3',
  },
  {
    id: 'glocken', title: 'Süßer die Glocken nie klingen', free: 'Volksweise „Seht, wie die Sonne dort sinket“, belegt seit 1841', bpm: 74, bar: 3, pickup: 0, feel: 'lied', pattern: 'wiege',
    melody: "a'8. a'16 a'8 a' g' a' | c''4 bes'8 g'4. | g'8. g'16 g'8 g' f' g' | a'2. | c''8. c''16 c''8 c'' a' f' | f''4 d''8 d''4. | c''8. d''16 c''8 c'' bes' g' | f'2. | g'8. g'16 bes'8 a' a' c'' | c''8. bes'16 a'8 g'4. | g'8. g'16 bes'8 a' a' c'' | c''8. bes'16 a'8 g'4. | c''8. bes'16 a'8 a' g' f' | f''4. d'' | c''8. d''16 c''8 c'' bes' g' | f'2.",
    chords: 'F:3 C7:3 C7:3 F:3 F:3 Bb:3 F:1.5 C7:1.5 F:3 C7:1.5 F:1.5 F:1.5 C:1.5 C7:1.5 F:1.5 F:1.5 C:1.5 F:3 Bb:3 F:1.5 C7:1.5 F:3',
  },
  {
    id: 'tischrand', title: 'Tischrand-Walzer', free: 'eigene Melodie für diese Welt', bpm: 92, bar: 3, pickup: 0, feel: 'tanz', pattern: 'walzer',
    melody: "b'2 d''4 | b'2 g'4 | a' b' c'' | b'2. | e''2 d''4 | c''2 a'4 | b' a' g' | a'2. | b'2 d''4 | b'2 g'4 | e' fis' g' | c''2 b'4 | a'2 g'4 | fis' g' a' | g'2. | g'2 r4",
    chords: 'G:3 Em:3 D7:3 G:3 C:3 Am:3 G:3 D:3 G:3 Em:3 C:3 Am:3 Am:3 D7:3 G:6',
  },
  {
    id: 'nachtwache', title: 'Nachtwache', free: 'eigene Melodie für diese Welt', bpm: 54, bar: 4, pickup: 0, feel: 'nacht', pattern: 'sparsam',
    melody: "e'2 a'4 b' | c''2. b'8 a' | g'2 e' | a'1 | f'2 a'4 c'' | b'2. g'4 | e'2 gis'4 b' | a'1",
    chords: 'Am:4 F:4 C:4 Am:4 F:4 G:4 E:4 Am:4',
  },
  {
    id: 'stubenuhr', title: 'Stubenuhr', free: 'eigene Melodie für diese Welt', bpm: 60, bar: 3, pickup: 0, feel: 'nacht', pattern: 'sparsam',
    melody: "d''4 bes' f' | c'' a' f' | bes' g' es' | a'2 f'4 | g' bes' d'' | c''2 a'4 | bes'2. | bes'2 r4",
    chords: 'Bb:3 F:3 Eb:3 F:3 Gm:3 F7:3 Bb:6',
  },
  {
    id: 'fuchsgang', title: 'Fuchsgang', free: 'eigene Melodie für diese Welt', bpm: 78, bar: 3, pickup: 0, feel: 'nacht', pattern: 'sparsam',
    melody: "d'4 a'8 f'4 d'8 | e'4 g'8 bes'4. | a'8 g' f' e' f' g' | a'4. a | d'4 a'8 f'4 d'8 | g'4 bes'8 a'4. | g'8 f' e' cis'4 e'8 | d'2.",
    chords: 'Dm:3 C7:3 F:3 A:3 Dm:3 Gm:1.5 F:1.5 A7:3 Dm:3',
  },
];
/** Eigenes Lied des Laternenumzugs */
export const LANTERN_SONG = { bpm: 92, melody: "g'4 e'8 g' | a'4 g' | f'8 g' f' d' | e'2 | g'4 e'8 g' | c''4 a' | g'8 f' e' d' | c'2" };

export type Note = { at: number; dur: number; midi: number };
const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function parseNotes(s: string): { notes: Note[]; beats: number } {
  const notes: Note[] = [];
  let at = 0, dur = 1;
  for (const w of s.split(/[\s|]+/)) {
    if (!w) continue;
    const m = /^([a-gr])(isis|eses|is|es|s)?('*|,*)(\d+)?(\.*)$/.exec(w);
    if (!m) throw new Error(`Unlesbare Note „${w}“`);
    const [, n, acc = '', oct = '', d, dots = ''] = m;
    if (d) dur = (4 / Number(d)) * (2 - 0.5 ** dots.length);
    if (n !== 'r') notes.push({ at, dur, midi: 48 + STEP[n!]! + (acc.startsWith('is') ? acc.length / 2 : acc ? -Math.ceil(acc.length / 2) : 0) + (oct.startsWith("'") ? 12 : -12) * oct.length });
    at += dur;
  }
  return { notes, beats: at };
}
export type Chord = { at: number; dur: number; root: number; tones: number[] };
export function parseChords(s: string): { chords: Chord[]; beats: number } {
  const chords: Chord[] = [];
  let at = 0;
  for (const w of s.split(/\s+/)) {
    const m = /^([A-G])([#b])?(m)?(7)?:([\d.]+)$/.exec(w);
    if (!m) throw new Error(`Unlesbarer Akkord „${w}“`);
    const root = (STEP[m[1]!.toLowerCase()]! + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12, dur = Number(m[5]);
    chords.push({ at, dur, root, tones: [0, m[3] ? 3 : 4, 7, ...(m[4] ? [10] : [])].map((k) => (root + k) % 12) });
    at += dur;
  }
  return { chords, beats: at };
}

export type Part = 'melodie' | 'zweite' | 'füllung' | 'bass';
export type Event = Note & { part: Part; vel: number };
/** Setzt ein Stück aus. `full` 0…1 bestimmt, wie viel Begleitung mitspielt. */
export function arrange(p: Piece, full: number, key: number): { events: Event[]; beats: number } {
  const mel = parseNotes(p.melody), { chords } = parseChords(p.chords), ev: Event[] = [];
  const put = (at: number, dur: number, midi: number, part: Part, vel: number) => ev.push({ at, dur, midi: midi + key, part, vel });
  const chordAt = (t: number): Chord => chords.findLast((c) => c.at <= t + 1e-6) ?? chords[0]!;
  const onBar = (t: number): boolean => Math.abs(((((t - p.pickup) % p.bar) + p.bar) % p.bar)) < 1e-6;
  for (const n of mel.notes) {
    // Phrasen atmen: vier Takte an- und abschwellen
    const arc = Math.sin((((n.at - p.pickup) / (p.bar * 4) + 8) % 1) * Math.PI);
    put(n.at, n.dur, n.midi, 'melodie', 0.72 + 0.2 * arc + (onBar(n.at) ? 0.1 : 0));
    if (p.parts || full < 0.6 || n.dur < 0.5) continue;
    const c = chordAt(n.at);
    for (let m = n.midi - 3; m > n.midi - 10; m--) if (c.tones.includes(((m % 12) + 12) % 12)) { put(n.at, n.dur, m, 'zweite', 0.42); break; }
  }
  if (p.parts) {
    p.parts.forEach((s, i) => parseNotes(s).notes.forEach((n) => put(n.at, n.dur, n.midi, i === p.parts!.length - 1 ? 'bass' : 'füllung', 0.55)));
  } else if (full > 0.15) {
    const low = (pc: number) => 41 + ((pc - 41 + 120) % 12), mid = (pc: number) => 53 + ((pc - 53 + 120) % 12);
    let lastRoot = -1;
    for (let t = p.pickup, i = 0; t < mel.beats - 1e-6; t += 0.5, i++) {
      const c = chordAt(t), beat = (i / 2) % p.bar, fifth = c.tones[2]!, fresh = Math.abs(c.at - t) < 1e-6;
      const bass = (pc: number, dur: number, v = 0.6) => put(t, dur, low(pc), 'bass', v);
      const strum = (v: number, dur: number) => c.tones.slice(0, 3).forEach((k, j) => put(t + j * 0.018, dur, mid(k), 'füllung', v));
      if (p.pattern === 'walzer') {
        if (beat === 0) bass(c.root === lastRoot ? fifth : c.root, 1), (lastRoot = c.root === lastRoot ? -1 : c.root);
        else if (full > 0.4 && beat % 1 === 0) strum(0.26, 0.6);
      } else if (p.pattern === 'marsch') {
        if (beat % 2 === 0) bass(beat && !fresh ? fifth : c.root, 1);
        else if (full > 0.4 && beat % 1 === 0) strum(0.26, 0.6);
      } else if (p.pattern === 'wiege') {
        const k = i % 3;
        if (k === 0) bass(c.root, 1.5, i % 6 ? 0.42 : 0.58);
        else if (full > 0.4) put(t, 1, mid(c.tones[k === 1 ? 2 : 1]!), 'füllung', 0.34);
      } else if (p.pattern === 'bordun') {
        if (beat === 0) bass(chords[0]!.root, p.bar, 0.5), put(t, p.bar, mid(chords[0]!.tones[2]!), 'füllung', 0.3);
      } else if (fresh || beat === 0) {
        const left = Math.min(c.at + c.dur - t, p.bar);
        bass(c.root, left, 0.52);
        if (full > 0.4 && left >= 1) c.tones.slice(1, 3).forEach((k, j) => put(t + (left >= 2 ? 0.5 + j * 0.5 : 0), left * 0.8, mid(k), 'füllung', 0.3));
      }
    }
  }
  ev.sort((a, b) => a.at - b.at);
  return { events: ev, beats: mel.beats };
}
