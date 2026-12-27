import type { XZ } from '../../core/path.ts';
import type { Bounds, Budget, DistrictId, Plot } from '../contract.ts';

export const klein: Budget = { triangles: 40_000, near: 15_000, calls: 10, lamps: 20, people: 5, ms: 0.15 };
export const mittel: Budget = { triangles: 80_000, near: 30_000, calls: 15, lamps: 30, people: 10, ms: 0.25 };

type Box = readonly [x0: number, x1: number, z0: number, z1: number];
const bounds = (b: readonly Box[]): Bounds[] => b.map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1 }));
const plot = (id: DistrictId, name: string, power: string, budget: Budget, ground: readonly Box[], gates: Readonly<Record<string, XZ>> = {}, offers: readonly string[] = []): Plot => ({ id, name, power, budget, ground: bounds(ground), gates, offers });

/** Alle Areale der Stadt. Flächen, Kennungen und Anschlüsse stehen fest, daran hängen Nachbarn und Simulation. */
export const plots: readonly Plot[] = [
  plot('stadt/weihnachtsmarkt', 'Weihnachtsmarkt', 'Marktviertel', { triangles: 250_000, near: 120_000, calls: 25, lamps: 60, people: 45, ms: 0.5 }, [[-27.6, 3.4, -5.4, 15.4]], { marktW: [-25.6, 5], marktE: [1.6, 5], marktS: [-12, 13.6], marktN: [-12, -3.6] }),
  plot('stadt/werkstatt', 'Geschenkefabrik', 'Werkstatt', { triangles: 450_000, near: 300_000, calls: 40, lamps: 40, people: 25, ms: 0.8 }, [[-118, -60, 56, 75]]),
  plot('stadt/bahnhof', 'Bahnhof', 'Marktviertel', mittel, [[-31.5, 4, 38.4, 47]], { bahnhof: [-12, 39.4] }),
  plot('stadt/bauhof', 'Bauhof', 'Marktviertel', klein, [[-42, 18, 51.5, 61]]),
  plot('stadt/altstadt', 'Altstadt', 'Marktviertel', { ...mittel, people: 40 }, [
    [-29, -15, -31, -10.6], [-63, -30.8, -46, -9.2], [-30.8, -28.7, -31, -9.2], [-49, -31.6, 9, 33.5], [-31.5, 5.4, 16.6, 34], [5.4, 24, 25.1, 34], [3.5, 33, -31, -12.7], [16.5, 24, -12.6, 3],
    [-5.5, 3.4, -31, -10.6], [-31.5, 36.5, -47, -29.9], [-63.2, -51.5, -9.3, 33], [32, 48, -27, 22], [-40.4, -28.7, -9.2, -5.5], [52, 66, 12, 19.5], [62.4, 71, -4, 3.6],
  ], { kirche: [-22, -11.8] }),
  plot('stadt/post-schule', 'Post und Schule', 'Ostufer', klein, [[7.7, 16.4, -12.6, -3], [-49, -40.4, -9.2, -2]]),
  plot('stadt/modellbauklub', 'Modellbauklub', 'Ostufer', klein, [[5.5, 15, 16.6, 25]]),
  plot('stadt/see', 'See', 'Ostufer', mittel, [[66.5, 103, 12.4, 50], [54, 66.5, 19.6, 50]], { seeufer: [82, 12.4] }),
  plot('stadt/bergdorf', 'Bergdorf', 'Bergdorf', klein, [[53, 75.5, -37, -19]], { bergbahn: [61.5, -20.4] }),
  plot('stadt/seilbahn-piste', 'Seilbahn und Piste', 'Bergdorf', mittel, [[54, 62.4, -4, 4], [57.5, 65, -19, -13.5], [76, 81, -44, -34], [81, 84, -42.9, -34], [84, 108, -41.6, -34], [86, 108, -34, 6]], { seilbahn: [58, 4.1] }),
  plot('stadt/sternwarte', 'Sternwarte', 'Bergdorf', klein, [[84, 92, -52, -41.6], [81, 84, -52, -42.9], [76, 81, -52, -44]]),
  plot('stadt/burgruine', 'Burgruine', 'Weststadt', klein, [[-90, -74, -43, -24], [-74, -70, -43, -29.2]]),
  plot('stadt/westwald', 'Westwald', 'Weststadt', mittel, [[-118, -63.2, -24, 45], [-74, -63.2, -29.2, -24], [-118, -90, -43, -24]], { waldrand: [-72, -2.5] }),
  plot('stadt/schrebergaerten', 'Schrebergärten', 'Marktviertel', mittel, [[-29.4, -2.6, 62, 75], [14.6, 44, 62, 75]], { 'gärten': [-16, 66.4], 'gärten2': [19, 66.4] }),
  plot('stadt/tischrand', 'Tischrand', 'Marktviertel', klein, [[-46, -29.5, 62, 75], [-2.5, 14.5, 62, 75]], { pinzette: [-37, 66.2], schneemann: [6, 66.2] }),
];
