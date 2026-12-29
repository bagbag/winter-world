import type { ThingId } from '../../../contract.ts';
import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';

/*
 * Die Mützenhäuser lüpfen die Mütze. Erster Tipp: ein Gruß. Zweiter: Die anderen beiden grüßen zurück. Dritter: Die Mütze hüpft und rutscht über die Augen.
 * Ohne three. Bild und Klang lesen beide hier.
 */
export const HÄUSER = ['zwei-rechts', 'zwei-links', 'eine-fallen'] as const;
export type Haus = (typeof HÄUSER)[number];
export const mütze = (h: Haus): ThingId => `ding:mütze-${h}`;
export const SEKUNDEN = 6;
/** So spät antworten der erste und der zweite Nachbar. */
export const ANTWORT = [0.55, 0.95] as const;
/** Dann sitzt die Mütze über den Augen. */
export const PLUMPS = 0.62;

export type Hut = {
  /** Wie hoch die Mütze über der Traufe sitzt */ readonly hoch: number;
  /** Nach hinten gekippt, seitlich geschwenkt, um sich gedreht, in rad */ readonly kippt: number; readonly schwenkt: number; readonly dreht: number;
  /** 0…1: Der Kopf ist oben. */ readonly kopf: number;
  /** Er schüttelt sich, in rad. */ readonly schüttelt: number;
  /** 0…1: Die Mütze sitzt über den Augen. */ readonly blind: number;
};
const ZU: Hut = { hoch: 0, kippt: 0, schwenkt: 0, dreht: 0, kopf: 0, schüttelt: 0, blind: 0 };
const mische = (a: Hut, b: Hut, k: number): Hut => Object.fromEntries((Object.keys(a) as (keyof Hut)[]).map((n) => [n, a[n] + (b[n] - a[n]) * k])) as Hut;

type Art = 'grüßt' | 'winkt' | 'rutscht';
type Zug = { readonly zeit: number; readonly art: Art };
const DAUER: Readonly<Record<Art, number>> = { grüßt: 2.6, winkt: 3, rutscht: 4.7 };
/** Schnellt hinauf, federt einmal und fällt am Ende weich zurück. */
const auf = (s: number, bis: number): number => (1 - Math.exp(-9 * s) * Math.cos(10 * s)) * (1 - smooth(bis, bis + 0.35, s)) + 0.07 * Math.sin(Math.PI * smooth(bis + 0.35, bis + 0.6, s));

function stellung({ art }: Zug, s: number, ruhig: boolean): Hut {
  if (s < 0 || s >= DAUER[art]) return ZU;
  const k = ruhig ? 0.35 : 1, bis = DAUER[art] - 0.7, a = auf(s, bis), kopf = Math.min(1, a);
  if (art !== 'rutscht') return { ...ZU, hoch: 2.35 * a, kippt: 0.5 * kopf, kopf, schwenkt: art === 'winkt' ? k * 0.26 * Math.sin((s - 0.3) * 8) * smooth(0.3, 0.5, s) * (1 - smooth(1.7, 2.1, s)) : 0 };
  // Hoch in die Luft, einmal herum, und plumps über die Augen. Nach dem Schütteln lugt er darunter hervor.
  const sitzt = smooth(PLUMPS - 0.22, PLUMPS, s), lugt = smooth(2.5, 2.8, s), runter = 1 - smooth(bis, bis + 0.35, s);
  const flug = ruhig ? 2.35 * a : 3.6 * Math.sin((Math.PI / 2) * Math.min(1, s / 0.36)), tief = 1.7 - k * 0.22 * Math.exp(-6 * Math.max(0, s - PLUMPS)) * Math.cos(16 * Math.max(0, s - PLUMPS));
  return {
    hoch: (flug + (tief - flug) * sitzt + (2.35 - tief) * lugt) * runter, kippt: 0.5 * lugt * runter, schwenkt: 0, dreht: ruhig ? 0 : Math.PI * 2 * smooth(0, PLUMPS, s),
    kopf: Math.min(1, s * 6) * runter, schüttelt: k * 0.38 * Math.sin((s - 1) * 9) * smooth(0.9, 1.1, s) * (1 - smooth(2, 2.4, s)), blind: sitzt * (1 - lugt),
  };
}
const art = (nr: number): Art => (nr % 3 === 0 ? 'rutscht' : nr % 3 === 2 ? 'winkt' : 'grüßt');

/** Was dieses Haus gerade tut. `zuletzt` ist die Zeit, zu der es damit anfing. */
export function hut(w: World, haus: Haus, ruhig: boolean): { readonly hut: Hut; readonly zuletzt: number } | null {
  const eigene = griff(w, mütze(haus)).tipps.map((q): Zug => ({ zeit: q.zeit, art: art(q.nr) }));
  const züge = [...eigene];
  HÄUSER.filter((h) => h !== haus).forEach((h) => {
    const spät = ANTWORT[HÄUSER.filter((q) => q !== h).indexOf(haus)]!;
    // Wer selbst gerade dran ist, grüßt nicht dazwischen.
    for (const q of griff(w, mütze(h)).tipps) if (art(q.nr) === 'winkt') {
      const zeit = q.zeit + spät;
      if (!eigene.some((e) => zeit - e.zeit > -0.5 && zeit - e.zeit < DAUER[e.art])) züge.push({ zeit, art: 'grüßt' });
    }
  });
  const dran = züge.filter((z) => z.zeit <= w.time).sort((a, b) => a.zeit - b.zeit), jetzt = dran.at(-1), vorher = dran.at(-2);
  if (!jetzt || w.time - jetzt.zeit >= DAUER[jetzt.art]) return null;
  const s = w.time - jetzt.zeit, neu = stellung(jetzt, s, ruhig);
  // Wer weitertippt, sieht keinen Sprung: Die alte Stellung klingt in die neue über.
  const alt = vorher ? { ...stellung(vorher, jetzt.zeit - vorher.zeit, ruhig), dreht: 0 } : ZU;
  return { hut: mische(neu, alt, Math.exp(-12 * s)), zuletzt: jetzt.zeit };
}
/** Nachts grüßen die Häuser mit halben Augen. */
export const schläfrig = (w: World): boolean => w.hour > 21 || w.hour < 6;
