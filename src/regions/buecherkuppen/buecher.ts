import * as THREE from 'three';
import { makeRng, type Rng } from '../../core/math.ts';
import type { Geo, Opt } from '../../view/geo.ts';
import type { Model, V3 } from '../model.ts';
import { fadenschild } from '../faden.ts';
import { druck, praege, titel } from './schrift.ts';

/**
 * Baukasten der Bücherkuppen: liegende Bücher als Felswände, Treppen und Fundamente, für alle Areale der Region.
 *
 * Ein liegendes Buch misst `w` am Rücken (entlang x), `h` in der Dicke und `d` in der Tiefe, Fuß bei y = 0. Der Rücken
 * wölbt sich nach +z über die Grundfläche hinaus, höchstens um `woelbung`. Mit ry = π zeigt es den Vorderschnitt.
 * Üblicher Weg: `stapel` legt Bücher, `terrasse` macht daraus ein `Model`, `oben` liefert die begehbare Höhe.
 */
export type Buch = {
  readonly w: number; readonly h: number; readonly d: number; readonly farbe: number;
  readonly titel?: string; /** kleine Zeile: Band, Verfasser, Warnung */ readonly zusatz?: string;
  /** Mitte und Breite des Titelfelds, wenn etwas vor dem Rücken steht oder hängt */ readonly platz?: { readonly x: number; readonly breite: number };
  /** Farbe der Prägung */ readonly gold?: number; /** aufgeklebtes Titelschild */ readonly schild?: number;
  /** Farbe des Buchblocks */ readonly schnitt?: number; /** erhabene Bünde auf dem Rücken */ readonly buende?: number;
  /** Lederecken in Zweitfarbe */ readonly ecken?: number; /** 0 neu … 1 viel gelesen */ readonly alt?: number;
  /** Lesezeichen, das vorn aus den Seiten hängt */ readonly zeichen?: { readonly farbe: number; readonly x: number; readonly lang: number };
};
export type Lage = Buch & { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };

/** Gedeckte Einbandfarben. Blau fehlt mit Absicht: Es gehört dem Papier und dem Lesebändchen. */
export const EINBAND = { weinrot: 0x7d2b30, tanne: 0x2f5240, ocker: 0x9c7433, leder: 0x70462a, pflaume: 0x5b3654, petrol: 0x2d5c60, grau: 0x77766f, sand: 0xcdb98d, rost: 0x8f4a30, tinte: 0x33343f } as const;
export const GOLD = 0xe2b75a, SEITEN = 0xefe4c8, PAPPE = 0xb9a583;

/** Alle Titel der Region. Jeder kommt höchstens einmal vor, die Areale teilen sie unter sich auf. */
export const TITEL = {
  /** Die großen Stapel im Hintergrund, Reihenfolge wie `books` in world/table/shapes.ts */
  landschaft: [
    'Alles über Weniges, Band 1', 'Alles über Weniges, Band 2', 'Berge versetzen für Anfänger', 'Der lange Weg zum Kühlschrank', 'Katzen, sachlich betrachtet',
    'Pünktlichkeit, erscheint später', 'Ganz oben ist auch nur Dach', 'Schwere Kost, leicht verstaubt', 'Das Ungeheuer unter dem Regal', 'Zugfahrten ohne Zug',
    'Hut ab: Mützen der Welt', 'Warten, illustriert', 'Kurze Pausen, lang erklärt', 'Der Mond und andere Lampen', 'Tapeten, die Geschichte schrieben',
    'Kuchen: ein Rückblick', 'Schafe zählen, mit Lösungen', 'Fast fertig', 'Große Taten, kleine Schuhe', 'Schlüssel, die nirgends passen',
    'Im Schatten der Teekanne', 'Hinter dem Sofa: ein Reisebericht', 'Fenster, von innen und außen', 'Socke sucht Socke', 'Übersehenes, gut sichtbar',
    'Bitte nicht als Treppe benutzen',
  ],
  papiermuehle: [
    'Geduld, Band 2 von 1', 'Bäume leicht gemacht', 'Nebel, reich bebildert', 'Kurz und bündig: 900 Seiten', 'Schnee von gestern, Ausgabe von heute', 'Das Buch darüber', 'Das Buch darunter',
    'Wie man Enten siezt', 'Löffel und ihre Feinde', 'Leitern, von unten betrachtet', 'Kekse: Theorie und Krümel', 'Band 4', 'Wo ist Band 4?', 'Moos, schnell erzählt', 'Suppen, die es fast gab',
    'Rückwärts einparken mit Pferd', 'Gähnen für Fortgeschrittene', 'Berühmte Umwege', 'Der dritte Knopf von oben', 'Bitte nicht wackeln', 'Winterschlaf für Eilige', 'Regen zum Mitnehmen',
  ],
  /** Hochstapel unter der Fliegerrampe */
  hochstapel: [
    'Luft nach oben', 'Hochstapeln für Bescheidene', 'Wolken, alphabetisch', 'Fallschirme aus Versehen', 'Höhenangst, Band 1: Der Teppich', 'Wind, bitte wenden', 'Das dünnste Buch der Welt', 'Treppen, die nur abwärts führen',
    'Aussicht mit Nachsicht', 'Verlaufen in zwölf Lektionen',
  ],
  druckerei: [
    'Druckfehler und wie man sie fidnet', 'Schlagzeilen ohne Schläge', 'Die Gurke in der Diplomatie', 'Gerüchte, zweite, größere Auflage', 'Was noch zu sagen wäre, Band 11', 'Socken, paarweise betrachtet', 'Pinguine im Außendienst',
    'Kleingedrucktes in Großdruck', 'Gestern war morgen noch übermorgen', 'Interviews mit Türen', 'Tee ziehen lassen: ein Thriller', 'Wetter, das keiner bestellt hat', 'Vom Umgang mit Henkeln', 'Die halbe Wahrheit, Teil 1',
  ],
  bibliothek: [
    'Schweigen, ungekürzt', 'Register der fehlenden Seiten', 'Fußnoten ohne Text', 'Falten, nicht werfen', 'Inhaltsverzeichnis, Band 3', 'Das große Buch der kleinen Pausen', 'Handbuch der Fußmatten', 'Stühle: ein Sitzbericht', 'Flüstern in fünf Lautstärken',
    'Knoten lösen in 900 Schritten', 'Der Staub und seine Freunde', 'Leise umblättern, laut erklärt', 'Eselsohren richtig pflegen', 'Lexikon von A bis C', 'Ungelesenes, neu geordnet', 'Ende gut, Anfang fehlt',
  ],
} as const;

/* ------------------------------------------------------------- Körper */
const cache = new Map<string, THREE.BufferGeometry>();
export function einmal(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let q = cache.get(key);
  if (!q) {
    q = make();
    if (q.index) q = q.toNonIndexed();
    cache.set(key, q);
  }
  return q;
}
const DRY: Opt = { snow: 0 };
/** Rücken: in der Mitte flach, damit Titel aufliegen, an den Kanten rund. Einheit w × h × Wölbung. */
const PROFIL = [-0.5, -0.42, -0.28, 0.28, 0.42, 0.5].map((y) => {
  const u = Math.abs(2 * y), s = 4 * u ** 3 * Math.sign(y);
  return { y, z: 1 - u ** 4, ny: s * 0.35, nz: 1 };
});
const ruecken = (ends: boolean): THREE.BufferGeometry => einmal(`ruecken${ends}`, () => {
  const pos: number[] = [], nor: number[] = [];
  const v = (x: number, i: number, end = 0) => {
    const p = PROFIL[i]!;
    pos.push(x, p.y, p.z);
    if (end) nor.push(end, 0, 0);
    else nor.push(0, p.ny, p.nz);
  };
  const n = PROFIL.length;
  for (let i = 1; i < n; i++) { v(-0.5, i - 1); v(0.5, i - 1); v(0.5, i); v(-0.5, i - 1); v(0.5, i); v(-0.5, i); }
  if (ends) for (let i = 2; i < n; i++) { v(0.5, 0, 1); v(0.5, i, 1); v(0.5, i - 1, 1); v(-0.5, 0, -1); v(-0.5, i - 1, -1); v(-0.5, i, -1); }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return b;
});
/** Dreieckiges Eck, rechter Winkel bei (0, 0), Schenkel nach +x und +z, Höhe 1 */
const eck = (): THREE.BufferGeometry => einmal('eck', () => new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1, 0], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 1, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 1, 0));
const flach = (): THREE.BufferGeometry => einmal('flach', () => new THREE.PlaneGeometry(1, 1));
/** Aufgedrucktes Rechteck, Mitte im Ursprung, Schauseite +z vor der Drehung */
export const feld = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void => { g.add(flach(), x, y, z, w, h, 1, color, { snow: 0, ...o }); };
const mix = (a: number, b: number, t: number): number => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/* --------------------------------------------------------------- Buch */
const deckel = (h: number): number => Math.min(0.2, h * 0.12);
export const woelbung = (h: number): number => Math.min(0.42, h * 0.2);

/** Einband, Rücken und Buchblock: trägt die Silhouette, rund 60 Dreiecke. */
export function buchForm(g: Geo, b: Buch): void {
  const t = deckel(b.h);
  for (const y of [0, b.h - t]) g.box(b.w, t, b.d, 0, y, 0, b.farbe);
  // Sehr flache Bücher (oberster Absatz eines Laufs) brauchen einen schmaleren Block, sonst stülpt er sich um.
  const tief = Math.max(b.d - 0.24, b.d / 2);
  g.box(b.w - 0.44, b.h - 2 * t, tief, 0, t, b.d / 2 - 0.02 - tief / 2, b.schnitt ?? SEITEN, DRY);
  g.add(ruecken(true), 0, b.h / 2, b.d / 2 - 0.01, b.w, b.h, woelbung(b.h), b.farbe, { snow: 0.6 });
}
/** Wo der Titel steht und in welcher Farbe */
function titelfeld(b: Buch) {
  const rand = b.w * 0.5 - 0.35, frei = b.w - 2 * (rand > 2 ? 0.9 + (b.buende ?? 0) * 0.62 : 0.5);
  return { mx: b.platz?.x ?? 0, breit: b.platz?.breite ?? frei, front: b.d / 2 - 0.01 + woelbung(b.h) + (b.schild === undefined ? 0.022 : 0.036), farbe: b.schild === undefined ? (b.gold ?? GOLD) : 0x2a211c };
}
/** Titel und kleine Zeile, für `schrift` */
export function buchTitel(g: Geo, b: Buch): void {
  if (!b.titel) return;
  const { mx, breit, front, farbe } = titelfeld(b), breite = breit * 0.94;
  titel(g, b.titel, mx, b.h * (b.zusatz ? 0.61 : 0.5), front, farbe, { breite, hoehe: b.h * (b.zusatz ? 0.44 : 0.56) });
  if (b.zusatz) druck(g, b.zusatz, mx, b.h * 0.2, front, farbe, { groesse: b.h * 0.13, breite: breite * 0.8 });
}
/** Titelschild, Bünde, Prägung, Seiten, Kapitalband und Abnutzung */
export function buchDetail(g: Geo, b: Buch): void {
  const t = deckel(b.h), z = b.d / 2 - 0.01, k = woelbung(b.h), gold = b.gold ?? GOLD, alt = b.alt ?? 0.4, block = b.h - 2 * t;
  const streif = (x: number, w: number, dick: number, c: number) => g.add(ruecken(false), x, b.h / 2, z + dick, w, b.h - 0.05, k, c, DRY);
  // Bünde oder Goldlinien, außen beginnend
  const n = b.buende ?? 0, rand = b.w * 0.5 - 0.35;
  for (const s of [-1, 1]) {
    streif(s * rand, 0.07, 0.02, gold);
    streif(s * (rand - 0.16), 0.04, 0.02, gold);
    for (let i = 0; i < n; i++) if (!b.platz || Math.abs(s * (rand - 0.62 - i * 0.62) - b.platz.x) > b.platz.breite / 2 + 0.2) streif(s * (rand - 0.62 - i * 0.62), 0.2, 0.07, mix(b.farbe, 0x000000, 0.14));
    // Abgestoßenes Kapital: die Pappe schaut durch
    if (alt > 0.15) streif(s * (b.w / 2 - 0.05), 0.11, 0.012, mix(b.farbe, PAPPE, 0.4 + 0.5 * alt));
  }
  if (b.titel) {
    const { mx, breit: feldB } = titelfeld(b);
    if (b.schild !== undefined) {
      g.box(feldB, b.h * 0.8, k * 0.5, mx, b.h * 0.1, z + k * 0.75 + 0.02, b.schild, DRY);
      for (const s of [-1, 1]) feld(g, feldB - 0.16, 0.035, mx, b.h * (0.5 + s * 0.36), z + k + 0.035, gold);
    }
  } else if (b.w > 3) {
    // Ohne Titel wenigstens eine Raute
    feld(g, b.h * 0.28, b.h * 0.28, 0, b.h / 2, z + k + 0.02, gold, { rz: Math.PI / 4 });
    feld(g, b.h * 0.18, b.h * 0.18, 0, b.h / 2, z + k + 0.035, b.farbe, { rz: Math.PI / 4 });
  }
  // Seiten im Schnitt
  const lagen = Math.max(2, Math.round(block / 0.17)), rnd = makeRng(Math.round(b.w * 1000 + b.h * 77777 + b.d * 13)), blatt = b.schnitt ?? SEITEN;
  for (let i = 0; i < lagen; i++) {
    const y = t + ((i + 0.3 + rnd() * 0.4) / lagen) * block, dick = 0.02 + rnd() * 0.035, c = mix(blatt, 0x6a5437, 0.16 + rnd() * 0.26);
    for (const s of [-1, 1]) feld(g, b.d - 0.26, dick, s * (b.w / 2 - 0.205), y, 0.1, c, { ry: (s * Math.PI) / 2 });
    feld(g, b.w - 0.46, dick, 0, y, -b.d / 2 + 0.205, c, { ry: Math.PI });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.1, block / 4 - 0.02, 0.13, s * (b.w / 2 - 0.2), t + (i * block) / 4, b.d / 2 - 0.12, i % 2 ? 0xc8a24a : 0xe9dcc0, DRY);
  // Falz auf dem Deckel, Ecken
  // Nur oben: Unter dem Buch läge er in der Ebene des Falzes darunter.
  feld(g, b.w - 0.1, 0.1, 0, b.h + 0.012, b.d / 2 - 0.36, mix(b.farbe, 0, 0.25), { rx: -Math.PI / 2, snow: 1 });
  for (const s of [-1, 1]) for (const f of [-1, 1]) for (const y of [0, b.h - t]) {
    const leder = b.ecken !== undefined && f < 0;
    if (!leder && rnd() > alt + 0.25) continue;
    const l = leder ? Math.min(1.1, b.d * 0.2) : 0.2 + rnd() * 0.4 * (0.4 + alt), m = leder ? l : l * (0.6 + rnd() * 0.7), e = 0.014;
    // Das Eck zeigt nach innen; Viertelwenden ordnen die Schenkel zu.
    const ry = s < 0 ? (f < 0 ? 0 : Math.PI / 2) : f < 0 ? -Math.PI / 2 : Math.PI;
    // Im Stapel dürfen sie sich nicht mit denen des Nachbarbuchs überschneiden: unten 5 mm höher, oben knapp 4 mm über dem Deckel.
    const von = y === 0 ? 0.005 : y - e, bis = y === 0 ? t + e : b.h + 0.0038;
    g.add(eck(), s * (b.w / 2 + e), von, f * (b.d / 2 + (f < 0 ? e : -0.025)), l, bis - von, m, leder ? b.ecken! : mix(b.farbe, PAPPE, 0.75), { ry, snow: 1 });
  }
  if (b.zeichen) lesezeichen(g, b.zeichen.x, b.h * 0.5, b.d / 2 + k, b.zeichen.lang, b.zeichen.farbe);
}
/** Stoffband, das vorn über den Rücken hängt und mit Schwalbenschwanz endet. y ist der Austritt. */
export function lesezeichen(g: Geo, x: number, y: number, z: number, lang: number, farbe: number, w = 0.42): void {
  const n = 8, l = lang / n, vor = (i: number) => 0.09 + 0.045 * Math.sin(i * 1.1);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const dz = vor(i) - vor(i + 1);
    feld(g, w, Math.hypot(l, dz) + 0.004, x, y - (i + 0.5) * l, z + (vor(i) + vor(i + 1)) / 2, i % 2 ? farbe : mix(farbe, 0xffffff, 0.06), { ry: s > 0 ? 0 : Math.PI, rx: s * Math.atan2(dz, l) });
  }
  for (const s of [-1, 1]) g.box(w * 0.46, w * 0.6, 0.02, x + s * w * 0.24, y - lang - w * 0.5, z + vor(n), farbe, { snow: 0, rz: s * 0.3 });
}

/* ------------------------------------------------------------- Stapel */
export type StapelPlan = {
  readonly seed: number; readonly x: number; readonly z: number; readonly y?: number; readonly ry?: number;
  /** Grundfläche, die kein Buch verlässt (nur die Rückenwölbung ragt nach +z hinaus) */
  readonly w: number; readonly d: number;
  /** Genaue Höhe des Stapels: Auf ihr stehen später Leute. */
  readonly h: number;
  /** Mittlere Dicke eines Buchs */
  readonly dick?: number; /** von unten nach oben; Lücken bleiben ohne Titel */ readonly titel?: readonly (string | undefined)[];
  /** Titelfeld für alle Bücher des Stapels; bei zweien wechseln sie sich ab */ readonly platz?: readonly NonNullable<Buch['platz']>[]; readonly farben?: readonly number[];
};
/** Legt einen Stapel von unten nach oben. Das oberste Buch füllt die ganze Grundfläche, damit die Kante verlässlich ist. */
export function stapel(p: StapelPlan): Lage[] {
  const r: Rng = makeRng(p.seed), n = Math.max(1, Math.round(p.h / (p.dick ?? 2.2))), farben = p.farben ?? Object.values(EINBAND);
  const teile = Array.from({ length: n }, () => r.range(0.7, 1.35)), summe = teile.reduce((a, b) => a + b, 0), out: Lage[] = [];
  const base = p.ry ?? 0, c = Math.cos(base), s = Math.sin(base);
  let y = p.y ?? 0, letzte = -1;
  teile.forEach((q, i) => {
    const h = (q / summe) * p.h, top = i === n - 1, eng = top ? 0 : r.range(0.1, 0.9), tief = top ? 0 : r.range(0, 0.5);
    // Die Drehung bleibt so klein, dass die Ecken im Grundriss liegen.
    const dreh = top ? 0 : r.range(-1, 1) * Math.min(0.025, (eng * 0.4) / p.d, (tief * 0.6) / p.w), dx = r.range(-0.25, 0.25) * eng, dz = -tief * 0.2;
    let f = r.int(farben.length);
    if (f === letzte) f = (f + 1) % farben.length;
    letzte = f;
    const farbe = farben[f]!, hell = farbe === EINBAND.sand, schild = !hell && r() < 0.3, titel = p.titel?.[i];
    out.push({
      w: p.w - eng, h, d: p.d - tief, farbe, x: p.x + dx * c + dz * s, y, z: p.z - dx * s + dz * c, ry: base + dreh, buende: h > 1.4 ? r.int(4) : 0, alt: r(), schnitt: r.pick([SEITEN, SEITEN, 0xe3d2ab, 0xf3ecd9, 0xd0aa88]),
      ...(titel ? { titel } : {}), ...(p.platz ? { platz: p.platz[i % p.platz.length]! } : {}), ...(schild ? { schild: r.pick([0xeadbb8, 0xd9c391]) } : {}), ...(hell ? { gold: 0x6b2a28 } : {}), ...(r() < 0.4 ? { ecken: farben[(f + 3) % farben.length]! } : {}),
    });
    y += h;
  });
  return out;
}
/**
 * Treppe aus Broschüren. (x, z) ist die Mitte der Hinterkante oben, von dort führt sie in Richtung `ry` hinab (0 = +z).
 * `auftritt` 0,55 ist bequem, 0,36 steil; `podest` verlängert die oberste Stufe.
 */
export function treppe(seed: number, x: number, z: number, w: number, h: number, ry = 0, y = 0, auftritt = 0.55, podest = 0): Lage[] {
  const n = Math.ceil(h / 0.34), r = makeRng(seed), farben = [EINBAND.rost, EINBAND.sand, EINBAND.petrol, EINBAND.ocker, EINBAND.grau];
  return Array.from({ length: n }, (_, i) => {
    const d = (n - i) * auftritt + podest, m = d / 2;
    return { w: w - r() * 0.12, h: h / n, d, farbe: farben[(i + seed) % farben.length]!, x: x + Math.sin(ry) * m, y: y + (i * h) / n, z: z + Math.cos(ry) * m, ry, alt: 0.8 };
  });
}
/**
 * Steiler Lauf in drei Absätzen: Dicke Bücher tragen, nur die Stufen selbst sind Broschüren. Sonst flimmert die Seitenwand vor
 * lauter Kanten. (x, z) wie bei `treppe`.
 */
export function lauf(seed: number, x: number, z: number, y: number, ry: number, { h: ganz, b, auf, podest }: { readonly h: number; readonly b: number; readonly auf: number; readonly podest: number }): { readonly block: Lage[]; readonly stufen: Lage[] } {
  const block: Lage[] = [], stufen: Lage[] = [], h = ganz / 3, n = Math.ceil(h / 0.34), farben = [EINBAND.leder, EINBAND.grau, EINBAND.weinrot, EINBAND.petrol];
  for (let k = 0; k < 3; k++) {
    const vorn = n * (2 - k) * auf + podest, d = vorn - woelbung(h), s = Math.sin(ry), c = Math.cos(ry);
    block.push({ w: b, h, d, farbe: farben[(seed + k) % 4]!, x: x + (s * d) / 2, y: y + k * h, z: z + (c * d) / 2, ry, alt: 0.6 });
    stufen.push(...treppe(seed + k, x + s * vorn, z + c * vorn, b, h, ry, y + k * h, auf));
  }
  return { block, stufen };
}
/**
 * Oberkante des höchsten Buchs an einer Stelle, sonst `sonst`. Für begehbare Flächen (`Deck`) mit `rand` 0. Für die Höhenkarte
 * `rand` 0,6 nehmen: Dann hat jede Wand die Höhe des Absatzes davor, und Lampen beleuchten sie von unten gleichmäßig.
 */
export function oben(lagen: readonly Lage[], x: number, z: number, sonst = 0, rand = 0): number {
  let y = sonst;
  for (const b of lagen) {
    const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x - b.x, dz = z - b.z;
    if (Math.abs(dx * c - dz * s) <= b.w / 2 - rand && Math.abs(dx * s + dz * c) <= b.d / 2 - rand) y = Math.max(y, b.y + b.h);
  }
  return y;
}
export const zeichne = (g: Geo, lagen: readonly Lage[], teil: (g: Geo, b: Buch) => void): void => { for (const b of lagen) g.at(b.x, b.y, b.z, b.ry, () => teil(g, b)); };
/** So viele Bücher ergeben ein Häppchen Nahdetail. */
const HAPPEN = 24;
/** Stapel als fertiges Bauwerk. `dazu` ergänzt eigene Formen, Lampen oder Teile. `nah` ist `detail` in Häppchen, die beim Heranfahren nicht ruckeln. */
export function terrasse<S = void>(name: string, lagen: readonly Lage[], dazu: Partial<Model<S>> = {}): Model<S> & { readonly nah: readonly ((g: Geo) => void)[] } {
  const e = lagen.flatMap((b) => [-1, 1].flatMap((i) => [-1, 1].map((k) => {
    const dx = (i * b.w) / 2, dz = k > 0 ? b.d / 2 + woelbung(b.h) : -b.d / 2, c = Math.cos(b.ry), s = Math.sin(b.ry);
    return [b.x + dx * c + dz * s, b.z - dx * s + dz * c] as const;
  })));
  const nah = Array.from({ length: Math.ceil(lagen.length / HAPPEN) }, (_, i) => (g: Geo) => zeichne(g, lagen.slice(i * HAPPEN, (i + 1) * HAPPEN), buchDetail));
  if (dazu.detail) nah.push(dazu.detail);
  return {
    parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [],
    area: { x0: Math.min(...e.map((q) => q[0])), x1: Math.max(...e.map((q) => q[0])), z0: Math.min(...e.map((q) => q[1])), z1: Math.max(...e.map((q) => q[1])), top: Math.max(...lagen.map((b) => b.y + b.h)) },
    ...dazu, name, nah,
    base: (g) => { zeichne(g, lagen, buchForm); dazu.base?.(g); },
    schrift: (g) => { zeichne(g, lagen, buchTitel); dazu.schrift?.(g); },
    detail: (g) => { for (const n of nah) n(g); },
  };
}

/* ------------------------------------------------- Was sonst herumliegt */
const kegel = (k: number): THREE.BufferGeometry => einmal(`kegel${k}`, () => new THREE.CylinderGeometry(k, 1, 1, 6).rotateX(Math.PI / 2));
/** Bleistift von a nach b, Spitze bei b. Dient als Pfosten, Geländer, Speiche. */
export function bleistift(g: Geo, a: V3, b: V3, r: number, farbe: number, o: Opt & { spitze?: boolean } = {}): void {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, l = Math.hypot(...d), turn: Opt = { ...DRY, ...o, ry: Math.atan2(d[0], d[2]), rx: -Math.asin(d[1] / l) };
  const at = (t: number): V3 => [a[0] + (d[0] * t) / l, a[1] + (d[1] * t) / l, a[2] + (d[2] * t) / l];
  if (o.spitze === false) { g.beam(a, b, r, farbe, { ...DRY, ...o }); return; }
  const holz = r * 2.6, mine = r * 1.1, schaft = Math.max(0.01, l - holz - mine);
  g.beam(a, at(schaft), r, farbe, { ...DRY, ...o });
  g.add(kegel(0.32), ...at(schaft + holz / 2), r, r, holz, 0xe3bd84, turn);
  g.add(kegel(0.1), ...at(schaft + holz + mine / 2), r * 0.32, r * 0.32, mine, 0x2b2b30, turn);
}
/** Geländer aus Bleistiften mit Garn, entlang der Punkte. Spitzen zeigen nach oben, stehen aber unter Aufsicht. */
export function gelaender(g: Geo, pts: readonly V3[], farbe: number = EINBAND.tanne, abstand = 1.5): void {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / abstand));
    const at = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
    for (let k = i > 1 ? 1 : 0; k <= n; k++) bleistift(g, at(k / n, 0), at(k / n, 1), 0.05, farbe);
    for (let k = 0; k < n; k++) for (const y of [0.42, 0.72]) {
      g.beam(at(k / n, y), at((k + 0.5) / n, y - 0.06), 0.017, 0xe9dcc0, DRY);
      g.beam(at((k + 0.5) / n, y - 0.06), at((k + 1) / n, y), 0.017, 0xe9dcc0, DRY);
    }
  }
}
/** Klemmleselampe an der Kante eines Buchs; sie beugt sich nach +z und beleuchtet den Titel darunter. Lampe dazu: `leselicht`. */
export function leselampe(g: Geo, x: number, y: number, z: number, farbe: number = EINBAND.tanne): void {
  g.box(0.5, 0.16, 0.6, x, y, z - 0.25, 0x3b3f46, DRY);
  const p: V3[] = [[x, y + 0.1, z - 0.3], [x, y + 1.3, z - 0.4], [x, y + 1.9, z + 0.3], [x, y + 1.8, z + 1]];
  for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.05, 0x3b3f46, DRY);
  for (const q of [p[1]!, p[2]!]) g.ball(0.09, ...q, GOLD, DRY, 7);
  g.cyl(0.13, 0.42, 0.42, x, y + 1.36, z + 1.08, farbe, { rx: 0.35, snow: 0.7 }, 12);
  g.ball(0.17, x, y + 1.36, z + 1.05, 0xffe2a8, { glow: 2.8, snow: 0 }, 8);
}
export const leselicht = (x: number, y: number, z: number) => ({ x, y: y + 1.3, z: z + 1.4, r: 5.5, color: 0xffc47a, power: 0.75 });
/** Der rote Faden: ein Endchen Nähgarn mit Papierschild. Sein Wort setzt `fadenwort` mit denselben Maßen. */
export function fadenende(g: Geo, x: number, y: number, z: number): void {
  const p: V3[] = [[x, y, z], [x + 0.1, y - 0.14, z + 0.05], [x + 0.03, y - 0.3, z + 0.08], [x + 0.1, y - 0.44, z + 0.07]];
  for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.018, 0xc8302a, DRY);
  g.box(0.5, 0.26, 0.012, x + 0.1, y - 0.7, z + 0.07, 0xf5ecd8, DRY);
}
export const fadenwort = (g: Geo, x: number, y: number, z: number, nr: number): void => praege(g, fadenschild(nr)(), x + 0.1, y - 0.57, z + 0.085, 0x35506b, { groesse: 0.13, breite: 0.42 });
