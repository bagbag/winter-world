import { smooth } from '../../../core/math.ts';
import { pose as pathPose } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Draw, InteriorPlan, Level, Scene, Site } from '../../contract.ts';
import type { Model, Part } from '../../model.ts';
import { before, place, type Placed } from '../../place.ts';
import type { Lage } from '../ort.ts';
import type { LoeffelState } from './verladung.ts';
import { KIPPE, LADEN, gleis, lore, lorenweg, schwellen, spots } from './index.ts';
import { BACK, KAMMERTEILE, kammerFest, kammerLicht, kammerNah } from './kammer.ts';
import { kaueFest, kaueNah, kauenlicht } from './kauenraum.ts';
import { HOF } from './masse.ts';
import { packFest, packNah, packlicht } from './packraum.ts';
import { BELADEN, FRUEH, KIPPEN, KLOPFEN, LOREN, arbeitet, packt, runde, schicht, seitKlopfen } from './schicht.ts';

const [X, Y, Z] = HOF;
const packhouse: Level = (w) => (w.daylight < 0.45 && w.hour > 5.5 && w.hour < 22 ? 1 : 0);

/** Loren stehen kurz zum Beladen und zum Kippen. Weg und Füllung allein aus dem Anteil `u` der Runde. */
function round(u: number): { s: number; fill: number; tip: number } {
  const there = KIPPE + lorenweg.len - LADEN, back = LADEN - KIPPE;
  const [von, bis] = KIPPEN;
  if (u < BELADEN) return { s: LADEN, fill: u / BELADEN, tip: 0 };
  if (u < von) return { s: LADEN + there * smooth(BELADEN, von, u), fill: 1, tip: 0 };
  if (u < bis) return { s: KIPPE, fill: 1 - smooth(0.53, 0.57, u), tip: smooth(0.52, 0.55, u) * (1 - smooth(0.57, 0.6, u)) };
  return { s: KIPPE + back * smooth(bis, 1, u), fill: 0, tip: 0 };
}
/** Klopfzeichen, klingt je Schlag ab */
const knock = (w: World): number => Math.max(0, ...KLOPFEN.schlaege.map((b) => { const d = seitKlopfen(w.time) - b; return d < 0 ? 0 : 1 - d / 0.4; }));
/** Zwei Löffel Salz, solange der Lange Samstag hält und Löffler im Kran sitzt. Sonst wartet der Löffel über dem Haufen. */
function schaufeln({ ring: { line }, people: { visits } }: World): LoeffelState {
  const zug = line.vehicles.find((v) => v.id === 'fahrzeug:samstag'), hier = zug?.state === 'hält' && line.stopOf(zug)?.place === 'ort:oberputz';
  const t = hier && visits.at('gipsgebirge/salzstollen:kran').length ? (zug.timer - 1) / 6 : -1, u = t % 1;
  if (t < 0 || t >= 2) return { slew: 0, dip: 0, roll: 0, loaded: false };
  return { dip: smooth(0, 0.12, u) - smooth(0.13, 0.26, u), slew: smooth(0.26, 0.52, u) - smooth(0.76, 1, u), roll: smooth(0.56, 0.66, u) - smooth(0.69, 0.76, u), loaded: u > 0.12 && u < 0.63 };
}
/** Vorrat aus K3: Der Bauhof streut, solange Schnee auf den Straßen liegt. */
const stock = (w: World): number => 1 - 0.6 * Math.min(1, w.traffic.roadSnow());

/** Untergestell und Mulde fahren gemeinsam, deshalb ist auch das Unbewegte der Lore ein Teil. */
const rolling = (() => {
  const chassis = (g: Geo): void => { lore.base(g); lore.detail(g); };
  return { ...lore, base: () => {}, detail: () => {}, parts: [{ name: 'gestell', at: [0, 0, 0] as const, draw: chassis }, ...lore.parts] };
})();

function put<S>(site: Site, { model, lage: [x, y, z, ry] }: { readonly model: Model<S>; readonly lage: Lage }, lit?: Level): Placed<S> {
  return place(site, model, [x, y, z], ry, lit);
}

/** Vorn offener Raum in einem Bauwerk: `fest` ist von weitem zu sehen und trägt Leute, `nah` sieht nur, wer hineinschaut. Die Teile `innen` nehmen sein Licht an. */
function mitRaum<S>(site: Site, { model, lage }: { readonly model: Model<S>; readonly lage: Lage }, plan: InteriorPlan, fest: Draw, nah: Draw, innen: readonly string[]): { readonly model: Model<S>; readonly lage: Lage } {
  const [x, y, z, ry] = lage, at = [x, y, z] as const, licht = site.interior({ ...plan, at, ry }), hier = (draw: Draw): Draw => licht((g) => g.at(x, y, z, ry, () => draw(g)));
  hier(fest)(site.g);
  site.near(x, z, hier(nah), { seen: before(at, ry) });
  return { lage, model: { ...model, parts: model.parts.map((p): Part => (innen.includes(p.name) ? { ...p, draw: licht(p.draw) } : p)) } };
}

/** Salzstollen mit Lorenhof und Verladung, dazu das Drahtfenster */
export const scene: Scene = {
  build: (site) => {
    const { model, lage } = spots.stollen, mund = [X, Y, Z] as const;
    const kammer = site.interior({ ...kammerLicht, at: mund }), hier = (draw: Draw): Draw => kammer((g) => g.at(X, Y, Z, 0, () => draw(g)));
    hier(kammerFest)(site.g);
    hier(gleis)(site.g);
    site.near(X, Z, hier(schwellen));
    site.near(X, Z - 4, hier(kammerNah), { seen: before([X, Y, Z + BACK], 0) });
    const mine = put(site, { lage, model: { ...model, parts: model.parts.map((p) => (KAMMERTEILE.has(p.name) ? { ...p, draw: kammer(p.draw) } : p)) } }), tower = put(site, spots.turm), house = put(site, mitRaum(site, spots.siebhaus, packlicht, packFest, packNah, ['siebe', 'mittelsieb']), packhouse), heap = put(site, spots.haufen);
    const crane = put(site, spots.verladung), hut = put(site, mitRaum(site, spots.kaue, kauenlicht, kaueFest, kaueNah, ['helme', 'fäden', 'salome', 'salomes faden'])), window = put(site, spots.drahtfenster);
    put(site, spots.hof);
    // Die Loren fahren bis in die Kammer.
    const inside = { ...rolling, parts: rolling.parts.map((p) => ({ ...p, draw: kammer(p.draw) })) };
    const cars = Array.from({ length: LOREN }, () => place(site, inside, [X, Y, Z]));

    const o = pathPose();
    return {
      update: (w) => {
        const u = schicht(w.hour);
        cars.forEach((c, i) => {
          const r = round(runde(w.hour, i));
          lorenweg.at(r.s, o);
          c.group.position.set(X + o.x, Y, Z + o.z);
          c.group.rotation.set(0, Math.atan2(o.dx, o.dz), 0);
          c.pose(r);
        });
        // Bis zum Durchbruch (G5) horcht Salome; erst danach sieht man die Ringzüge dahinter.
        mine.pose({ stage: 0, step: 0, knock: knock(w) });
        tower.pose({ lift: 0.5 - 0.5 * Math.cos(u * 12 * Math.PI * 2), fill: 0.75 - 0.35 * (1 - u) * u * 4 });
        house.pose({ run: packt(w.hour) ? w.time * 1.1 : 0, flow: packt(w.hour) });
        heap.pose(stock(w));
        crane.pose(schaufeln(w));
        // Salome nimmt ihren Helm mit heim: Wände gibt es dort auch.
        hut.pose({ shift: arbeitet(w.hour), salome: w.hour > FRUEH && w.hour < 22, pull: 1 - smooth(5.4, 5.7, w.hour) * (1 - smooth(6.3, 6.6, w.hour)) - smooth(13.7, 14, w.hour) * (1 - smooth(14.6, 14.9, w.hour)) });
        window.pose({ hour: w.hour });
      },
    };
  },
};
