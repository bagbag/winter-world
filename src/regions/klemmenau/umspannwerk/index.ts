import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import type { Fuß } from '../lage.ts';
import { EIGEN, nahe } from '../dienst.ts';
import { VIERTEL } from './kit.ts';
import { HAUPTTURM_HAKEN, hauptturm, keramikscheibe, tantal, turmKlein, turmMittel } from './kondensatoren.ts';
import { LED, hakenVon, leuchte, mastGross, mastKlein, paare, spanne, type MastArt } from './leitung.ts';
import { AM_TELEFON, BÄNKE, FERNLEITUNG, HAUPTTURM, LEITWARTE, LEUCHTEN, ORTSLEITUNG, RINGELHAEUSER, SCHEIBEN, SICHERUNGSKASTEN, SPULENHAUS, STROMKREIS, TANTAL, TRAFOS, TURM_KLEIN, TURM_MITTEL, WARNTAFEL, ZÄUNE } from './lage.ts';
import { LEITWARTE_HAKEN, leitwarte, leitwarteFest, leitwarteNah, leitwartenLicht } from './leitwarte.ts';
import { leiterschleife, sicherungsbank, sicherungskasten, stiftzaun, trafo, warntafel } from './kleinteile.ts';
import { ledStand, riesenled } from './riesenled.ts';
import { ringelhaus } from './ringelhaus.ts';
import { schaltpult } from './schaltpult.ts';
import { KLEMME, spulenhaus } from './spulenhaus.ts';

export { FARBCODE, RINGELHAUS, ringelhaus, ringlicht, ringelhausFern } from './ringelhaus.ts';
export { HAKEN, LED, amDraht, draht, hakenVon, leitung, leuchte, leuchteFern, mastFern, mastGross, mastKlein, spanne } from './leitung.ts';
export { hauptturm, keramikscheibe, leitwarte, leitwarteFest, leitwarteNah, leitwartenLicht, schaltpult, sicherungsbank, sicherungskasten, spulenhaus, stiftzaun, tantal, trafo, turmKlein, turmMittel, warntafel };

/** Bauwerk an seinem Platz. Mit `state` bewegt es sich, der Zustand kommt allein aus der Welt. */
export type Lage<S = never> = { readonly key: string; readonly model: Model<S>; readonly at: Fuß; readonly state?: (w: World) => S; /** Haus, dessen Bewohner seine Fenster regeln */ readonly haus?: string };
const lage = <S>(key: string, model: Model<S>, at: Fuß, state: (w: World) => S): Lage => ({ key, model, at, state }) as unknown as Lage;
const fest = (key: string, model: Model, at: Fuß): Lage => ({ key, model, at });
const mittel = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0) / l.length;

type Boden = (x: number, z: number) => number;
/** Reihen von Haken, zwischen denen die Drähte hängen. `boden` gibt die Höhe am Fuß der Masten und Häuser. */
function haken(boden: Boden): { readonly fern: V3[][]; readonly ort: V3[][]; readonly spule: V3[] } {
  const mast = (art: MastArt) => (o: Fuß): V3[] => hakenVon({ ...o, art, y: boden(o.x, o.z) });
  const an = (o: Fuß, l: readonly V3[]): V3[] => l.map(([x, y, z]) => [o.x + x, boden(o.x, o.z) + y, o.z + z]);
  return {
    fern: [an(HAUPTTURM, HAUPTTURM_HAKEN), ...FERNLEITUNG.map(mast('gross'))],
    // Speisung vom Dach der Leitwarte
    ort: [an(LEITWARTE, LEITWARTE_HAKEN), ...ORTSLEITUNG.map(mast('klein'))],
    spule: an(SPULENHAUS, [-0.42, 0.42].map((s) => [KLEMME[0] + s, KLEMME[1], KLEMME[2]])),
  };
}
/** Vom Turm hängt der erste Draht nur wenig durch, zum Spulenhaus auch. */
const AM_TURM = 1.6, ZUR_SPULE = 0.5;
/** Alle Drähte als ein Stück, in Tischkoordinaten */
export function draehte(g: Geo, boden: Boden): void {
  const { fern, ort, spule } = haken(boden);
  spanne(g, fern[0]!, fern[1]!, { sag: AM_TURM, n: 10 });
  for (const l of [fern.slice(1), ort]) for (let i = 1; i < l.length; i++) spanne(g, l[i - 1]!, l[i]!);
  spanne(g, spule, ort[1]!, { sag: ZUR_SPULE });
}
/** Der mittlere Draht zur Stadt und einer durch die Siedlung, je Spannfeld Anfang, Ende und Durchhang */
export function drahtwege(boden: Boden): (readonly [V3, V3, number?])[][] {
  const { fern, ort } = haken(boden), folge = (l: V3[][], von: number): (readonly [V3, V3, number?])[] => {
    let p = l[0]![von]!;
    return l.slice(1).map((b, i) => { const [a, q] = paare(l[i]!, b).find(([a]) => a === p)!; p = q; return [a, q]; });
  };
  const stadt = folge(fern, 1);
  return [[[stadt[0]![0], stadt[0]![1], AM_TURM], ...stadt.slice(1)], folge(ort, 0)];
}

// Gleiche Leuchten teilen sich ein Model.
const LEUCHTE = { steht: leuchte('steht'), beugt: leuchte('beugt'), gruen: leuchte('steht', LED.gruen) };
/** Alles in Klemmenau außer Katzenwarte, Spulenhaus und Drähten */
export const lagen: readonly Lage[] = [
  lage('hauptturm', hauptturm, HAUPTTURM, (w) => ({ ladung: mittel(w.power.level.slice(0, 5)) })),
  fest('turm-mittel', turmMittel, TURM_MITTEL), fest('turm-klein', turmKlein, TURM_KLEIN), fest('tantal', tantal, TANTAL),
  ...SCHEIBEN.map((o, i) => fest(`scheibe${i}`, keramikscheibe, o)), ...TRAFOS.map((o, i) => fest(`trafo${i}`, trafo, o)),
  lage('leitwarte', leitwarte, LEITWARTE, (w) => ({ level: w.power.level, hoerer: nahe(w, 'klemmenau/umspannwerk:dienst', LEITWARTE, AM_TELEFON, (p) => p.hold === 'becher'), zittern: Math.sin(w.time * 7.3) * Math.sin(w.time * 1.9) })),
  // Kennmelder haben nur die sechs Viertel der Stadt. Offen steht er auch, bis Ohmke das eigene Viertel wieder eingeschaltet hat.
  lage('sicherungskasten', sicherungskasten, SICHERUNGSKASTEN, (w) => ({ offen: smooth(0, 0.5, 1 - Math.min(...w.power.level.slice(0, VIERTEL), w.power.level[EIGEN]!)), failed: w.power.failed })),
  fest('warntafel', warntafel, WARNTAFEL), ...BÄNKE.map((o, i) => fest(`bank${i}`, sicherungsbank, o)), ...ZÄUNE.map((o, i) => fest(`zaun${i}`, stiftzaun(o.n), o)),
  ...RINGELHAEUSER.map((h) => ({ ...fest(`ring-${h.nr}`, ringelhaus(h), h), haus: `ring${h.nr}` })), fest('stromkreis', leiterschleife, STROMKREIS), lage('riesenled', riesenled, STROMKREIS, ledStand),
  ...FERNLEITUNG.map((o, i) => fest(`mast${i}`, mastGross, o)), ...ORTSLEITUNG.map((o, i) => fest(`stift${i}`, mastKlein, o)),
  ...LEUCHTEN.map((o, i) => fest(`leuchte${i}`, LEUCHTE[o.farbe ?? o.art], o)),
];
/** Schaltpult im Zimmer: x, z ab Rahmenmitte wie `Room.panel`, y ist die Oberkante des Rahmens */
export const pult = { model: schaltpult, ry: Math.PI / 2, pose: (w: World) => schaltpult.pose({ level: w.power.level }) } as const;
