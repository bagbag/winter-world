import type { HousePlan, RegionPlan } from '../contract.ts';
import { plan as aufklappbuch } from './aufklappbuch/plan.ts';
import { plan as bibliothek } from './bibliothek/plan.ts';
import { plan as buchstabenweide } from './buchstabenweide/plan.ts';
import { plan as druckerei } from './druckerei/plan.ts';
import { punkt } from './ort.ts';
import { plan as papiermuehle } from './papiermuehle/plan.ts';
import { STAND } from './papiermuehle/masse.ts';
import { plan as stempelstelle } from './stempelstelle/plan.ts';
import { plots } from './plots.ts';

/** Vier kleine Häuser an der Gasse zwischen Kreuzung und Gleis, die Türen nach Süden */
const haus = (key: string, name: string, x: number, style: HousePlan['style'], hue: number, floors: number, gable: boolean): HousePlan =>
  ({ key, name, x, z: -139, ry: 0, w: 4, d: 4, floors, style, hue, roof: hue, gable, role: 'wohn' });

export const plan: RegionPlan = {
  key: 'buecherkuppen', plots,
  // Getretenes Papier
  trail: { color: 0x9c7f55, width: 1.5 },
  places: [],
  houses: [
    haus('randnotiz', 'Haus Randnotiz', -264, 'putz', 0.15, 1, true), haus('bogen', 'Haus Bogen', -257, 'fachwerk', 0.6, 2, true),
    haus('satzspiegel', 'Haus Satzspiegel', -250, 'backstein', 0.35, 2, false), haus('zeilenend', 'Haus Zeilenend', -243, 'holz', 0.8, 2, true),
  ],
  walk: {
    // Der Halt liegt nördlich des Gleises: Von dort erreicht man alles, ohne den Ring zu queren.
    nodes: {
      /** Jenseits des Gleises, am Rand der Landstraße; den Übergang nennt regions/network.ts */
      landstraße: [-216.2, -113.8],
      /** Gleich südlich des Übergangs geht es links zum Buch und rechts zur Straße. */
      buchweg: [-228.6, -126.3],
      eselsohr: [-231, -134.6], kreuzung: [-246, -147], gabel: [-262, -146.8], hinterweg: [-253.2, -165.5],
      /** Zwischen Druckerei und Buchstabenweide, beide knüpfen hier an. */
      weidenweg: [-210, -158.2],
      gasse1: [-264, -132.6], gasse2: [-257, -132.8], gasse3: [-250, -133], gasse4: [-243, -133.2],
      /** Oben auf dem Hochstapel neben der Rampe. Hinauf führt der Weg der Papiermühle, oben arbeitet die Bibliothek. */
      fliegerrampe: punkt(STAND.hochstapel, -4.2, 4.2),
    },
    links: [
      { a: 'eselsohr', b: 'kreuzung' }, { a: 'kreuzung', b: 'gabel' }, { a: 'buchweg', b: 'landstraße', mid: [[-223, -118.5]] },
      { a: 'eselsohr', b: 'gasse4' }, { a: 'gasse4', b: 'gasse3' }, { a: 'gasse3', b: 'gasse2' }, { a: 'gasse2', b: 'gasse1' },
      { a: 'tür:randnotiz', b: 'gasse1' }, { a: 'tür:bogen', b: 'gasse2' }, { a: 'tür:satzspiegel', b: 'gasse3' }, { a: 'tür:zeilenend', b: 'gasse4' },
    ],
  },
  districts: { 'buecherkuppen/aufklappbuch': aufklappbuch, 'buecherkuppen/buchstabenweide': buchstabenweide, 'buecherkuppen/papiermuehle': papiermuehle, 'buecherkuppen/druckerei': druckerei, 'buecherkuppen/bibliothek': bibliothek, 'buecherkuppen/stempelstelle': stempelstelle },
};
