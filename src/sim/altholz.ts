import { clamp, lerp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import { ALTHOLZ, SPITZER } from '../regions/streichholzwald/land/lage.ts';
import { sägt } from '../regions/streichholzwald/saegewerk/life.ts';
import { floorAt } from '../world/layout.ts';
import { KOPF, hölzer } from '../world/wald.ts';
import type { Stück } from './holztausch.ts';
import type { World } from './world.ts';

/*
 * Was aus den abgebrannten Stummeln wird: Im Hof hüpfen sie vom Schlitten auf einen Haufen, und solange das Sägewerk läuft, dreht der große
 * Bleistiftspitzer daneben einen nach dem anderen zu Spänen. Alles geht nach der Zeit, niemand muss dafür irgendwo ankommen:
 * So kann es den Austausch im Wald nicht aufhalten. Gespeichert wird nichts davon.
 */
/** So viele liegen höchstens da. Was dann noch kommt, hüpft vom Schlitten gleich in den Spitzer, auch nachts: Verschwinden tut nichts. */
export const HAUFEN = 9;
/** Sekunden für einen Hüpfer, Abstand zum nächsten, und wie schnell ein Stummel im Spitzer versinkt */
const HÜPFT = 0.9, DANACH = 0.42, TEMPO = 0.75, HÖCHSTENS = 7;
/** Späne, bis der Berg nicht mehr wächst */
const VOLL = 8;
/** Hat er es eilig, frisst er eines nach dem anderen, in diesem Abstand. In `GEDULD` Sekunden soll der Schlitten leer sein: So lange steht jeder mindestens im Hof. */
const EILT = [0.4, 1.1] as const, GEDULD = 20;
type Rest = { readonly teile: readonly Stück[]; /** Weltzeit des Absprungs */ readonly ab: number; readonly platz: number; /** Sekunden im Spitzer */ readonly dreht: number };
const stand = perWorld('sim:altholz', (): { haufen: Rest[]; /** Ist oder kommt gleich in den Spitzer, der Reihe nach */ spitzt: Rest[]; berg: number; tag: number } => ({ haufen: [], spitzt: [], berg: 0, tag: -1 }));
export const altholz = (w: World): { readonly haufen: readonly Rest[]; readonly spitzt: readonly Rest[] } => stand(w);
const fertig = (r: Rest): number => r.ab + HÜPFT + r.dreht;
/** Wie hoch der Späneberg am Spitzer ist, 0…1. Morgens ist er fort. */
export const späneberg = (w: World): number => { const s = stand(w); return clamp((s.berg + s.spitzt.reduce((n, r) => n + clamp((w.time - r.ab - HÜPFT) / r.dreht), 0)) / VOLL); };
/** Dreht der Spitzer gerade? */
export const spitzt = (w: World): boolean => stand(w).spitzt.some((r) => w.time - r.ab > HÜPFT);

const oben = (r: Pick<Rest, 'teile'>): number => Math.max(...r.teile.map((q) => (q.art === 'alt' ? KOPF * q.rest : 0.5) * hölzer()[q.i]!.hoch));
/** So lange braucht der Spitzer dafür */
const dreht = (r: Pick<Rest, 'teile'>): number => clamp((oben(r) + 0.6) / TEMPO, 2.5, HÖCHSTENS);

/** Wirft alles Alte vom Schlitten ab, eins nach dem anderen. Was zusammenhängt, bleibt zusammen. Zurück kommt, wie lange das dauert. */
export function wirftAb(w: World, alte: readonly Stück[], eilig: boolean): number {
  const s = stand(w), gruppen: Stück[][] = [], alle = [...alte].sort((a, b) => b.fach - a.fach);
  for (const q of alle) {
    const mit = q.ganz && gruppen.find((g) => g[0]!.ganz && g[0]!.i === q.i);
    if (mit) mit.push(q);
    else gruppen.push([q]);
  }
  const frei = Array.from({ length: HAUFEN }, (_, n) => n).filter((n) => !s.haufen.some((r) => r.platz === n)), nach = eilig ? DANACH * 0.5 : DANACH;
  const passt = gruppen.slice(0, frei.length), rest = gruppen.slice(frei.length), kopie = (teile: readonly Stück[]): Stück[] => teile.map((q) => ({ ...q }));
  passt.forEach((teile, k) => s.haufen.push({ teile: kopie(teile), ab: w.time + 0.3 + k * nach, platz: frei[k]!, dreht: dreht({ teile }) }));
  const los = Math.max(w.time + 0.3 + passt.length * nach, ...s.spitzt.map((r) => fertig(r) - HÜPFT)), takt = clamp((w.time + GEDULD - los) / rest.length, ...EILT);
  rest.forEach((teile, k) => s.spitzt.push({ teile: kopie(teile), ab: los + k * takt, platz: HAUFEN, dreht: takt }));
  return passt.length ? 0.4 + HÜPFT * 0.5 + (passt.length - 1) * nach : 0;
}
export function altholzTakt(w: World): void {
  const s = stand(w);
  if (s.tag !== w.day && w.hour > 4) (s.tag = w.day), (s.berg = 0);
  while (s.spitzt.length && w.time > fertig(s.spitzt[0]!)) s.spitzt.shift(), s.berg++;
  if (s.spitzt.length || !sägt(w)) return;
  // Von oben weg, und erst, wenn alles liegt
  if (!s.haufen.length || s.haufen.some((r) => w.time < r.ab + HÜPFT + 1.5)) return;
  const r = s.haufen.reduce((a, b) => (b.platz > a.platz ? b : a));
  s.haufen = s.haufen.filter((q) => q !== r);
  s.spitzt.push({ ...r, teile: r.teile.map((q) => liegt(q, r)), ab: w.time });
}

/** Auf dem Haufen: drei nebeneinander, quer zum Hof, die nächsten obenauf */
function liegt(q: Stück, { platz, teile }: Rest): Stück {
  // Gelegt wird es in der Mitte, sonst ragt ein langes in den Spitzer.
  const alt = teile.find((o) => o.art === 'alt'), an = alt ? (0.42 + KOPF * alt.rest) / 2 : 0.1, lage = Math.floor(platz / 3), z = ALTHOLZ.z + ((platz % 3) - 1) * 0.78 + (lage % 2) * 0.2, x = ALTHOLZ.x + ((platz * 5) % 4) * 0.25 - 0.4;
  return { ...q, an, x, z, y: floorAt(x, z) + 0.36 + lage * 0.62, ry: (platz % 2 ? 1 : -1) * (Math.PI / 2) + ((platz * 7) % 5) * 0.08 - 0.16, steil: 0.04, fach: -1 };
}
const hüpft = (a: Stück, b: Stück, u: number, hoch: number): Stück => {
  const v = smooth(0, 1, u), d = Math.atan2(Math.sin(b.ry - a.ry), Math.cos(b.ry - a.ry));
  return { ...b, an: lerp(a.an, b.an, v), x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), y: lerp(a.y, b.y, u) + hoch * 4 * u * (1 - u), ry: a.ry + d * v, steil: lerp(a.steil, b.steil, v) };
};
/** Wo jetzt jedes alte Stück ist, vom Absprung bis es im Spitzer verschwindet */
export function altesHolz(w: World): Stück[] {
  const { haufen, spitzt } = stand(w), out: Stück[] = [];
  for (const h of haufen) for (const q of h.teile) {
    const u = clamp((w.time - h.ab) / HÜPFT);
    out.push(u <= 0 ? q : hüpft(q, liegt(q, h), u, 2.2));
  }
  for (const r of spitzt) for (const q of r.teile) {
    if (w.time <= r.ab) { out.push(q); continue; }
    // Kopf voran ins Loch: Es dreht sich und wird unten immer kürzer.
    const t = w.time - r.ab, h = hölzer()[q.i]!.hoch, kopf = oben(r), boden = floorAt(SPITZER.x, SPITZER.z) + SPITZER.hoch, u = clamp(t / HÜPFT), sinkt = clamp((t - HÜPFT) / r.dreht) * (kopf + 0.7);
    out.push(hüpft(q, { ...q, x: SPITZER.x, z: SPITZER.z, y: boden + kopf - q.an * h - sinkt, ry: q.ry + Math.max(0, t - HÜPFT) * 5, steil: -Math.PI / 2 }, u, 1.6));
  }
  return out;
}
