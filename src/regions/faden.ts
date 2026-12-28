import { t } from '../sprache/index.ts';
import type { Aufschrift } from '../view/material.ts';

/** Der rote Faden (docs/geschichten.md): fünfzehn Papierschilder, auf jedem ein Wort. Wer alle findet, liest diesen Satz. */
export const FADEN = 'Für dich, weil du hinschaust, auch wenn hier einmal gar nichts passiert. Bin gleich zurück.';
/** Wort auf Schild 1 bis 15. Übersetzt wird der ganze Satz, denn einzeln sind „gar“ und „gleich“ ohne Sinn. Jede Sprache braucht genau fünfzehn Wörter. */
export const fadenschild = (nr: number): Exclude<Aufschrift, string> => () => t(FADEN).split(' ')[nr - 1]!;
