import { SOURCES, TAKES, type Source, type SourceId, type Take } from '../audio/takes.ts';
import type { Credit, CreditGroup } from '../contract.ts';

/** Urheberangaben in unseren Worten, wörtlich wie in tools/audio/quellen.json. Nur sie werden übersetzt, echte Namen nie. */
export const DESCRIBED: readonly string[] = [
  'Satz: Michael Praetorius (1609). Gesang: Chor der U.S. Army Band „Pershing’s Own“',
  'unbekannt, tot seit über 70 Jahren',
  'Versilian Studios LLC und Mitwirkende',
];

/** Jede Quelle einmal, dort wo sie zuerst vorkommt, mit allem, was an ihren Klängen verändert wurde. */
export function recordings(): readonly CreditGroup[] {
  const uses = new Map<SourceId, Take[]>();
  for (const t of Object.values<Take>(TAKES)) for (const id of t.from) uses.set(id, [...(uses.get(id) ?? []), t]);
  const music: Credit[] = [], tones: Credit[] = [], noises: Credit[] = [];
  for (const [id, takes] of uses) {
    const s: Source = SOURCES[id];
    (takes.some((t) => t.piece) ? music : takes.some((t) => t.tones) ? tones : noises).push({
      title: s.title, author: s.credit ?? s.author, licence: s.licence, licenceUrl: s.licenceUrl ?? null, source: s.page, edit: [...new Set(takes.map((t) => t.edit))].join('; '),
      described: !s.credit && DESCRIBED.includes(s.author),
    });
  }
  const sorted = (l: Credit[]) => l.sort((a, b) => a.author.localeCompare(b.author, 'de') || a.title.localeCompare(b.title, 'de'));
  return [{ title: 'Musik', items: sorted(music) }, { title: 'Instrumente', items: sorted(tones) }, { title: 'Geräusche', items: sorted(noises) }].filter((g) => g.items.length);
}
