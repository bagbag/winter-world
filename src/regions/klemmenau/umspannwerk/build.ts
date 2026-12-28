import type { World } from '../../../sim/world.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';
import { place } from '../../place.ts';
import type { Fuß } from '../lage.ts';
import { draehte, lagen, leitwarte, leitwarteFest, leitwarteNah, leitwartenLicht, spulenDrehung, spulenhaus } from './index.ts';
import { LEITWARTE, SPULENHAUS } from './lage.ts';

/** Runden je Sekunde, mit denen die Spule höchstens läuft oder nach einem Ausfall aufholt */
const TEMPO = 0.15;
/** Die Spule folgt der Uhr, solange ihr Viertel Strom hat. Danach holt sie den Rest der Runde auf, damit die Tür wieder zur Treppe passt. */
function spulenlauf(q: number): (w: World, dt: number) => number {
  let ist: number | undefined;
  return (w, dt) => {
    const soll = spulenDrehung(w.hour);
    if (ist === undefined) return (ist = soll);
    const rest = (((soll - ist) % 1) + 1) % 1;
    // Ein Rest knapp unter 1 ist Rundung: stehen bleiben statt eine Runde drehen
    if (rest < 1 - 1e-6) ist += Math.min(rest, TEMPO * dt * w.power.level[q]!);
    return ist;
  };
}

export const scene: Scene = {
  build: (site) => {
    const fuß = ({ x, z }: Fuß): V3 => [x, heightAt(x, z), z];
    const stube = site.interior({ at: fuß(LEITWARTE), ry: LEITWARTE.ry, ...leitwartenLicht });
    const warte: typeof leitwarte = {
      ...leitwarte,
      base: (g) => { leitwarte.base(g); stube(leitwarteFest)(g); }, detail: (g) => { leitwarte.detail(g); stube(leitwarteNah)(g); },
      // Der große Zeiger sitzt draußen auf dem Dach.
      parts: leitwarte.parts.map((p) => (p.name === 'last' ? p : { ...p, draw: stube(p.draw) })),
    };
    const bewegt = lagen.flatMap(({ key, model, at, state, haus }) => {
      const p = place(site, (key === 'leitwarte' ? warte : model) as unknown as Model<unknown>, fuß(at), at.ry, haus);
      return state ? [(w: World) => p.pose(state(w))] : [];
    });
    draehte(site.g, heightAt);
    const spule = place(site, spulenhaus, fuß(SPULENHAUS), SPULENHAUS.ry), lauf = spulenlauf(site.q);
    return {
      update: (w, dt) => {
        for (const f of bewegt) f(w);
        spule.pose({ drehung: lauf(w, dt) });
      },
    };
  },
};
