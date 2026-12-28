import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import type { Fuß } from '../lage.ts';
import { EIGEN, nahe } from '../dienst.ts';
import { VIERTEL } from './kit.ts';
import { HAUPTTURM_HAKEN, hauptturm, keramikscheibe, tantal, turmKlein, turmMittel } from './kondensatoren.ts';
import { LED, hakenVon, leitung, leuchte, mastGross, mastKlein, spanne, type MastArt, type MastPlatz } from './leitung.ts';
import { AM_TELEFON, BÄNKE, FERNLEITUNG, HAUPTTURM, LEITWARTE, LEUCHTEN, ORTSLEITUNG, RINGELHAEUSER, SCHEIBEN, SICHERUNGSKASTEN, SPULENHAUS, STROMKREIS, TANTAL, TRAFOS, TURM_KLEIN, TURM_MITTEL, WARNTAFEL, ZÄUNE } from './lage.ts';
import { LEITWARTE_HAKEN, leitwarte, leitwarteFest, leitwarteNah, leitwartenLicht } from './leitwarte.ts';
import { leiterschleife, sicherungsbank, sicherungskasten, stiftzaun, trafo, warntafel } from './kleinteile.ts';
import { ringelhaus } from './ringelhaus.ts';
import { schaltpult } from './schaltpult.ts';
import { KLEMME, spulenDrehung, spulenhaus } from './spulenhaus.ts';

export { FARBCODE, RINGELHAUS, ringelhaus, ringelhausFern } from './ringelhaus.ts';
export { HAKEN, LED, draht, hakenVon, leitung, leuchte, leuchteFern, mastFern, mastGross, mastKlein, spanne } from './leitung.ts';
export { hauptturm, keramikscheibe, leitwarte, leitwarteFest, leitwarteNah, leitwartenLicht, schaltpult, sicherungsbank, sicherungskasten, spulenDrehung, spulenhaus, stiftzaun, tantal, trafo, turmKlein, turmMittel, warntafel };

/** Bauwerk an seinem Platz. Mit `state` bewegt es sich, der Zustand kommt allein aus der Welt. */
export type Lage<S = never> = { readonly key: string; readonly model: Model<S>; readonly at: Fuß; readonly state?: (w: World) => S; /** Haus, dessen Bewohner seine Fenster regeln */ readonly haus?: string };
const lage = <S>(key: string, model: Model<S>, at: Fuß, state: (w: World) => S): Lage => ({ key, model, at, state }) as unknown as Lage;
const fest = (key: string, model: Model, at: Fuß): Lage => ({ key, model, at });
const mittel = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0) / l.length;

/** Alle Drähte als ein Stück, in Tischkoordinaten. `boden` gibt die Höhe am Fuß der Masten und Häuser. */
export function draehte(g: Geo, boden: (x: number, z: number) => number): void {
  const mast = (art: MastArt) => (o: Fuß): MastPlatz => ({ ...o, art, y: boden(o.x, o.z) });
  const an = (o: Fuß, haken: readonly V3[]): V3[] => haken.map(([x, y, z]) => [o.x + x, boden(o.x, o.z) + y, o.z + z]);
  const fern = FERNLEITUNG.map(mast('gross')), ort = ORTSLEITUNG.map(mast('klein')), erster = hakenVon(ort[0]!);
  spanne(g, an(HAUPTTURM, HAUPTTURM_HAKEN), hakenVon(fern[0]!), { sag: 1.6, n: 10 });
  leitung(g, fern);
  leitung(g, ort);
  // Speisung vom Dach der Leitwarte, Abzweig zum Spulenhaus
  spanne(g, an(LEITWARTE, LEITWARTE_HAKEN), erster);
  spanne(g, an(SPULENHAUS, [-0.42, 0.42].map((s) => [KLEMME[0] + s, KLEMME[1], KLEMME[2]])), erster, { sag: 0.5 });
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
  ...RINGELHAEUSER.map((h) => ({ ...fest(`ring-${h.nr}`, ringelhaus(h), h), haus: `ring${h.nr}` })), fest('stromkreis', leiterschleife, STROMKREIS),
  ...FERNLEITUNG.map((o, i) => fest(`mast${i}`, mastGross, o)), ...ORTSLEITUNG.map((o, i) => fest(`stift${i}`, mastKlein, o)),
  ...LEUCHTEN.map((o, i) => fest(`leuchte${i}`, LEUCHTE[o.farbe ?? o.art], o)),
];
/** Schaltpult im Zimmer: x, z ab Rahmenmitte wie `Room.panel`, y ist die Oberkante des Rahmens */
export const pult = { model: schaltpult, ry: Math.PI / 2, pose: (w: World) => schaltpult.pose({ level: w.power.level }) } as const;
