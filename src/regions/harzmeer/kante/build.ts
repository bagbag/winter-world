import { TAU, damp } from '../../../core/math.ts';
import { heightAt } from '../../../world/layout.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Draw, Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import { WARM } from '../kit.ts';
import { feldhaus, kapsel } from './haeuser.ts';
import { BRETTER, CASE, FACE, FLOOR, HOUSE, LAGER, LAGERTÜR, LOCH, NEST, SCHILD, SHELL, STECKER, TAPE, WHEEL } from './masse.ts';
import { höhle, käse, laterne, ohr, polster, raum, rumpf, schläft, schwanz, wach } from './nest.ts';
import { GUSS, KREUZ, amStrahl, guss, hahn, kammer, kammerPlan, kreuz, rad, strahl, tropfen } from './rad.ts';
import { steg, wandkette } from './steg.ts';
import { wand } from './wand.ts';
import { HAHN, MAUS, munter } from './zustand.ts';
import { LAGERSCHILDER, hintereingang, lager, lagerPlan, lagertür, stecker, steg as brettersteg } from './westen.ts';

const TROPFEN = 6, UMLAUF = 9;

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
    const front = { seen: before([NEST[0], 0, FACE], 0) };
    site.near(NEST[0], 75.4, drin((g) => { polster(g); schwanz(g); }), front);
    const teil = (draw: Draw, x: number, y: number, z: number) => { const o = site.part(imNest(draw), front); o.position.set(NEST[0] + x, NEST[1] + y, NEST[2] + z); return o; };
    const leib = teil(rumpf, 0, 0, -0.25), zu = teil(schläft, -1.55, 0.98, 0.35), auf = teil(wach, -1.55, 0.98, 0.35), ohren = [teil(ohr, -1.75, 1.45, 0.2), teil(ohr, -0.98, 1.5, 0.62)] as const;
    site.near(NEST[0], 76.2, (g) => g.at(NEST[0] - 2.75, FLOOR - 0.04, 76.3, 0, () => käse(g)));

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

    let wachheit = 0, zuletzt = -Infinity, winkel = 0;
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
        if (Math.abs(t - zuletzt) > 1.5) wachheit = munter(world.hour) ? 1 : 0;
        zuletzt = t;
        wachheit = damp(wachheit, munter(world.hour) ? 1 : 0, 0.8, dt);
        const atem = Math.sin((t * TAU) / 5), zuck = (Math.max(0, Math.sin(t * 0.37) - 0.985) * 60 + kitzel.schwung * 1.1 * ruhig) * Math.sin(t * 26);
        // Beim Kitzeln hebt sie kurz den Kopf. Ein Auge geht erst auf, wenn man nicht aufhört.
        const hoch = Math.max(wachheit, kitzel.schwung * 0.45) * 0.42 + atem * 0.012, blinzelt = kitzel.mal > 2 && kitzel.schwung > 0.5;
        leib.scale.set(1 + atem * 0.006, 1 + atem * 0.022, 1 + atem * 0.012);
        for (const o of [zu, auf]) { o.position.y = NEST[1] + 0.98 + hoch; o.rotation.set(-0.12 * wachheit, 0, 0); }
        zu.visible = wachheit < 0.5 && !blinzelt;
        auf.visible = !zu.visible;
        ohren.forEach((o, i) => { o.position.y = NEST[1] + 1.45 + i * 0.05 + hoch; o.rotation.set(-0.25, -0.62, i ? -0.3 : 0.35 + zuck * 0.25); });
      },
    };
  },
};
