import type { World } from './world.ts';

export type Entry = { day: number; hour: number; kind: string; text: string; weight: number };
export type Edition = { day: number; lead: Entry; items: Entry[]; ad: string; forecast: string; sky: string };

const ADS = [
  'Zu verschenken: ein Handschuh, links. Suche: ein Handschuh, links.',
  'Wer hat die große Pinzette verloren? Bitte abholen. Bitte mit Kran.',
  'Tausche drei Tannen (Flaschenbürste, kaum benutzt) gegen etwas mit Wurzeln.',
  'Modellbauklub sucht Nachwuchs. Ruhige Hände, keine großen Fragen.',
  'Eisangler gibt Kurse in Geduld. Dauer: unbestimmt.',
  'Herr Eilig verkauft Fahrkarten. Alle unbenutzt.',
  'Vermisst: eine Bratwurst. Hinweise an den Stand. Der Täter trägt Fell.',
  'Gasthof zum Tellerrand: heute Suppe. Gestern übrigens auch.',
];

/** Schreibt mit, was wirklich geschieht, und macht daraus den „Tischrand-Boten“. */
export class Chronicle {
  readonly w: World;
  entries: Entry[] = [];
  edition: Edition | null = null;
  unread = false;
  constructor(w: World) {
    this.w = w;
  }
  log(kind: string, text: string, weight = 1): void {
    // Dieselbe Meldung nicht mehrfach am selben Tag
    if (this.entries.some((e) => e.kind === kind && e.text === text && this.w.stamp - (e.day * 24 + e.hour) < 20)) return;
    this.entries.push({ day: this.w.day, hour: this.w.hour, kind, text, weight });
    if (this.entries.length > 120) this.entries.shift();
  }
  print(): Edition {
    const w = this.w;
    const recent = this.entries.filter((e) => w.stamp - (e.day * 24 + e.hour) < 26);
    const v = w.viewer;
    const eye: Entry = { day: w.day, hour: w.hour, kind: 'auge', weight: v.watched > 25 ? 6 : 2, text: v.report() };
    const kinds = new Set<string>();
    const items = [...recent, eye].sort((a, b) => b.weight - a.weight).filter((e) => {
      const seen = kinds.has(e.kind);
      kinds.add(e.kind);
      return !seen;
    });
    const p = w.parcels;
    items.push({ day: w.day, hour: w.hour, kind: 'pakete', weight: 1, text: p.complete ? 'Jedes Haus hat sein Päckchen. Die Werkstatt fegt durch.' : `${p.delivered.size} von ${p.delivered.size + w.pendingHouses} Häusern haben ihr Päckchen. ${p.list.length} sind unterwegs.` });
    const lead = items.shift()!;
    const forecast = { klar: 'Klar und knackig kalt.', wolken: 'Bedeckt, mit Aussicht auf Kakao.', schnee: 'Schnee. Danach vermutlich Schnee.', sturm: 'Sturm. Mützen festhalten.', nebel: 'Nebel. Bitte langsam staunen.' }[w.weather.kind];
    this.edition = { day: w.day, lead, items: items.slice(0, 5), ad: ADS[w.day % ADS.length]!, forecast, sky: v.phase() };
    this.unread = true;
    return this.edition;
  }
}
