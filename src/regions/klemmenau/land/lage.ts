/** Was in Klemmenau zwischen Werk, Siedlung und Katzenwarte steht. Reine Zahlen in Tischkoordinaten. */
import type { ThingId } from '../../../contract.ts';
import type { XZ } from '../../../core/path.ts';
import { punkt, type Fuß } from '../lage.ts';
import { RINGELHAEUSER } from '../umspannwerk/lage.ts';

const fuß = (x: number, z: number, ry = 0): Fuß => ({ x, z, ry });

/* ------------------------------------------------------------- Halt */
/** Oberkante der Bahnsteige. Das Gleis liegt hier auf 0. */
export const KANTE = 0.34;
export type Steig = Fuß & { readonly w: number; readonly d: number; /** Ende mit der Rampe zum Übergang, 1 heißt +x */ readonly rampe: 1 | -1 };
/**
 * Der Zug hält mitten auf dem Übergang. Deshalb zwei Stücke, dazwischen bleibt Platz für Weg und Schranke. Schauseite +z zeigt zum Gleis.
 * Reisende aus `sim/travel.ts` kommen über die Rampe am Übergang und warten vor der Wartehalle, 2,7 neben der Gleismitte.
 */
export const STEIGE: readonly Steig[] = [{ ...fuß(296.93, 8.41, 1.807), w: 10.4, d: 3.2, rampe: 1 }, { ...fuß(294.94, -4.54, 1.643), w: 5.7, d: 3.2, rampe: -1 }];
export const RAMPE = 0.55;
const [SÜD, NORD] = STEIGE as [Steig, Steig];
const auf = (s: Steig, x: number, z: number, ry = 0): Fuß => { const [a, b] = punkt(s, x, z); return fuß(a, b, s.ry + ry); };
/** Ganz hinten, damit Reisende davor vorbeikommen. `BEINE` ist der halbe Abstand der beiden Stützenreihen. */
export const UNTERSTAND = auf(SÜD, -2.3, -0.8), BEINE = 0.7;
export const HALTSCHILDER: readonly Fuß[] = [fuß(296.7, 14.6, 0.12), auf(NORD, -0.1, -1.35)];
export const STEIGLEUCHTEN: readonly Fuß[] = [auf(SÜD, 1.6, -1.25), auf(NORD, 2.4, -1.25)];
/** Die Uhr steht auf dem Dach des Chips am Halt (`chips` in world/table/places.ts). */
export const UHR = fuß(284, -17.3), CHIPDACH = 3.5;

/* ------------------------------------------------------------- Wege */
/** Flachbandkabel, immer von Wegpunkt zu Wegpunkt. Den Verlauf kennt das Wegenetz. */
export const KABEL: readonly (readonly string[])[] = [
  ['klemmenau:siedlungsende', 'klemmenau:halt', 'klemmenau:warte'],
  ['klemmenau:siedlung', 'klemmenau/umspannwerk:lücke', 'klemmenau/umspannwerk:gasse', 'klemmenau:siedlungsende'],
  ['klemmenau:übergang', 'klemmenau:straßenrand', 'klemmenau:siedlung'],
  ['klemmenau:werktor', 'klemmenau:übergang'], ['klemmenau:übergang', 'klemmenau:spulenweg'], ['klemmenau:straßenrand', 'klemmenau/umspannwerk:treppe'],
];
/** Stecker, wo Kabel zusammenkommen oder enden */
export const STECKER: readonly string[] = ['siedlungsende', 'siedlung', 'übergang', 'straßenrand', 'werktor', 'spulenweg', 'warte'].map((n) => `klemmenau:${n}`);
/** Weg vom Übergang zur Katzenwarte, wie in regions/network.ts */
const OST: readonly [XZ, XZ] = [[305, 1], [345.4, 23]];
const neben = (weit: number): Fuß => {
  const [[ax, az], [bx, bz]] = OST, l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
  return fuß(ax + dx * weit + dz * 2, az + dz * weit - dx * 2, Math.atan2(-dz, dx));
};
/** Bogenleuchten an den Wegen, Schirm nach +z über den Weg */
export const WEGLEUCHTEN: readonly Fuß[] = [...[3, 15, 27, 39].map(neben), fuß(289.9, 9.4, Math.PI / 2), fuß(241.4, 9, Math.PI / 2)];

/* --------------------------------------------------------- Siedlung */
/** Tor am Zebrastreifen, quer zum Weg. Schauseite zur Straße. */
export const TOR = fuß(253.7, 21.3, -Math.PI / 2), TORWEITE = 1.75;
export const BRIEFKÄSTEN = fuß(255.7, 19.5);
export const FESTBAUM = fuß(269.3, 38.9), FESTBAUM_MASS = 1.3;
export type Fundstück = 'schneemann' | 'bäumchen' | 'kübel' | 'vogelhaus' | '';
/** Platz eines Fundstücks: Abstand von der Hausachse, Breite, Tiefe. Das Bäumchen ragt über das Beet hinaus, dort fehlen die Bögen. */
export const PLATZ: Readonly<Record<Exclude<Fundstück, ''>, readonly [z: number, w: number, d: number]>> = { schneemann: [2.41, 1.16, 0.72], bäumchen: [2.61, 1.12, 1.12], kübel: [2.41, 0.7, 0.7], vogelhaus: [2.41, 0.72, 0.62] };
export const LINKS = -3.5, RECHTS = 3.65;
/** Abstand der Bögen von der Hausachse */
export const BEET = 2.88;
/** Vorgarten: Bögen von `x0` bis `x1` vor dem Haus, dazu ein Fundstück links und eines rechts der Tür. Die südliche Reihe hat vor der Tür nur den Weg. */
export type Garten = Fuß & { readonly nr: number; readonly bögen: readonly (readonly [x0: number, x1: number])[]; readonly links: Fundstück; readonly rechts: Fundstück };
const STÜCKE: Readonly<Record<number, readonly [Fundstück, Fundstück]>> = {
  15: ['bäumchen', 'kübel'], 47: ['schneemann', 'kübel'], 68: ['kübel', 'vogelhaus'], 24: ['', 'bäumchen'], 91: ['kübel', 'kübel'], 33: ['vogelhaus', 'schneemann'], 56: ['', 'schneemann'], 82: ['vogelhaus', 'bäumchen'],
};
export const GÄRTEN: readonly Garten[] = RINGELHAEUSER.map(({ x, z, ry, nr }) => ({
  // Vor Haus 24 steht man links der Tür und liest das Schild am Faden, vor 91 und 47 führt der Weg dicht vorbei.
  x, z, ry, nr, bögen: z > 40 ? [] : nr === 24 ? [[1.6, 3]] : [[nr === 91 ? -3.3 : nr === 15 ? -2.8 : -4.3, -1.1], [1.6, nr === 47 ? 3.2 : 4.3]], links: STÜCKE[nr]![0], rechts: STÜCKE[nr]![1],
}));

/* ------------------------------------------------- Bäume und Bauteile */
export type Baum = { readonly x: number; readonly z: number; readonly s: number; readonly tanne: boolean };
const hain = (...at: (readonly [x: number, z: number, s: number])[]): Baum[] => at.map(([x, z, s], i) => ({ x, z, s, tanne: i % 3 === 1 }));
export const BÄUME: readonly Baum[] = [
  // Windschutz hinter der nördlichen Häuserreihe
  ...hain([258.4, 11.6, 1.2], [261.2, 9.6, 1.45], [264.3, 11.3, 1.1], [270.6, 11.4, 1.3], [273.3, 9.3, 1.5], [276, 11.5, 1.15], [278.8, 9.8, 1.35], [286.2, 11.2, 1.25]),
  // zwei Haine am Weg zur Katzenwarte
  ...hain([309.6, 13.4, 1.3], [312.8, 15.9, 1.55], [315.7, 13.6, 1.15], [311.6, 19.4, 1.2], [315.2, 19.8, 1.4], [318.2, 17.2, 1.05]),
  ...hain([325.2, 3.2, 1.25], [328.6, 0.9, 1.5], [331.4, 4.4, 1.2], [327.4, -2.9, 1.1], [331.8, -1.5, 1.35]),
  // hinter dem Gleis am Halt
  ...hain([304.2, -9.6, 1.2], [306.8, -6.9, 1.45], [307.8, -11.4, 1.3], [304.8, -14.2, 1.1]),
];
/** Aufgelötete Bauteile quer über den Leiterbahnen: Widerstand oder Kondensator */
export type Bauteil = Fuß & { readonly art: 'widerstand' | 'kondensator'; readonly wert: number };
const quer = (art: Bauteil['art'], wert: number, x: number, z: number, ry = 0): Bauteil => ({ ...fuß(x, z, ry), art, wert });
export const BAUTEILE: readonly Bauteil[] = [
  ...[0, 1, 2].map((i) => quer('widerstand', 103 + i * 110, 180 + i * 4.4, 34 - i * 4.4, -Math.PI / 4)),
  ...[17.5, 22, 26.5].map((z, i) => quer('kondensator', i, 322, z)),
  ...[258, 264.5].map((x, i) => quer('widerstand', 472 + i, x, 54.5, Math.PI / 2)),
  ...[-13, -8.5].map((z, i) => quer('kondensator', i + 3, 336, z)),
];
/** Taktgeber auf der leeren Fläche südlich der Landstraße, das Gesicht nach Süden und ein wenig zur Siedlung */
export const QUARZ = fuß(186, 14.5, 0.2);
/** Unterkante des Bechers auf seinen zwei Drähten, Breite und Höhe */
export const BEIN = 3.7, BREIT = 6.2, HOCH = 6, TAKTGEBER: ThingId = 'ding:taktgeber';
