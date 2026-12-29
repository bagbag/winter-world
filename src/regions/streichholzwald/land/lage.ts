import type { XZ } from '../../../core/path.ts';

/** Was zwischen den Arealen des Streichholzwalds steht. Reine Zahlen: Plan, Wald und Aufbau lesen dieselben. */
export type Fuss = { readonly x: number; readonly z: number; readonly ry: number };

/* ------------------------------------------------------- Der lange Span */
/** Ein einziger Hobelspan windet sich um ein stehendes Streichholz. Der Ursprung ist der Mast, vorn (+z) liegt der Hobel. */
export const SPAN = { x: -286, z: 7, ry: 0, top: 21, r: 6.4 } as const;
/** Höhe des Bodens am Span. Pläne dürfen das Gelände nicht fragen, denn es liest sie selbst. */
export const GRUND = 1.4;
/** Die Bahn: Windungen, Halbmesser und Höhe oben und unten, halbe Breite */
export const BAHN = { turns: 2.5, r0: 3.5, r1: 5.3, y0: 15.2, y1: 3.1, half: 1.25 } as const;
/** Brett unter dem Hobel, entlang x */
export const BRETT = { x0: -8.5, x1: 11.5, z: BAHN.r1, w: 4.2, h: 0.5 } as const;
/** Hobel: Mitte in x, Länge, Breite, Höhe des Kastens über dem Brett */
export const HOBEL = { x: 5.6, l: 9.4, w: 3, h: 2.3, maul: 3.6 } as const;
/** Punkt der Bahnmitte, k 0 oben … 1 unten, um den Mast herum. Unten läuft sie nach +x in das Maul des Hobels. */
export function bahn(k: number): readonly [x: number, y: number, z: number] {
  const a = (k - 1) * BAHN.turns * Math.PI * 2, r = BAHN.r0 + (BAHN.r1 - BAHN.r0) * k ** 0.8;
  // Oben sanft los, unten sanft aus
  return [Math.sin(a) * r, BAHN.y0 + (BAHN.y1 - BAHN.y0) * (k * 0.8 + 0.2 * k * k * (3 - 2 * k)), Math.cos(a) * r];
}

/* ---------------------------------------------------------------- Halt */
/** Steig aus gelegten Streichhölzern südlich des Gleises. Reisende steigen bei x −250 ein, dort bleibt er leer. */
export const STEIG = { x0: -254.4, x1: -241.2, z0: -34.5, z1: -32.2, y: 0.3, rampe: 1.1 } as const;
/** Streichholzbriefchen als Unterstand hinter dem Steig */
export const BRIEFCHEN = { x: -244.6, z: -31.3, ry: 0, w: 4.6, d: 1.9 } as const;
/** Ladekran neben dem Steig, sein Haken hängt über dem Holzwagen bei x −232,5. Zum Vorrat dreht er eine Vierteldrehung. */
export const KRAN = { x: -232.5, z: -32.2, ry: Math.PI } as const;
/** Vom Mast bis zum Haken */
export const AUSLEGER = 4.7;
export const VORRAT: Fuss = { x: KRAN.x + AUSLEGER, z: KRAN.z, ry: 0 };

/* --------------------------------------------------------------- Wege */
export const PUNKTE = { hobel: [-283.4, 16.6], waldstraße: [-225, 20.4] } as const satisfies Readonly<Record<string, XZ>>;
/** Vom Hangfuß im Bogen zum Span und unten am Sägewerk vorbei zurück */
export const SPANWEG: readonly XZ[] = [[-259, -0.6], [-266, 3], [-270.6, 9], [-271.8, 14.6], [-275, 16.8]], RUECKWEG: readonly XZ[] = [[-272, 18.6], [-258, 17.4], [-247, 16.6], [-240.65, 15.4], [-240.65, 11]];
/** Laternen am Weg; `licht` fehlt, wo die Landschaft den Lichtfleck schon mitbringt. */
export const LATERNEN: readonly (Fuss & { readonly licht: boolean })[] = [
  { x: -237.6, z: -25.4, ry: Math.PI, licht: true }, { x: -260.6, z: 2.6, ry: 0.4, licht: true }, { x: -272.4, z: 8.4, ry: 0, licht: true },
  { x: -263, z: 20.2, ry: 0.6, licht: true }, { x: -248.8, z: 19, ry: 0, licht: true }, { x: -227.4, z: 24.6, ry: 0, licht: true },
  { x: -200, z: 2.8, ry: 0, licht: false }, { x: -175, z: -3.4, ry: 0, licht: false }, { x: -150, z: -7, ry: 0, licht: false },
];
/** Löschkes Tafeln an der Straße, von West nach Ost zu lesen */
export const TAFELN: readonly (readonly [x: number, z: number, ry: number, text: string])[] = [
  [-211, 6, 0.2, 'Bitte nicht reiben.'], [-190, 0.4, 0.2, 'Auch nicht aneinander.'], [-166, -5.4, 0.12, 'Auch nicht die Hände.'], [-141, -7.9, 0.1, 'Vielen Dank. Die Feuerwache'],
];
/** Schlitten mit Holz, die Schachtel am Sägewerk, aus der unten die fertigen Hölzer rutschen (`sim/holztausch.ts`), und herabgefallene Locken */
export const SCHLITTEN: Fuss = { x: -267, z: 22.4, ry: 1.9 };
/** Westlich der großen Schachtel, neben der Spur der Gespanne: der Haufen alter Stummel und der große Spitzer, der Späne daraus macht. `hoch`: Rand seines Lochs, `berg`: so weit östlich fallen die Späne */
export const ALTHOLZ = { x: -256.7, z: 20.2 } as const, SPITZER = { x: -252, z: 20.2, hoch: 1.55, berg: 2.1 } as const;
export const SCHACHTEL: Fuss = { x: -241.3, z: 19.1, ry: 0 };
/** Fertige Hölzer kommen oben in den Schlitz der Schachtel, damit man es auch von vorn sieht: Hier hält der Schlitten, Blick nach Osten. Über zwei Schrägen geht es hinauf bis `y` und bei `z1` hinein. */
export const EINWURF = { x: -240.2, z: 17.15, z1: 18.95, y: 2.45, ry: Math.PI / 2 } as const;
export const LOCKEN: readonly (Fuss & { readonly r: number; readonly w: number })[] = [
  { x: -296.6, z: 17.4, ry: 0.5, r: 1.15, w: 2.4 }, { x: -291.8, z: 18.4, ry: -0.5, r: 0.7, w: 1.6 }, { x: -266.6, z: 10.6, ry: 0.9, r: 0.95, w: 2.2 },
];
/** Diese Kreise hält der Wald frei, damit kein Zweig in Kran, Dach oder Blick hängt. */
export const FREI: readonly (readonly [x: number, z: number, r: number])[] = [[KRAN.x, KRAN.z, 4], [VORRAT.x, VORRAT.z, 3.4], [BRIEFCHEN.x, BRIEFCHEN.z, 3.6],
  // Blick über die Landstraße auf die Baumschule
  [-155, 8, 6], [-155, 15, 4],
  // Blick von vorn auf den Hobel
  [-292, 23, 5], [-283, 25, 6], [-275, 24, 5], [-251, -28.4, 2.6], [-245.6, -26.6, 3], ...TAFELN.map(([x, z]) => [x, z + 1, 2.4] as const), ...LATERNEN.map((l) => [l.x, l.z, 0.8] as const), [SCHLITTEN.x, SCHLITTEN.z, 2]];
