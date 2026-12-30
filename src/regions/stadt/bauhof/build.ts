import { griff } from '../../../sim/griffe.ts';
import type { Vehicle } from '../../../sim/traffic.ts';
import { aufSitz } from '../../../sim/sitz.ts';
import type { Person } from '../../../sim/people.ts';
import type { World } from '../../../sim/world.ts';
import type { Figure } from '../../../view/folk/folk.ts';
import type { Draw, Scene, Site } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { before, place, type Placed } from '../../place.ts';
import { gespann } from '../../../view/weihnachtsmann/gespann.ts';
import { klumpen } from './griffe.ts';
import { DECK, LIFT, SEATS, SLEIGH, STOOL, breakRoom, goods, rooms, shell, sleigh, spots, store, trestles, workshop } from './index.ts';

/** Bis hierher erkennt man den Schlitten hinter dem Tor. */
const NEAR = 110;
const home = (c: Vehicle): boolean => c.parked && c.lane === c.home.lane && c.s === c.home.s;

/** Der Hubtisch steht dort, wo Sepp steht: unten, unter seinen Füßen oder auf Höhe der Rampe. */
function lift(p: Person): number {
  const [x0, , z0] = spots.rampe.at;
  if (Math.abs(p.x - x0 - LIFT.x) < LIFT.w / 2 && Math.abs(p.z - z0 - LIFT.z) < LIFT.d / 2) return Math.min(DECK, Math.max(LIFT.low, p.y));
  return p.lift > 0 ? DECK : LIFT.low;
}
/** Was das Salz angeht: Solange Schnee auf den Straßen liegt, wird gestreut, und der Vorrat sinkt. */
const saltLeft = (w: World): number => 1 - 0.75 * Math.min(1, w.traffic.roadSnow());

function put<S>(site: Site, s: { readonly model: Model<S>; readonly at: readonly [number, number, number]; readonly ry: number }): Placed<S> {
  return place(site, s.model, s.at, s.ry);
}

/** Der Bauhof am Tisch */
export const scene: Scene = {
  build: (site) => {
    const ramp = put(site, spots.rampe), schuppenbau = put(site, spots.schuppen), salt = put(site, spots.salz), crane = put(site, spots.kran);
    for (const s of [spots.halle, spots.kegel, spots.schnee]) put(site, s);
    const [hx, , hz] = spots.halle.at;
    // Die Räume sind nur durch die Tore und das Fenster zu sehen, von hinten braucht sie niemand.
    const front = { seen: before(spots.halle.at, spots.halle.ry) };
    const { halle, schuppen } = spots, here = (s: Pick<typeof halle, 'at' | 'ry'>, draw: Draw): Draw => (g) => g.at(...s.at, s.ry, () => draw(g));
    const stube = site.interior(rooms.map((r) => ({ ...r, at: halle.at, ry: halle.ry }))), lager = site.interior({ ...store, at: schuppen.at, ry: schuppen.ry });
    stube(here(halle, shell))(site.g);
    for (const [dx, draw] of [[2, workshop], [0.25, trestles], [-3.6, breakRoom]] as const) site.near(hx + dx, hz, stube(here(halle, draw)), front);
    // Der Schuppen ist zu beiden Seiten offen.
    site.near(schuppen.at[0], schuppen.at[2], lager(here(schuppen, goods)));
    const ride = site.part(stube(sleigh), { until: NEAR, ...front });
    ride.position.set(hx + SLEIGH.x, SLEIGH.y, hz + SLEIGH.z);

    // Wer drinnen ist, ist draußen gerade nicht zu sehen.
    const { crew } = site.world.people.loaders, { volta } = site.world.people;
    const seated = (p: Person, [x, z, heading]: readonly [number, number, number], y: number, pose: Figure['pose'], hold: Figure['hold'] = ''): Figure =>
      ({ x: hx + x, y, z: hz + z, heading, phase: p.phase, size: p.size, coat: p.coat, hat: p.hat, pose, hold, carry: false, alpha: 0 });
    const sepp = seated(crew[0], SEATS.sepp, aufSitz(STOOL, crew[0].size), 'sitz', 'becher'), bruno = seated(crew[1], SEATS.bruno, aufSitz(STOOL, crew[1].size), 'sitz');
    const phone = seated(volta, SEATS.phone, 0.08, 'plauder', 'becher');
    /** Schlosser in der Grube, nur der Kopf und die Arme schauen heraus */
    const smith: Figure = { x: hx + SLEIGH.x, y: 0.04, z: hz + 0.95, heading: Math.PI, phase: 2.1, size: 0.95, coat: 0.33, hat: 0.12, pose: 'arbeit', hold: '', carry: false, alpha: 0 };

    const fahrt = gespann(site);

    let down = 0;
    return {
      figures: [sepp, bruno, phone, smith, ...fahrt.figuren],
      update: (w, dt, eye) => {
        fahrt.update(w, eye.calm);
        const wind = 0.25 + w.weather.wind, { loaders, volta: chefin } = w.people, [er, zweiter] = loaders.crew;
        const van = w.traffic.cars.find((c) => c.kind === 'elektro')!, plough = w.traffic.cars.find((c) => c.kind === 'räumer')!;
        crane.pose({ sway: Math.sin(w.time * 0.9) * wind, turn: Math.sin(w.time * 0.11) * 0.35 });
        // Bei Schnee auf der Straße bekommt Flocke Nachschub, bevor es losgeht.
        const goal = home(plough) && w.weather.snowfall > 0.02 ? 1 : 0;
        down += (goal - down) * Math.min(1, dt * 1.2);
        salt.pose({ fill: saltLeft(w), down, tipp: { tipps: griff(w, 'ding:salzturm').tipps, klumpen: klumpen(w), jetzt: w.time, unten: home(plough) ? 1.3 : 0.05, ruhig: eye.calm } });
        schuppenbau.pose({ lage: griff(w, 'ding:paketbeine'), jetzt: w.time, ruhig: eye.calm });
        const inside = (p: Person): number => (!p.visible && p.within === 'bauhof' ? 1 : 0), away = w.events.t.schlitten! >= 0;
        sepp.alpha = inside(er);
        bruno.alpha = inside(zweiter);
        phone.alpha = home(van) && !chefin.visible ? 1 : 0;
        smith.alpha = !away && w.hour > 7 && w.hour < 19.5 ? 1 : 0;
        ramp.pose(lift(er));
        ride.visible = !away;
      },
    };
  },
};
