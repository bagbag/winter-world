import type { Texte } from './index.ts';

/** Alle englischen Wörterbücher des Projekts. Wird nur geladen, wenn jemand Englisch liest. Prüfungen lesen dieselben Dateien ohne Vite, siehe tools/sprache.mjs. */
const alle = import.meta.glob<{ default: Texte }>(['../**/en.ts', '../**/*.en.ts', '!./en.ts'], { eager: true });
// null gilt nur im eigenen Ordner und darf die Übersetzung eines anderen nicht verdecken.
export const texte: Texte = Object.fromEntries(Object.values(alle).flatMap((m) => Object.entries(m.default)).filter(([, wert]) => wert !== null));
