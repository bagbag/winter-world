import { mausImNest } from '../../../sim/maus.ts';
import { Vector3 } from 'three';
import { TAU, damp } from '../../../core/math.ts';
import { heightAt } from '../../../world/layout.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Draw, Scene } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { before, place } from '../../place.ts';
import { WARM } from '../kit.ts';
import { feldhaus, kapsel } from './haeuser.ts';
import { BRETTER, CASE, FACE, FLOOR, HOUSE, LAGER, LAGERTÜR, LOCH, NEST, SCHILD, SHELL, STECKER, TAPE, WHEEL } from './masse.ts';
import { HALT, gekitzelt, mausImFilm, zwischen, type Maushaltung } from './mausfilm.ts';
import { MUND, arme, augenFest, augenOffen, augenZu, ausgebreitet, decke, höhle, hügel, kopf, käse, laterne, leib, mund, ohr, pfoten, polster, raum, schwanz, socke, sockeGanz } from './nest.ts';
import { GUSS, KREUZ, amStrahl, guss, hahn, kammer, kammerPlan, kreuz, rad, strahl, tropfen } from './rad.ts';
import { steg, wandkette } from './steg.ts';
import { wand } from './wand.ts';
import { HAHN, MAUS, munter } from './zustand.ts';
import { LAGERSCHILDER, hintereingang, lager, lagerPlan, lagertür, stecker, steg as brettersteg } from './westen.ts';

const TROPFEN = 6, UMLAUF = 9;
/** Vom Nest aus: Nacken der Maus und wo sie die Oberkante des Tuchs hält. Vom Nacken aus: wo die Ohren sitzen */
const HALS = [-1.55, 0.98, 0.35] as const, OHRANSATZ: readonly V3[] = [[-0.2, 0.47, -0.15], [0.57, 0.52, 0.27]];

/** Die Alte Kante: der Schnitt durch den Tisch zwischen Stadt und Meer, mit denen, die darin wohnen */
export const scene: Scene = {
  build: (site) => {
    for (const w of wand((x) => heightAt(x, 75))) { w.fern(site.g); site.near(w.x, 76, w.nah); }
    for (const draw of [steg.fern, brettersteg.fern, wandkette, hahn, strahl, stecker.fern, hintereingang.fern]) draw(site.g);
    site.near((BRETTER.x0 + BRETTER.x1) / 2, 77, brettersteg.nah);
    site.near(STECKER[0], 76, stecker.nah);
    site.near(LOCH[0], 76, hintereingang.nah);
    site.near(56, TAPE.z, steg.nah);
    place(site, feldhaus, [HOUSE.x, FLOOR, FACE], 0, 'duebel');
    place(site, kapsel, CASE, 0, 'kapsel');
    place(site, lagertür, [LAGERTÜR, FLOOR, FACE], 0, 'lager');
    const imLager = site.interior(lagerPlan), dort = (draw: Draw): Draw => imLager((g) => g.at(...LAGER, 0, () => draw(g)));
    dort(lager.fern)(site.g);
    site.near(LAGER[0], 76, dort(lager.nah), { seen: before([LAGER[0], 0, FACE], 0) });

    const imNest = site.interior(raum), drin = (draw: Draw): Draw => imNest((g) => g.at(...NEST, 0, () => draw(g)));
    drin(höhle)(site.g);
    laterne(site.g);
    // Bis zur Rückwand: Im Film schaut man auch von drinnen an ihr vorbei aufs Meer.
    const front = { seen: before([NEST[0], 0, NEST[2] + raum.box.z0], 0) };
    site.near(NEST[0], 75.4, drin(polster), front);
    const teil = (draw: Draw, x: number, y: number, z: number) => { const o = site.part(imNest(draw), front); o.position.set(NEST[0] + x, NEST[1] + y, NEST[2] + z); return o; };
    const rumpf = teil((g) => { leib(g); g.at(0, 0, 0.25, 0, () => schwanz(g)); }, 0, 0, -0.25), zudecke = teil(decke, 0, 0, -0.25), berg = teil(hügel, 0, 0, -0.25), strumpf = teil(socke, 0, 0, -0.1);
    const haupt = teil(kopf, ...HALS), augen = { zu: teil(augenZu, ...HALS), offen: teil(augenOffen, ...HALS), fest: teil(augenFest, ...HALS) }, maul = teil(mund, ...HALS), kinn = teil(pfoten, ...HALS), ohren = [teil(ohr, 0, 0, 0), teil(ohr, 0, 0, 0)] as const;
    const amHals = [haupt, ...Object.values(augen), maul, kinn, ...ohren], vorn = [teil(ausgebreitet, ...HALT), teil(arme, ...HALT)] as const;
    for (const o of vorn) o.rotation.y = -0.3;
    // Dieselbe Socke, noch unterwegs zu ihr: bei der Katze groß, im Boot so klein, dass man noch sieht, wer steuert.
    const bündel = site.part(sockeGanz);
    site.near(NEST[0], 76.2, (g) => g.at(NEST[0] - 2.75, FLOOR - 0.03, 76.3, 0, () => käse(g)));

    const inKammer = site.interior(kammerPlan);
    inKammer(kammer)(site.g);
    const mühle = site.part(inKammer(rad));
    mühle.position.set(...WHEEL);
    const dreh = site.part(kreuz), mehr = site.part(guss);
    dreh.position.set(...KREUZ);
    mehr.position.set(...GUSS);
    const perlen = Array.from({ length: TROPFEN }, () => site.part(tropfen));

    // Den Strom macht das Wasserrad (q −1): Fällt er in der Stadt aus, bleibt es hier hell.
    for (const [x, r, power] of [[WHEEL[0], 8, 1], [30, 7, 0.7], [70, 5.5, 0.6], [LAGER[0] + 1, 7.5, 0.9], [STECKER[0], 6.5, 0.7], [LOCH[0], 6, 0.9]] as const) site.lamp({ x, z: 78.2, r, color: WARM, power, q: -1 });
    // Die Laterne am Nest hängt dicht davor: So findet man die Maus auch vom Boot aus.
    site.lamp({ x: NEST[0] - 3.4, z: 77, r: 8.5, color: WARM, power: 1.3, q: -1 });
    for (const { text, at, w, h } of LAGERSCHILDER) site.sign({ text, w, h, o: { bg: '#f1e4c8', fg: '#4a2f22', border: '', px: 200 }, at: [...at], ry: 0 });
    const zettel = (text: string, x: number, y: number, z: number, wide: number, high: number, bg: string, fg: string) => site.sign({ text, w: wide, h: high, o: { bg, fg, border: '', px: 170 }, at: [x, y, z], ry: 0 });
    zettel('Bitte leise.\nHier wohnt jemand Größeres.', ...SCHILD, 2.5, 0.72, '#f1e4c8', '#5a2a20');
    zettel('Nicht vergessen:\nMeer bestellen', 36.6, -3.3, FACE + 0.12, 1.7, 1.5, '#f3d94e', '#3a3222');
    zettel('Kantenstrom.\nSolange der See reicht.', 81, -3.5, FACE + 0.42, 1.9, 0.5, '#23415c', '#ffe08a');
    zettel('Stadt ruht auf\nPapier und Zuversicht', 51.2, -1.28, SHELL + 0.09, 2.6, 0.62, '#e6dfcd', '#35312a');
    zettel('Meer noch nicht\ngeliefert', 85, -1.3, SHELL + 0.09, 2.1, 0.62, '#e6dfcd', '#35312a');

    zettel('Winter.\nBitte stecken lassen!', STECKER[0] - 2.52, STECKER[1] + 0.35, FACE + 0.12, 1.7, 0.62, '#b8322c', '#fff3d8');
    zettel('Rest vom Mittelgebirge.\nVielleicht später.', -124.5, -0.95, SHELL + 0.09, 2.5, 0.6, '#e6dfcd', '#35312a');
    zettel('Lieferanten bitte vorn,\nKäse auch hier.', LOCH[0] + 2.35, -4.2, FACE + 0.12, 1.9, 0.6, '#f1e4c8', '#5a2a20');
    zettel('Ab hier hatte er\nkeinen Leim mehr', 121.5, -3.1, FACE + 0.12, 2, 0.9, '#f3d94e', '#3a3222');

    const ab = new Vector3();
    let haltung: Maushaltung | null = null, wachheit = 0, zuletzt = -Infinity, winkel = 0;
    return {
      update: (world, dt, eye) => {
        const t = world.time;
        const offen = griff(world, HAHN).schwung, kitzel = griff(world, MAUS), ruhig = eye.calm ? 0.4 : 1;
        // Mit dt weitergezählt: Aus der Uhr gerechnet spränge das Rad, sobald der Hahn wieder zugeht.
        mühle.rotation.z = winkel = (winkel + (dt * TAU * (1 + 1.6 * offen * ruhig)) / UMLAUF) % TAU;
        dreh.rotation.z = -offen * 2.4;
        mehr.scale.set(0.9 + 0.75 * offen, 1, 0.9 + 0.75 * offen);
        perlen.forEach((o, i) => o.position.set(...amStrahl((t / 0.9 + i / TROPFEN) % 1, ((i % 3) - 1) * 0.08)));
        // Ein Atemzug in fünf Sekunden; im Schlaf zuckt ab und zu ein Ohr.
        // Nach einem Sprung der Uhr oder einem Schnitt im Film stimmt sie sofort.
        const sprung = Math.abs(t - zuletzt) > 1.5;
        if (sprung) wachheit = munter(world.hour) ? 1 : 0;
        zuletzt = t;
        wachheit = damp(wachheit, munter(world.hour) ? 1 : 0, 0.8, dt);
        const atem = Math.sin((t * TAU) / 5), zuck = Math.max(0, Math.sin(t * 0.37) - 0.985) * 60 * Math.sin(t * 26);
        const film = mausImFilm(world, eye.calm), ziel = film ?? gekitzelt(kitzel.mal, t - (kitzel.tipps.at(-1)?.zeit ?? -Infinity), eye.calm) ?? { hoch: 0.42 * wachheit, vor: 0, nick: -0.12 * wachheit, gier: 0, ohr: [-0.25, 0.32] as const, auge: wachheit < 0.5 ? 'zu' as const : 'offen' as const, maul: 0, zittert: 0, wind: 0 };
        // Der Film schneidet, sonst geht jede Haltung weich in die nächste über.
        const h = haltung = film || !haltung || sprung ? ziel : zwischen(haltung, ziel, 1 - Math.exp(-dt * 12));
        // Ist sie unterwegs, bleibt nur die Kuhle. Sie schlüpft nach hinten hinaus.
        const daheim = film ? 1 : mausImNest(world), hier = daheim > 0.02, tief = (1 - daheim) * 3.6;
        const tuch = world.regie.lage('tuch'), wolle = world.regie.lage('socke'), hält = !!tuch?.da && tuch.haltung === 'in den Pfoten';
        for (const o of [rumpf, zudecke, berg, strumpf]) {
          o.position.x = NEST[0] + h.zittert;
          o.scale.set(1 + atem * 0.006, 1 + atem * 0.022, 1 + atem * 0.012);
        }
        rumpf.position.z = zudecke.position.z = berg.position.z = NEST[2] - 0.25 - tief;
        // Bläht es sich, wächst es vom Rücken weg.
        zudecke.scale.multiplyScalar(1 + h.wind * (0.28 + 0.03 * Math.sin(t * 17) * ruhig));
        berg.scale.multiplyScalar(1 + h.wind * (0.2 + 0.03 * Math.sin(t * 17) * ruhig));
        // Ohne Tuch gibt es nichts, worunter sie sich verstecken könnte.
        const zugedeckt = !tuch || (tuch.da && tuch.haltung === 'Decke'), weg = !!h.versteckt && zugedeckt && !wolle;
        rumpf.visible = hier;
        zudecke.visible = hier && zugedeckt && !weg;
        berg.visible = hier && weg;
        for (const o of vorn) o.visible = hält;
        strumpf.visible = !!wolle && wolle.haltung === 'angezogen';
        bündel.visible = !!wolle && (wolle.haltung === 'Bündel' || wolle.haltung === 'Geschenk');
        if (wolle && bündel.visible) { bündel.position.set(wolle.x, wolle.y, wolle.z); bündel.rotation.y = wolle.ry; bündel.scale.setScalar(wolle.haltung === 'Geschenk' ? 3.1 : 0.62); }

        for (const o of amHals) {
          o.position.set(NEST[0] + HALS[0] + h.zittert, NEST[1] + HALS[1] + h.hoch + atem * 0.012, NEST[2] + HALS[2] + h.vor - tief);
          o.rotation.set(h.nick, h.gier, 0, 'YXZ');
          o.visible = hier && !weg;
        }
        for (const [k, o] of Object.entries(augen)) o.visible = hier && !weg && k === h.auge;
        kinn.visible = hier && !weg && !hält;
        maul.visible = hier && h.maul > 0.05;
        maul.position.add(ab.set(...MUND).applyEuler(haupt.rotation));
        maul.scale.setScalar(Math.max(0.01, h.maul));
        ohren.forEach((o, i) => {
          o.position.add(ab.set(...OHRANSATZ[i]!).applyEuler(haupt.rotation));
          o.rotation.set(h.ohr[0], h.gier - 0.62, i ? -h.ohr[1] : h.ohr[1] + zuck * 0.25, 'YXZ');
        });
      },
    };
  },
};
