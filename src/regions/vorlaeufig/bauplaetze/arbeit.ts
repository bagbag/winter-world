import { lerp } from '../../../core/math.ts';
import type { Hold, Pose } from '../../../sim/people.ts';
import { LOOSE, ease, lift, stepAt, within, type Step } from './ablauf.ts';
import { FY, GATE, GERUEST, HX, HZ, bretter, tuerX, type Masse } from './masse.ts';

/** Wer bei welchem Schritt wo steht. Alles in Koordinaten des Grundstücks, allein aus dem Stand des Baus. */
export type Rolle = 'polier' | 'vorn' | 'offen';
export type Posten = {
  readonly at: readonly [x: number, z: number]; readonly face: readonly [x: number, z: number];
  readonly pose: Pose; readonly note: string; readonly hold?: Hold;
  /** Höhe über dem Boden, wenn jemand auf dem Gerüst oder der Bodenplatte steht */
  readonly hoch?: number;
};
/** Seite der offenen Wand: 1 zur Allee, −1 zum Garten */
export const seite = (m: Masse): 1 | -1 => (m.offen === 'vorn' ? 1 : -1);
/** Wie weit ein Teil von Hand an seinen Platz geschoben ist, 0…1 */
const push = (bau: number, s: Step): number => ease(LOOSE, 1, lift(within(bau, s)));
/** Ab hier ist das Band am neuen Haus durch. */
const offiziell = (bau: number): boolean => within(bau, 'einzug') > 0.75;
/** Von wo man auf das Gerüst klettert */
export const aufstieg = (m: Masse): readonly [x: number, z: number] => [HX - seite(m) * (m.w / 2 + 0.85), HZ + seite(m) * (m.d / 2 + GERUEST + 0.35)];

const POLIER: Record<Step, string> = {
  zeichnung: 'wartet auf den letzten Strich', platte: 'dirigiert die Bodenplatte', holz: 'zählt die Leisten in der Luft', 'rahmen-r': 'sagt „noch ein Stück“', 'rahmen-l': 'sagt „noch ein Stück“, nur andersherum',
  pfetten: 'dirigiert den Dachstuhl', bausatz: 'bestellt ein Haus, vier bis acht Jahre', 'wand-links': 'winkt die linke Wand ein', 'wand-rechts': 'winkt die rechte Wand ein', 'wand-fest': 'winkt die Wand mit der Nummer ein',
  'dach-h': 'dirigiert die hintere Dachhälfte', 'dach-v': 'dirigiert die vordere Dachhälfte', kamin: 'dirigiert den Kamin. Piano', moebel: 'dirigiert ein Sofa', 'wand-offen': 'winkt die letzte Wand ein. Drinnen winkt niemand mehr',
  geruest: 'dirigiert das Gerüst', abkleben: 'sucht den Anfang vom Klebeband', 'farbe-0': 'hält Abstand zur Farbe', 'farbe-1': 'hält Abstand zur Farbe', 'farbe-2': 'hält Abstand zur Farbe', 'farbe-3': 'hält Abstand zur Farbe',
  dachfarbe: 'sieht das Dach rot werden, oder was bestellt war', 'geruest-ab': 'dirigiert das Gerüst wieder fort', schnee: 'nimmt den Schnee ab. Er ist kalt genug', licht: 'fragt, ob jemand den Schalter findet', garten: 'dirigiert einen Vorgarten', einzug: 'zählt nach, ob es ein Haus ist',
};
const HEBT = new Set<Step>(['platte', 'holz', 'rahmen-r', 'rahmen-l', 'pfetten', 'bausatz', 'wand-links', 'wand-rechts', 'wand-fest', 'dach-h', 'dach-v', 'kamin', 'moebel', 'wand-offen', 'geruest', 'geruest-ab', 'garten']);

/** Steht am Gehweg und führt den Kran wie eine Kapelle. */
function polier(bau: number, s: Step): Posten {
  if (s === 'einzug' && offiziell(bau)) return { at: [4.4, 6.5], face: [HX, HZ], pose: 'klatscht', note: 'klatscht im Takt' };
  const t = within(bau, s);
  return { at: [4.4, 6.5], face: [HX + 2, HZ], pose: HEBT.has(s) && t > 0.04 && t < 0.96 ? 'dirigiert' : 'schau', note: POLIER[s] };
}

/** Zur Allee hin: rückt an, was der Kran absetzt, und führt dort den Pinsel. */
function vorn(m: Masse, bau: number, s: Step): Posten {
  const x0 = HX - m.w / 2, x1 = HX + m.w / 2, z1 = HZ + m.d / 2, links = [x0 - 0.4, z1 + 2.1] as const, rechts = [x1 + 0.4, z1 + 2] as const, frei = [0.2, 4.4] as const, dach = [HX, HZ] as const;
  const schaut = (note: string): Posten => ({ at: frei, face: dach, pose: 'schau', note });
  const rueckt = (at: Posten['at'], face: Posten['face'], note: string): Posten => (within(bau, s) > 0.6 ? { at, face, pose: 'arbeit', note } : { at, face, pose: 'schau', note: 'wartet, dass etwas herunterkommt' });
  switch (s) {
    case 'zeichnung': return { at: frei, face: dach, pose: 'steh', hold: 'becher', note: 'tritt nicht auf die Wand' };
    case 'platte': case 'holz': case 'pfetten': return rueckt([HX, z1 + 1.9], dach, s === 'platte' ? 'rückt die Bodenplatte gerade' : 'rückt Leisten zurecht');
    case 'rahmen-r': return rueckt(rechts, [x1, z1], 'hält den rechten Rahmen fest');
    case 'rahmen-l': return rueckt(links, [x0, z1], 'hält den linken Rahmen fest');
    case 'wand-links': return rueckt(links, [x0, HZ], 'rückt die linke Wand an');
    case 'wand-rechts': return rueckt(rechts, [x1, HZ], 'rückt die rechte Wand an');
    case 'wand-fest':
      if (m.offen === 'vorn') return schaut('hört hinten eine Wand einrasten');
      return { ...rueckt([HX, z1 + 0.5 + 1.3 * (1 - push(bau, s))], dach, 'schiebt die Wand mit der Schulter'), ...(within(bau, s) < 0.6 && { at: [HX, z1 + 2.4] }) };
    case 'bausatz': return schaut('sucht die Anleitung. Es gibt keine');
    case 'dach-h': case 'dach-v': return schaut('zieht den Kopf ein, vorsorglich');
    case 'kamin': return schaut('hält den Kamin für schief. Er ist es');
    case 'moebel': return schaut(m.offen === 'vorn' ? 'hält dem Sofa den Weg frei' : 'hört hinten das Sofa hineingehen');
    case 'wand-offen': return schaut('ruft „passt!“, bevor es passt');
    case 'geruest': case 'geruest-ab': return schaut('zählt die Zahnstocher');
    case 'abkleben': return { at: links, face: [x0, z1], pose: 'arbeit', note: 'klebt ab, was weiß bleiben soll' };
    case 'farbe-0': return m.offen === 'vorn' ? schaut('rührt Farbe') : { at: [HX, z1 + 1.55], face: dach, pose: 'arbeit', note: 'führt den großen Pinsel, oder er führt' };
    case 'farbe-1': return { at: rechts, face: [x1, HZ], pose: 'arbeit', note: 'streicht um die Ecke' };
    case 'farbe-2': return m.offen === 'vorn' ? schaut('wartet, bis der Pinsel zurückkommt') : schaut('hört hinten jemanden pfeifen und streichen');
    case 'farbe-3': return { at: links, face: [x0, HZ], pose: 'arbeit', note: 'streicht um die andere Ecke' };
    case 'dachfarbe': return schaut('fragt, wer da oben streicht');
    case 'schnee': return { at: [0.2, 4.4], face: [HX, 3], pose: 'arbeit', hold: 'schaufel', note: 'schippt den Schnee, der eben geliefert wurde' };
    case 'licht': return schaut('sagt „jetzt“');
    case 'garten': return { at: [tuerX(m) - 1.7, GATE - 0.6], face: [tuerX(m), GATE], pose: within(bau, s) > 0.6 ? 'arbeit' : 'schau', note: 'stellt den Vorgarten gerade' };
    case 'einzug': return { at: [m.doorAt < 0 ? -1.2 : -5.4, 6.8], face: [tuerX(m), GATE], pose: offiziell(bau) ? 'klatscht' : 'steh', note: offiziell(bau) ? 'klatscht mit Handschuhen' : 'wischt sich die Hände an der Hose ab' };
  }
}

/** An der offenen Wand: schiebt Möbel und letzte Wand hinein und streicht vom Gerüst aus. */
function offen(m: Masse, bau: number, s: Step): Posten {
  const q = seite(m), ze = HZ + q * (m.d / 2), dach = [HX, HZ] as const, hinten = q < 0;
  const steht = (pose: Pose, note: string, k = 2.4, x = HX): Posten => ({ at: [x, ze + q * k], face: dach, pose, note });
  const oben = s === 'abkleben' || s.startsWith('farbe-') || (s === 'dachfarbe' && within(bau, s) < 0.75);
  if (oben) {
    const eigen = s === (hinten ? 'farbe-2' : 'farbe-0'), k = within(bau, s), r = m.w / 2 - 0.4;
    // Der Farbtopf steht auf dem Brett rechts, so weit geht niemand.
    const x = eigen ? lerp(-r, 0.6, 0.5 - 0.5 * Math.cos(k * Math.PI * 5)) : s === 'abkleben' ? lerp(-r, 0.4, k) : -0.4;
    return {
      at: [HX + q * x, ze + q * (GERUEST + 0.35)], face: [HX + q * x, HZ], hoch: bretter(m).at(-1)! + 0.07, pose: eigen || s === 'abkleben' ? 'arbeit' : 'schau',
      note: eigen ? 'streicht die Aussicht zu' : s === 'abkleben' ? 'klebt die Fenster ab, auch die von innen schönen' : 'wartet oben, bis die anderen Seiten dran waren',
    };
  }
  switch (s) {
    case 'zeichnung': return { ...steht('steh', 'fragt, wo hinten ist', 3), hold: 'becher' };
    case 'rahmen-r': case 'rahmen-l': return steht('arbeit', 'hält gegen', 1.2, HX + (s === 'rahmen-r' ? 1 : -1) * (m.w / 2 - 0.3));
    case 'pfetten': return steht('schau', 'sieht den Himmel durch das Dach. Noch');
    case 'moebel': {
      // Vor dem Schieben landet das Sofa genau hier.
      const da = within(bau, s) > 0.6, k = 0.45 + (m.d / 2 + 1.6) * (1 - push(bau, s)) + 1.45, z = HZ + q * k;
      return da ? { at: [HX, z], face: dach, pose: 'arbeit', note: 'schiebt ein ganzes Wohnzimmer', ...(k < m.d / 2 + 0.4 && { hoch: FY + 0.04 }) } : steht('schau', 'macht dem Sofa Platz', 1.6, HX + q * (m.w / 2 + 0.2));
    }
    case 'wand-offen': return within(bau, s) > 0.6 ? steht('arbeit', 'schiebt die letzte Wand zu', 0.5 + 1.3 * (1 - push(bau, s))) : steht('schau', 'sagt dem Sessel auf Wiedersehen');
    case 'geruest': case 'geruest-ab': case 'dachfarbe': return steht('schau', 'steht dort, wo kein Gerüst steht', 3);
    case 'schnee': return { ...steht('arbeit', 'klopft den Schnee fest', 2.2), hold: 'schaufel' };
    case 'einzug': return steht(offiziell(bau) ? 'klatscht' : 'steh', hinten ? 'verpasst die Einweihung, weil sie vorn ist' : 'steht zum ersten Mal auf der richtigen Seite', hinten ? 2.4 : 5.9, hinten ? HX : HX + 2.4);
    default: return steht('schau', hinten ? 'sieht ins Haus hinein und durch' : 'hält die Tür auf, die noch kommt');
  }
}

export function posten(rolle: Rolle, m: Masse, bau: number): Posten {
  const s = stepAt(bau);
  return rolle === 'polier' ? polier(bau, s) : rolle === 'vorn' ? vorn(m, bau, s) : offen(m, bau, s);
}

/** Der Sessel in der offenen Stube: Sitz, Blick und der Weg um Tisch und Kiste */
export function sessel(m: Masse): { readonly at: readonly [number, number]; readonly face: readonly [number, number]; readonly davor: readonly [number, number]; readonly schwelle: readonly [number, number] } {
  const q = seite(m), z = HZ + q * 0.45, x = HX - q * 0.75;
  return { at: [x + q * 0.08, z + q * 0.24], face: [x + q * 1.4, z + q * 4], davor: [x - q * 0.05, z + q * 1.1], schwelle: [x - q * 0.1, HZ + q * (m.d / 2 + 0.7)] };
}
