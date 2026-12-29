import { clamp, smooth } from '../../core/math.ts';
import { kielwasser, leuchten } from '../../view/wasser.ts';
import { SEA } from '../../world/table/shapes.ts';
import type { RegionScene } from '../contract.ts';
import type { Model } from '../model.ts';
import { dusk, place } from '../place.ts';
import { inselanleger } from './anleger.ts';
import { anglerboot, eisboot } from './arbeitsboote.ts';
import { bargeHull, flourBarge, nutshell, nutshellCrate, nutshellHull, type BoatState } from './boats.ts';
import { FLOTTE, mehlLadung } from './flotte.ts';
import { bridgeEnd, bridgeLink, bridgePier } from './bridge.ts';
import { scene as eiskante } from './eiskante/build.ts';
import { imFilm, kippt, wippt } from './fahrplan.ts';
import { fische } from './fische.ts';
import { scene as hafen } from './hafen/build.ts';
import { scene as kante } from './kante/build.ts';
import { scene as leuchtturm } from './leuchtturm/build.ts';
import { nothing } from './kit.ts';
import { footbridge } from './footbridge.ts';
import { moewen } from './moewen.ts';
import { ANLEGER, BRIDGE, DESK, FOOTBRIDGE, POUR, WINCH } from './masse.ts';
import { sandWinch, type WinchState } from './sandbar.ts';
import { deskBubble } from './secrets.ts';
import { walGruß } from './platsch.ts';
import { wal } from './wal.ts';
import { DOWN, UP, sandwinde } from './zustand.ts';

export const winchAt = (t: number): WinchState => ({ up: smooth(...UP, t) * smooth(DOWN[1], DOWN[0], t), tip: smooth(0.43, 0.48, t) * smooth(0.59, 0.54, t), full: t > 0.02 && t < 0.455 });

export const scene: RegionScene = {
  build: (site) => {
    const { z, link, first, last, x0, x1 } = BRIDGE;
    for (let i = first; i <= last; i++) place(site, bridgeLink(i), [i * link, 0, z]);
    for (let i = first; i < last; i++) place(site, bridgePier, [(i + 0.5) * link, 0, z]);
    place(site, bridgeEnd, [x0, 0, z], Math.PI);
    place(site, bridgeEnd, [x1, 0, z]);
    place(site, deskBubble, DESK);
    place(site, footbridge, FOOTBRIDGE.at, Math.PI / 2);
    place(site, inselanleger, ANLEGER.at);
    const winch = place(site, sandWinch, WINCH);
    // Fährt sie, ist auch der Rumpf ein bewegtes Teil. Ihre Laterne fährt mit.
    const boot: Model<BoatState & { readonly kiste: boolean }> = { ...nutshell, base: nothing, detail: nothing, lamps: [], parts: [nutshellHull, nutshellCrate, ...nutshell.parts], pose: (s) => ({ ...nutshell.pose(s), kiste: { show: s.kiste } }) };
    const kahn: Model<BoatState> = { ...flourBarge, base: nothing, detail: nothing, lamps: [], parts: [bargeHull, ...flourBarge.parts] };
    // Reihenfolge wie in FLOTTE. Fähre und Kahn tragen ihre Laterne mit.
    const nussschale = place(site, boot, [0, SEA.level, 0]), mehlkahn = place(site, kahn, [0, SEA.level, 0]), boote = [nussschale, mehlkahn, place(site, anglerboot, [0, SEA.level, 0]), place(site, eisboot, [0, SEA.level, 0])];
    for (const b of boote) b.group.rotation.order = 'YXZ';
    const lichter = [nutshell, flourBarge].map(({ lamps: [l] }) => ({ l: l!, licht: site.lamp({ x: 0, z: 0, r: l!.r, color: l!.color, power: l!.power, on: () => abend }) }));
    const fliegen = moewen(site), springen = fische(site);
    let puff = 0, abend = 0;
    return {
      update: (w, dt, eye) => {
        abend = dusk(w);
        const wind = w.weather.wind;
        FLOTTE.forEach(({ linie, halb }, i) => {
          const f = linie.wo(w), { group } = boote[i]!, s = Math.sin(f.ry), c = Math.cos(f.ry), schwer = i === 1 ? 0.4 : 1;
          group.position.set(f.x, wippt(w.time, wind), f.z);
          group.rotation.set(Math.sin(w.time * 0.7 + i) * 0.012 * schwer * (1 + 2 * wind) - 0.004 * schwer * f.tempo, f.ry, (Math.sin(w.time * 0.53 + i) * 0.02 * (1 + 2 * wind) + f.bogen * f.tempo * 0.12) * schwer + (i ? 0 : kippt(w, eye.calm)));
          const rudder = clamp(-f.bogen * 4, -0.5, 0.5);
          if (i === 0) nussschale.pose({ rudder, load: 0, kiste: imFilm(w) });
          else if (i === 1) mehlkahn.pose({ rudder, load: mehlLadung(w.hour) });
          const l = lichter[i];
          if (l) (l.licht.x = f.x + c * l.l.x + s * l.l.z), (l.licht.z = f.z - s * l.l.x + c * l.l.z);
          // Rückwärts wirft das Heck die Welle.
          kielwasser.orte.value[i]!.set(f.x, f.z, 0, Math.abs(f.tempo));
          kielwasser.kurse.value[i]!.set(f.ry + (f.tempo < 0 ? Math.PI : 0), f.bogen, halb, 0);
        });
        fliegen(w, dt);
        springen(w);
        const tief = wal(w.hour), her = w.time - walGruß(w);
        if (tief) leuchten.wo.value.set(tief.x, tief.z, tief.ry, tief.kraft);
        else leuchten.wo.value.w = 0;
        // Zweimal hell, dann klingt es ab
        leuchten.antwort.value = her > 0 && her < 5 ? smooth(5, 1.6, her) * (0.5 - 0.5 * Math.cos(Math.min(her, 2.4) * 5.24)) : 0;
        const s = winchAt(sandwinde(w).t);
        winch.pose(s);
        puff += dt;
        if (s.tip < 0.5 || puff < 0.25) return;
        puff = 0;
        site.puff(POUR.x, POUR.y, POUR.z, 0.12, 0.85, 0.7, -1, -0.8);
      },
    };
  },
  districts: { 'harzmeer/hafen': hafen, 'harzmeer/kante': kante, 'harzmeer/leuchtturm': leuchtturm, 'harzmeer/eiskante': eiskante },
};
