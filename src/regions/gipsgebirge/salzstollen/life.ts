import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { haltZeit } from '../../haltzeit.ts';
import { DIENST, at, imWetter } from '../ort.ts';
import { HOF, LAGE } from './masse.ts';
import { kippt, laedt, seitKlopfen } from './schicht.ts';

const [X, , Z] = HOF, H = (u: number, v: number): XZ => [X + u, Z + v];
/** Punkt an der Verladung, in der Kaue, im Siebhaus */
const V = (u: number, v: number): XZ => at(LAGE.verladung, u, v), K = (u: number, v: number): XZ => at(LAGE.kaue, u, v), P = (u: number, v: number): XZ => at(LAGE.siebhaus, u, v);
/** Am rechten Mast des Bahnsteigs */
export const KASTEN: Stand = { at: V(4.6, 0), face: V(4.6, 0.8) };

/** Salome horcht. Klopft es, hält sie still. Danach klopft sie höflich zurück. */
function* horchen(p: Person, a: Acting, stand: Stand | null): Script {
  const note = p.note;
  while (!a.over(p)) {
    const t = seitKlopfen(a.world.time);
    if (t < 3) yield* a.stay(p, 0.4, 'hält den Atem an. Da war es wieder', 'steh', stand?.face);
    else if (t < 7) yield* a.stay(p, 0.4, 'klopft höflich zurück', 'arbeit', stand?.face);
    else yield* a.stay(p, 0.4, note, 'schau', stand?.face);
  }
}
/** Schaufelt nur, solange wirklich eine Lore vor ihm steht. */
function* laden(p: Person, a: Acting, stand: Stand | null): Script {
  while (!a.over(p)) {
    const voll = laedt(a.world.hour);
    p.hold = voll ? 'schaufel' : '';
    yield* a.stay(p, 0.4, voll ? 'schaufelt Salz in die Lore' : 'wartet auf die nächste Lore. Sie kommt, sie hat Schienen', voll ? 'arbeit' : 'steh', stand?.face);
  }
  p.hold = '';
}
function* kippen(p: Person, a: Acting, stand: Stand | null): Script {
  while (!a.over(p)) {
    const jetzt = kippt(a.world.hour), weht = a.world.weather.kind === 'sturm';
    yield* a.stay(p, 0.4, jetzt ? 'kippt die Lore und klopft nach. Das ist nicht das Klopfen' : weht ? 'hält die Mütze fest. Die Loren kommen auch bei Sturm' : 'winkt die nächste Lore heran', jetzt ? 'arbeit' : weht ? 'festhalten' : 'steh', stand?.face);
  }
}

const ZÄHLT = 'zählt am Förderturm die Körbe. Es sind so viele wie gestern';
const WARTET = ['wartet auf den Langen Samstag. Gleich, hat er gesagt', 'hält den Löffel bereit, falls ein Zug kommt'] as const;
/** Steht der Lange Samstag darunter, löffelt er. Der Löffel selbst bewegt sich in build.ts. */
function* loeffeln(p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world, da = (): boolean => haltZeit(w, 'ort:oberputz') >= 0;
  for (let i = 0; !a.over(p); i++) {
    for (const end = w.time + 40; w.time < end && !da() && !a.over(p); ) yield* a.stay(p, 0.4, WARTET[i % WARTET.length]!, 'sitz', stand?.face);
    while (da() && !a.over(p)) yield* a.stay(p, 0.4, 'löffelt dem Langen Samstag Salz auf. Zwei Löffel, nicht drei', 'sitz', stand?.face);
  }
}

const feierabend = (von: number, schlaf: number): PlanStep[] => [{ hour: von, text: 'hat Feierabend', unterwegs: true, visit: ['sitzen', 'schauen', 'kaufen'] }, { hour: schlaf, text: 'schläft', at: 'heim', asleep: true }];
const PAUSE: PlanStep = { hour: 14.1, text: 'macht Pause in der Kaue', visit: 'gipsgebirge/salzstollen:pause' };
const EIN: readonly XZ[] = [H(2.4, 1.2), H(2.3, -2.5)];
export const life: Life = {
  people: [
    { name: 'Steigerin Salome', home: 'hohlkehle', coat: 0.93, hat: 0.95, day: [
      { hour: 5.6, text: 'nimmt den Helm mit der Lampe vom Haken', visit: 'gipsgebirge/salzstollen:kaue' },
      { hour: 6.1, text: 'horcht am Glas', visit: 'gipsgebirge/salzstollen:horchplatz' },
      { hour: 8.5, text: 'horcht an der Rückwand', visit: 'gipsgebirge/salzstollen:rueckwand' },
      { hour: 11, text: 'zählt am Förderturm', visit: 'gipsgebirge/salzstollen:zaehlen' },
      { hour: 15, text: 'hakt den Frachtbrief ab', visit: 'gipsgebirge/salzstollen:frachtbrief' },
      { hour: 17.6, text: 'horcht am Spachtelturm', visit: 'gipsgebirge/reissverschlussbahn:turmwand' },
      ...feierabend(18.6, 21),
    ] },
    { name: 'Kipper Lorenz', home: 'rauputz', coat: 0.55, hat: 0.12, day: [{ hour: 5.9, text: 'kippt Loren', visit: 'gipsgebirge/salzstollen:trichter' }, { ...PAUSE, hour: 14.3 }, ...feierabend(15.2, 20.8)] },
    { name: 'Hauer Grob', home: 'rauputz', coat: 0.08, hat: 0.1, day: [{ hour: 5.9, text: 'belädt Loren', visit: 'gipsgebirge/salzstollen:kammer' }, PAUSE, ...feierabend(15, 20.6)] },
    { name: 'Hauer Fein', home: 'hohlkehle', coat: 0.66, hat: 0.55, day: [{ hour: 5.95, text: 'belädt Loren', visit: 'gipsgebirge/salzstollen:kammer' }, PAUSE, ...feierabend(14.9, 21.2)] },
    { name: 'Packerin Prise', home: 'gesims', coat: 0.3, hat: 0.6, day: [{ hour: 6.95, text: 'packt Salz ab', visit: 'gipsgebirge/salzstollen:packtisch' }, ...feierabend(15, 21.4)] },
    { name: 'Kranführer Löffler', home: 'stuckrose', coat: 0.15, hat: 0.7, day: [{ hour: 8, text: 'wartet auf den Güterzug', visit: 'gipsgebirge/salzstollen:kran' }, ...feierabend(16, 21)] },
  ],
  offers: [
    { ...DIENST, id: 'gipsgebirge/salzstollen:kaue', kind: 'helfen', node: 'kaue', room: [{ at: K(2.6, 3.1), face: K(2.9, 0) }], roofed: true, pose: 'arbeit', notes: ['nimmt den Helm mit der Lampe vom Haken'] },
    // Das Glas hängt hoch, deshalb steht sie auf dem Korken.
    { ...DIENST, id: 'gipsgebirge/salzstollen:horchplatz', kind: 'helfen', node: 'horchplatz', room: [{ at: H(5.08, 1.05), face: H(5.05, -1), lift: 0.42 }], roofed: true, notes: ['horcht am Glas und macht einen Strich', 'horcht am Glas. Der Berg gibt an, nichts zu wissen'], script: horchen },
    { ...DIENST, id: 'gipsgebirge/salzstollen:rueckwand', kind: 'helfen', node: 'mund', room: [{ at: H(0.3, -7.5), face: H(0.3, -9), via: [...EIN, H(2.6, -5.9), H(1.6, -7)] }], roofed: true, hold: 'laterne', notes: ['legt das Ohr an die Rückwand'], script: horchen },
    { ...DIENST, id: 'gipsgebirge/salzstollen:zaehlen', kind: 'helfen', node: 'turm', room: [{ at: H(-11.6, 6.3), face: H(-14.5, 3) }], roofed: true, hold: 'brief', notes: [ZÄHLT], script: imWetter([ZÄHLT], 'schau', 'hält den Helm fest und zählt im Kopf weiter', 'brief') },
    { ...DIENST, id: 'gipsgebirge/salzstollen:frachtbrief', kind: 'helfen', node: 'bahnsteig', room: [{ at: V(2.6, 0.5), face: V(2.6, -1.2) }], hold: 'brief', pose: 'schau', notes: ['hakt den Frachtbrief ab und legt das Ohr an die Salzsäcke'] },
    // Die Loren halten auch bei Sturm nicht an, also bleibt er.
    { ...DIENST, id: 'gipsgebirge/salzstollen:trichter', kind: 'helfen', node: 'trichter', room: [{ at: H(-18.35, 6.25), face: H(-19.8, 6.4) }], roofed: true, notes: ['winkt die nächste Lore heran'], script: kippen },
    { ...DIENST, id: 'gipsgebirge/salzstollen:kammer', kind: 'helfen', node: 'mund', room: [{ at: H(2, -4.9), face: H(0.2, -5.3), via: EIN }, { at: H(-2, -4.9), face: H(-0.2, -5.3), via: [...EIN, H(2.7, -5.8), H(1.3, -7), H(-1.3, -7)] }], roofed: true, notes: ['wartet auf die nächste Lore'], script: laden },
    { ...DIENST, id: 'gipsgebirge/salzstollen:packtisch', kind: 'helfen', node: 'packtisch', room: [{ at: P(0.35, 0.62), face: P(0.3, 3), via: [P(1.72, 2.9), P(1.68, 0.8)] }], roofed: true, pose: 'arbeit', notes: ['beschriftet Tüten: grob, fein, beleidigt', 'wiegt eine Prise nach. Es war eine Prise'] },
    { ...DIENST, id: 'gipsgebirge/salzstollen:kran', kind: 'helfen', node: 'bahnsteig', room: [{ at: V(-0.92, 0.65), face: V(-0.3, -1.5), via: [V(2.6, 1.05), V(-0.4, 1.2)], sitz: 0.78 }], pose: 'sitz', notes: [WARTET[0]], script: loeffeln },
    { id: 'gipsgebirge/salzstollen:pause', kind: 'essen', node: 'kaue', roofed: true, room: [{ at: K(-2.9, 0.75), face: K(-1.7, 0.75), via: [K(-2.9, 1)], sitz: 0.4 }, { at: K(-1.5, 1.6), face: K(-1.6, 0.4), via: [K(-1.5, 3.2)], sitz: 0.4 }, { at: K(-0.4, 0.75), face: K(-1.7, 0.75), via: [K(-0.4, 3.2)], sitz: 0.4 }], pose: 'sitz', hold: 'brot', stay: [16, 24], appeal: () => 0, notes: ['isst Stollen im Stollen', 'sucht im Christstollen eine Rosine. Der Aushang behält recht'] },
  ],
};
