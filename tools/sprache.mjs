#!/usr/bin/env node
/**
 * Prüft die Übersetzung: liest deutsche Texte aus dem Quelltext und vergleicht sie mit den Wörterbüchern (`en.ts`, `*.en.ts`).
 *
 *   node tools/browser.mjs node tools/sprache.mjs             Übersicht je Ordner und alle Fehler
 *   node tools/browser.mjs node tools/sprache.mjs src/sim     dazu jeder fehlende und verwaiste Text darunter
 *
 * Der Auszug rät, was Text ist und was Technik. Was er übersieht, findet test/sprache-lauf*.test.ts. Regeln: docs/sprache.md.
 */
import { globSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseAst } from 'vite';
import { sucher } from '../src/sprache/index.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/**
 * Hier fehlt das Englische noch, oder das Freischalten steht aus: Solange eine Zeile bleibt, ist der Umschalter verborgen. Fehlendes und Verwaistes wird nur gezählt, es macht nichts rot. Ist ein Ordner übersetzt, streicht
 * der Koordinator seine Zeile. `src/*.ts` meint nur die Dateien direkt in `src`. Neue Ordner daneben sind von Anfang an streng.
 */
export const OFFEN = [];
const ordner = (datei) => datei.slice(0, datei.lastIndexOf('/'));
const unter = (datei, stelle) => (stelle.endsWith('/*.ts') ? ordner(datei) === stelle.slice(0, -5) : datei === stelle || datei.startsWith(`${stelle}/`));

/* ---------------------------------------------------------------- Auszug */
/** Felder, deren Inhalt man liest, auch wenn er klein geschrieben und nur ein Wort ist */
const TEXTFELD = new Set(['note', 'notes', 'text', 'title', 'verb', 'word', 'job', 'done', 'there', 'go', 'label', 'ad', 'role', 'now', 'placeholder', 'aria-label', 'aria-valuetext', 'says']);
/** Felder für Kennungen, Farben und Formen */
const TECHNIK = new Set(['sign', 'pic', 'icon', 'person', 'id', 'kind', 'visit', 'at', 'node', 'home', 'key', 'class', 'font', 'type', 'pose', 'hold', 'place', 'event', 'shot', 'weather', 'style', 'shell', 'stuff', 'about', 'who', 'd', 'viewBox', 'points', 'transform', 'bg', 'fg', 'border', 'vertexShader', 'fragmentShader', 'href', 'licenceUrl', 'source', 'halt', 'from', 'to']);
/** In `h(…)` nie zu lesen, anders als etwa der Beruf in `role` einer Figur */
const ATTRIBUT = new Set(['class', 'role', 'type', 'rel', 'id', 'for', 'target', 'autocomplete']);
const TYP = /^TS(Type|Interface|Literal|Union|Array|Tuple|Mapped|Indexed|Function|Conditional|Enum)/;
const LÜCKE = /\{\d+\}/g;

function istTechnik(s, klar, feld, vorlage) {
  return (TECHNIK.has(feld) && !/\p{Lu}.*[ .]|\p{L} \p{L}/u.test(s))
    || /^(setAttribute|getAttribute|addEventListener|createElement|createElementNS|replace|set|matchMedia|setProperty|matches|closest|querySelector|querySelectorAll)\(\)$/.test(feld)
    // Pfade und Kennungen, aber nicht „Häkel-Hanne“
    || (/^[a-z0-9äöüß]+([/:_.#-][\wäöüß{}-]*)+$/i.test(s) && !/^\p{Lu}\p{Ll}+-\p{Lu}\p{Ll}+$/u.test(s))
    // Aufrufe in Shadern: „grundfarbe(p, tiefe)“. Im Deutschen steht vor der Klammer ein Leerzeichen.
    || /^[a-z]\w*\([^()]*\)$/.test(s)
    || /^(?=.*X)(?=.*Y)(?=.*Z)[XYZ]{3}$/.test(s) // Drehreihenfolge von three.js
    // Stile, Zeichnungen, Shader
    || (!vorlage && /[{};]\s*$/.test(s)) || /^\s*(#|\.|<|M\d)|gl_|vec[234]|sans-serif|serif|translate|\brgb|\d+px|http/.test(klar) || /\n\s*(\/\/|#(ifn?def|else|endif)|float|if|uniform)|^\s*(uniform|varying) \w+ |&&|\bsmoothstep\(/.test(s);
}

/** Alle Texte einer Datei. `sicher: false` heißt: kann Text sein, zählt aber nicht als fehlend. */
export function auszug(quelle, datei) {
  const out = [], ton = datei.startsWith('src/audio/');
  let bis = 0, nr = 1;
  /** Fundstellen kommen fast immer der Reihe nach, also ab der letzten weiterzählen. */
  const zeile = (n) => {
    if (n < bis) (bis = 0), (nr = 1);
    for (let i = quelle.indexOf('\n', bis); i >= 0 && i < n; i = quelle.indexOf('\n', i + 1)) nr++;
    bis = n;
    return nr;
  };
  const text = (n, feld, schild) => {
    if (feld === null) return;
    const vorlage = n.type === 'TemplateLiteral';
    if (!vorlage && !(n.type === 'Literal' && typeof n.value === 'string')) return;
    const s = vorlage ? n.quasis.map((q) => q.value.cooked).reduce((a, q, i) => `${a}{${i - 1}}${q}`) : n.value, klar = s.replace(LÜCKE, '');
    const füge = (sicher) => out.push({ datei, zeile: zeile(n.start), text: s, sicher, schild });
    // Vorlagen fast ohne festen Text („{0}: {1}“) kann man übersetzen, muss es aber selten.
    if (!/\p{L}{2}/u.test(klar)) return void (vorlage && n.expressions.length && /[ „“]/.test(s) && füge(false));
    const satz = /\p{L}+[ ,.!?…]+.*\p{L}|\p{L}[.!?…“]$/u.test(klar), wort = /^\p{Lu}[\p{L}ß]+/u.test(klar.trim());
    // „{0} ist {1}“
    const bindet = vorlage && /\} \p{L}{2,} \{/u.test(s);
    if (!istTechnik(s, klar, feld, vorlage)) füge(satz || wort || bindet || TEXTFELD.has(feld));
  };
  /** `feld` null: hier steht nichts zu lesen */
  const besuche = (n, feld, schild) => {
    if (!n) return;
    if (Array.isArray(n)) {
      for (const q of n) besuche(q, feld, schild);
      return;
    }
    if (typeof n.type !== 'string' || n.type === 'Identifier' || typeof n.value === 'number') return;
    if (TYP.test(n.type) || n.type.startsWith('Import') || n.type === 'ExportAllDeclaration' || n.type === 'ThrowStatement') return;
    if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) return; // Vergleich
    if (n.type === 'SwitchCase') return besuche(n.consequent, feld, schild);
    // Titel, Urheber und Lizenz einer Aufnahme bleiben, wie sie sind.
    if (ton && n.type === 'Property' && ['title', 'author', 'licence', 'credit'].includes(n.key.name)) return;
    let f = feld, brett = schild;
    if (n.type === 'Property') f = feld === null || (feld === 'h()' && ATTRIBUT.has(n.key.name ?? n.key.value)) ? null : (n.key.name ?? n.key.value);
    else if (n.type === 'VariableDeclarator' && n.id.name) f = n.id.name;
    else if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression') f = n.left.property.name;
    // Auch in `done: new Set(['kragenknopf'])` gehört der Inhalt zum Aufruf, nicht mehr zum Feld.
    else if (n.type === 'CallExpression' || n.type === 'NewExpression') f = `${n.callee.property?.name ?? n.callee.name ?? ''}()`;
    else if (n.type === 'ObjectExpression') brett = ['text', 'w', 'h'].every((k) => n.properties.some((p) => p.key?.name === k));
    text(n, f, brett && f === 'text');
    for (const k in n) if (k !== 'type' && k !== 'key' && k !== 'typeAnnotation' && k !== 'callee' && typeof n[k] === 'object') besuche(n[k], f, brett);
    if (n.type === 'CallExpression') besuche(n.callee, feld, schild);
  };
  besuche(parseAst(quelle, { lang: 'ts' }).body, '', false);
  return out;
}

/* --------------------------------------------------------------- Prüfung */
const WÖRTERBUCH = /(^|\/|\.)en\.ts$/;
/** Ohne Attrappe der Oberfläche, Noten und die Sprache selbst */
const quellen = (root) => globSync('src/**/*.ts', { cwd: root }).filter((f) => !WÖRTERBUCH.test(f) && !/\.d\.ts$|^src\/ui\/(dev|fake)|^src\/audio\/scores\.ts$|^src\/sprache\//.test(f)).sort();
/** Alle Texte im Quelltext, jede Fundstelle einzeln */
export const auszüge = (root = ROOT) => quellen(root).flatMap((f) => auszug(readFileSync(join(root, f), 'utf8'), f));
/** @returns {Promise<{datei: string, texte: Record<string, unknown>}[]>} */
export const wörterbücher = (root = ROOT) => Promise.all(globSync('src/**/{en,*.en}.ts', { cwd: root }).filter((f) => f !== 'src/sprache/en.ts').sort()
  .map(async (datei) => ({ datei, texte: (await import(pathToFileURL(join(root, datei)).href)).default })));
/** Alle Wörterbücher in einem, wie src/sprache/en.ts es für die Seite tut */
export const vereint = (bücher) => Object.fromEntries(bücher.flatMap((b) => Object.entries(b.texte)).filter(([, v]) => v !== null));

const wörtlich = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const lücken = (s) => [...s.matchAll(LÜCKE)].map((m) => m[0]);
/** Was ein Eintrag anzeigt, die Lücken bleiben stehen */
const probe = (k, v) => (typeof v === 'function' ? String(v(...lücken(k))) : v);
/** Funktionen gelten als gleich, wenn sie gleich geschrieben sind. */
const gleich = (a, b) => a === b || (typeof a === 'function' && typeof b === 'function' && a.toString() === b.toString());
/** Mehrteilige Namen („Herr Eilig“) lassen sich in jedem Satz wiedererkennen. Einzelne Wörter nicht, sie sind oft gewöhnliche Wörter. */
const erkennbar = (name) => /^\p{Lu}[^{}„.!?\n]*[ -]\p{Lu}/u.test(name) && !/^(Der|Die|Das|Ein|Eine) /.test(name);
const NAMEN = 'src/sprache/namen.en.ts';
/** Hier wird gerechnet oder geplant, nicht angezeigt. */
const ohneSprache = (f) => (/^src\/(sim|world)\//.test(f) && f !== 'src/sim/port.ts') || /\/(plan|life)\.ts$/.test(f);

/**
 * `fehler` macht den Test rot, `hinweise` nicht. In einem offenen Ordner sind auch fehlende, verwaiste und abweichende Namen nur Hinweise,
 * bei den gemeinsamen Wörterbüchern in src/sprache, solange überhaupt noch etwas offen ist.
 */
export async function prüfe({ root = ROOT, offen = OFFEN } = {}) {
  const dateien = quellen(root), bücher = await wörterbücher(root), fehler = [], hinweise = [];
  const melde = (hart, art, datei, was) => (hart ? fehler : hinweise).push({ art, datei, was });
  const istOffen = (f) => offen.some((o) => unter(f, o)) || (f.startsWith('src/sprache/') && offen.length > 0);

  const texte = [];
  let alles = '';
  for (const datei of dateien) {
    const quelle = readFileSync(join(root, datei), 'utf8');
    alles += quelle;
    texte.push(...auszug(quelle, datei));
    if (ohneSprache(datei) && /from '[^']*\/sprache\/[^']*'/.test(quelle)) melde(true, 'Sprache in der Welt', datei, 'übersetzt wird erst beim Anzeigen');
  }

  // Derselbe Schlüssel mit zwei Übersetzungen, Lücken, Leeres
  const erste = new Map();
  for (const { datei, texte: t } of bücher) for (const [k, v] of Object.entries(t)) {
    if (v === null) continue;
    const vor = erste.get(k);
    if (!vor) erste.set(k, { datei, v });
    else if (!gleich(vor.v, v)) melde(true, 'zwei Übersetzungen', datei, `„${k}“: hier „${probe(k, v)}“, in ${vor.datei} „${probe(k, vor.v)}“`);
    const im = lücken(k);
    if (im.some((l, i) => l !== `{${i}}`)) melde(true, 'Lücken', datei, `„${k}“: der Reihe nach {0}, {1} … zählen`);
    else if (typeof v === 'string' && [...new Set(lücken(v))].sort().join() !== [...im].sort().join()) melde(true, 'Lücken', datei, `„${k}“ → „${v}“`);
    if (v === '') melde(true, 'leer', datei, `„${k}“ hat keine Übersetzung. Nie Gezeigtes bekommt null`);
  }

  // Fehlt: null gilt nur für Texte unterhalb seines Ordners. Eine Vorlage steht mit ihren Lücken im Wörterbuch.
  const stumm = bücher.flatMap(({ datei, texte: t }) => Object.entries(t).filter(([, v]) => v === null).map(([k]) => ({ k, wo: ordner(datei) })));
  const finde = sucher(vereint(bücher)), stand = new Map(), fehlend = [], da = new Set();
  for (const q of texte) {
    if (!q.sicher || da.has(`${q.datei}|${q.text}`)) continue;
    da.add(`${q.datei}|${q.text}`);
    if (stumm.some((s) => s.k === q.text && unter(q.datei, s.wo))) continue;
    const wo = offen.find((o) => unter(q.datei, o)) ?? ordner(q.datei), z = stand.get(wo) ?? { texte: 0, fehlt: 0 };
    stand.set(wo, z);
    z.texte++;
    if (erste.has(q.text) || (!lücken(q.text).length && finde(q.text) !== null)) continue;
    z.fehlt++;
    fehlend.push(q);
    melde(!istOffen(q.datei), 'fehlt', q.datei, `Zeile ${q.zeile}: „${q.text}“`);
  }

  // Verwaist: Der Schlüssel steht nirgends im Quelltext, auch nicht als Teil („Bäcker“ wird aus dem Namen gelöst, „Kuno, Paketdienst“ aus beiden gebildet), und entsteht aus
  // keiner Vorlage mit bekannten Teilen („Haus {0}“ und „Wolle“). Vorlagen ohne Buchstaben („{0}.“) nimmt der Auszug nicht auf, also zählen sie nie.
  const quelltext = new Set(texte.map((q) => q.text)), entsteht = sucher(Object.fromEntries([...quelltext].map((s) => [s, s])));
  const steht = (k) => new RegExp(`(?<!\\p{L})${wörtlich(k)}(?!\\p{L})`, 'u').test(alles);
  for (const { datei, texte: t } of bücher) for (const k of Object.keys(t)) if (/\p{L}/u.test(k) && !quelltext.has(k) && !steht(k) && !(/^\p{Lu}[\p{L}-]+, \p{Lu}[\p{L}-]+$/u.test(k) && k.split(', ').every(steht)) && (lücken(k).length || entsteht(k) === null)) melde(!istOffen(datei), 'verwaist', datei, `„${k}“`);

  // Namen aus der Liste
  const namen = Object.entries(bücher.find((b) => b.datei === NAMEN)?.texte ?? {}).filter(([k, v]) => typeof v === 'string' && erkennbar(k)).map(([k, v]) => ({ k, v, re: new RegExp(`(?<!\\p{L})${wörtlich(k)}(?!\\p{L})`, 'u') }));
  for (const { datei, texte: t } of bücher) for (const [k, v] of Object.entries(t)) for (const n of v === null ? [] : namen) {
    if (k.includes(n.k) && n.re.test(k) && !probe(k, v).toLowerCase().includes(n.v.toLowerCase())) melde(!istOffen(datei), 'Name', datei, `„${k}“ → „${probe(k, v)}“ nennt „${n.v}“ nicht`);
  }

  // Zu breite Schilder: Die Schrift schrumpft, bis sie passt.
  const breit = (s) => Math.max(...s.split('\n').map((l) => l.length));
  for (const q of texte) if (q.schild && !lücken(q.text).length) {
    const e = finde(q.text);
    if (e !== null && breit(e) > breit(q.text) * 1.4) melde(false, 'breites Schild', q.datei, `„${q.text}“ → „${e}“`);
  }
  return { fehler, hinweise, stand, fehlend, dateien: dateien.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wo = process.argv[2]?.replace(/\/$/, ''), r = await prüfe(), zeige = (l) => l.forEach((m) => console.log(`  ${m.art} · ${m.datei} · ${m.was.replaceAll('\n', '\\n')}`));
  for (const [k, z] of [...r.stand].sort((a, b) => b[1].fehlt - a[1].fehlt)) if (!wo || unter(k, wo) || unter(wo, k)) console.log(`${k.padEnd(34)} ${String(z.texte - z.fehlt).padStart(5)} von ${String(z.texte).padStart(5)} übersetzt`);
  if (wo) zeige(r.hinweise.filter((m) => unter(m.datei, wo)));
  else for (const [art, l] of Object.entries(Object.groupBy(r.hinweise, (m) => m.art))) console.log(`Hinweis: ${l.length} × ${art}`);
  if (r.fehler.length) console.log(`\n${r.fehler.length} Fehler`);
  zeige(r.fehler);
  process.exitCode = r.fehler.length ? 1 : 0;
}
