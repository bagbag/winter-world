import { smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Person } from '../../../sim/people.ts';
import type { World } from '../../../sim/world.ts';
import { BAENKE, LAGE } from './masse.ts';

/**
 * Was der Quirlbrunnen beim Antippen anrichtet: Gips fliegt auf alle Köpfe ringsum und auf jede leere Bank. Dort wird er nach drei
 * Ladungen ein Gipsmännchen, denn tagsüber sitzt hier selten jemand. Beim dritten Mal schüttelt sich einer, der Nachbar bekommt es ab.
 */
export const BRUNNEN = 'ding:quirlbrunnen', SEKUNDEN = 11;
/** Sekunden nach dem Tipp: Abflug, Flugzeit, dann das Schütteln und was davon beim Nachbarn ankommt */
export const WURF = { ab: 0.12, flug: 0.6 } as const, SCHÜTTELN = { ab: 1.3, los: 2, an: 2.45, aus: 2.7 } as const;
/** So lange läuft am Ende alles herunter. */
const SCHMILZT = 2, WEIT = 4.6, KÖPFE = 6;

/** Wen es trifft: jemanden oder die leere Bank mit dieser Nummer */
export type Ziel = Person | number;
type Wer = {
  readonly ziel: Ziel;
  /** Weltzeiten, zu denen eine Ladung ankommt oder abgeschüttelt wird */ readonly was: { readonly zeit: number; readonly art: 'drauf' | 'ab' }[];
};
export type Spritzer = { readonly zeit: number; readonly auf: readonly Ziel[]; /** Wer sich schüttelt, und wer es abbekommt */ readonly schüttelt: { readonly wer: Ziel; readonly nachbar: Ziel | null } | null };
type Stand = { bis: number; wer: Wer[]; spritzer: Spritzer[] };
const buch = perWorld('gipsgebirge/quirlbrunnen', (): Stand => ({ bis: -Infinity, wer: [], spritzer: [] }));

const [X, , Z] = LAGE.quirlbrunnen;
const steht = new Set(['sitz', 'steh', 'schau', 'plauder']);
const da = (w: World): Person[] =>
  w.people.list.filter((p) => p.visible && p.kind !== 'fuchs' && steht.has(p.pose) && Math.hypot(p.x - X, p.z - Z) < WEIT).sort((a, b) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(b.x - X, b.z - Z)).slice(0, KÖPFE);
export const bankplatz = (i: number): { x: number; z: number; ry: number } => ({ x: X + Math.sin(BAENKE[i]!) * 2.95, z: Z + Math.cos(BAENKE[i]!) * 2.95, ry: BAENKE[i]! });
/** Sitzt oder geht dort gerade jemand? Dann ist kein Platz für ein Männchen. */
export const besetzt = (w: World, i: number): boolean => { const { x, z } = bankplatz(i); return w.people.list.some((p) => p.visible && Math.hypot(p.x - x, p.z - z) < 1.1); };
const ort = (z: Ziel): { x: number; z: number } => (typeof z === 'number' ? bankplatz(z) : z);

/** Trägt neue Tipps ein. Ein Tipp gilt denen, die in diesem Augenblick da sind; danach trägt jeder seinen Gips, wohin er geht. */
export function gips(w: World): { readonly wer: readonly Wer[]; readonly spritzer: readonly Spritzer[]; /** 1, bis am Ende alles herunterläuft */ readonly fest: number } {
  const s = buch(w), { tipps } = griff(w, BRUNNEN);
  if (!tipps.length) return s.wer.length ? Object.assign(s, { wer: [], spritzer: [], fest: 0 }) : { ...s, fest: 0 };
  for (const { zeit, nr } of tipps) {
    if (zeit <= s.bis) continue;
    s.bis = zeit;
    if (nr === 1) (s.wer = []), (s.spritzer = []);
    const auf: Ziel[] = [...da(w), ...BAENKE.keys()].filter((q) => typeof q !== 'number' || !besetzt(w, q));
    const trag = (ziel: Ziel): Wer['was'] => { let q = s.wer.find((e) => e.ziel === ziel); if (!q) s.wer.push((q = { ziel, was: [] })); return q.was; };
    auf.forEach((q, i) => trag(q).push({ zeit: zeit + WURF.ab + WURF.flug + i * 0.05, art: 'drauf' }));
    let schüttelt: Spritzer['schüttelt'] = null;
    if (nr % 3 === 0 && auf.length) {
      // Leute vor Männchen, und wer dem Betrachter am nächsten sitzt: Hinter dem Becher sähe es niemand.
      const fern = (z: Ziel): number => Math.hypot(ort(z).x - w.viewer.x, ort(z).z - w.viewer.z) + (typeof z === 'number' ? 1000 : 0);
      const wer = [...auf].sort((a, b) => fern(a) - fern(b))[0]!, o = ort(wer), nachbar = auf.filter((z) => z !== wer).sort((a, b) => Math.hypot(ort(a).x - o.x, ort(a).z - o.z) - Math.hypot(ort(b).x - o.x, ort(b).z - o.z))[0] ?? null;
      schüttelt = { wer, nachbar };
      trag(wer).push({ zeit: zeit + SCHÜTTELN.los, art: 'ab' });
      if (nachbar !== null) trag(nachbar).push({ zeit: zeit + SCHÜTTELN.an, art: 'drauf' });
    }
    s.spritzer = [...s.spritzer.slice(-2), { zeit, auf, schüttelt }];
  }
  const ende = tipps.at(-1)!.zeit + SEKUNDEN;
  return { wer: s.wer, spritzer: s.spritzer, fest: smooth(ende - 0.1, ende - SCHMILZT, w.time) };
}
/** Wie viele Ladungen jemand gerade trägt. Ein Männchen besteht aus den ersten dreien, die kann es nicht abschütteln. */
export function ladung({ ziel, was }: Wer, t: number): number {
  let n = 0;
  for (const { zeit, art } of [...was].sort((a, b) => a.zeit - b.zeit)) {
    const k = smooth(0, 0.22, t - zeit);
    n = art === 'drauf' ? n + k : typeof ziel === 'number' ? Math.min(n, 3) + Math.max(0, n - 3) * (1 - k) : n * (1 - k);
  }
  return n;
}
