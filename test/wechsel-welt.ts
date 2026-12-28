import type { World } from '../src/sim/world.ts';
import { Vorlauf } from '../src/vorlauf.ts';

/** Zwei Welten, die sich in allem unterscheiden, was man sieht: Mittag bei klarem Wetter, dunkler Abend mit Schnee und Stromausfall. */
export const eigene = (): Vorlauf => new Vorlauf((w) => {
  w.hour = 12.5;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
}, 25);
export const fremde = (): Vorlauf => new Vorlauf((w) => {
  w.day = 3;
  w.hour = 21.4;
  w.weather.auto = false;
  w.weather.set('schnee', 1e9);
}, 40, (w, t) => {
  if (t === 20) w.power.failed[3] = true;
});
/** Alles, was sich in einer Welt bewegt, leuchtet oder merkt */
export function lage(w: World): unknown {
  const { people, rail, ring, traffic, power, weather, events, parcels, workshop, market, cable, day, hour, time } = w;
  return structuredClone({
    day, hour, time, cable, power: [power.level, power.failed, power.working], events: events.t, music: market.music, stories: w.stories.told(),
    weather: [weather.kind, weather.cloud, weather.cover, weather.snowfall, weather.wind],
    people: people.list.map((p) => [p.name, p.x, p.y, p.z, p.heading, p.pose, p.hold, p.alpha, p.visible, p.inside, p.awake, p.within, p.aboard, p.note]),
    rail: rail.trains.map((t) => [t.edge, t.s, t.v, t.state, t.timer]), ring: [ring.line.vehicles.map((v) => [v.s, v.v, v.state, v.timer]), ring.freight.wagon],
    cars: traffic.cars.map((c) => [c.s, c.v, c.lat, c.parked, c.light, c.note]), elves: workshop.elves.map((e) => [e.x, e.y, e.z, e.pose, e.hold]),
    parcels: [parcels.list.map((p) => [p.state, p.t, p.carrier]), [...parcels.delivered]],
  });
}
