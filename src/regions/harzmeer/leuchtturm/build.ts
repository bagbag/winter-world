import { TAU, damp, lerp, smooth } from '../../../core/math.ts';
import { griff, wirkt } from '../../../sim/griffe.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Draw, Scene } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { before, dusk, place } from '../../place.ts';
import { gull } from '../clutter.ts';
import { HUE, turn } from '../kit.ts';
import { indoors } from '../raum.ts';
import { TURMSPITZE, basket, blitz, burning, oben, spiegelZu, sucht } from './dienst.ts';
import { LÖFFELSPITZE, keepersHut, lighthouse, stairwellSkin } from './lighthouse.ts';
import { GALLERY_Y, HORN, HUT, MÖWEN, TOWER, atHut } from './masse.ts';
import { ARMCHAIR, hutLoose, hutPlan, hutShell, stairwell, stairwellLoose, stairwellPlan } from './stuben.ts';

/** Stellung bei dunklem Turm: Der Löffel zeigt sich von hinten, sein Stiel steht vorn neben Quast, der ihn putzt. */
const REST = 0.33 - Math.PI;

export const scene: Scene = {
  build: (site) => {
    const tower = place(site, lighthouse, TOWER);
    place(site, keepersHut, HUT.at, HUT.ry, 'wärterhaus');
    const home = site.house('wärterhaus'), stube = site.interior({ ...hutPlan((w) => w.people.lit(home)), at: HUT.at, ry: HUT.ry }), here = (draw: Draw): Draw => stube((g) => g.at(...HUT.at, HUT.ry, () => draw(g)));
    here(hutShell)(site.g);
    site.near(HUT.at[0], HUT.at[2], here(hutLoose), { seen: before(HUT.at, HUT.ry) });
    const hall = site.interior({ ...stairwellPlan, at: TOWER }), inTower = (draw: Draw): Draw => hall((g) => g.at(...TOWER, 0, () => draw(g)));
    inTower(stairwellSkin)(site.g);
    inTower(stairwell)(site.g);
    site.near(TOWER[0], TOWER[2], inTower(stairwellLoose));
    const boden = heightAt(TOWER[0] + HORN[0], TOWER[2] + HORN[1]);
    site.g.at(TOWER[0] + HORN[0], boden, TOWER[2] + HORN[1], 0, () => {
      for (const s of [-1, 1]) site.g.beam([s * 0.55, 0, 0.15], [0, 1.5, 0], 0.11, HUE.wood);
      site.g.beam([0, 0, -0.7], [0, 1.5, -0.1], 0.11, HUE.wood);
    });
    // Der Trichter bläht sich beim Tuten.
    const horn = site.part((g) => {
      turn(g, [[0.12, -0.95], [0.14, -0.3], [0.26, 0.25], [0.52, 0.65], [0.95, 0.9], [0.86, 0.9], [0.42, 0.6], [0, 0.35]], 0, 0, 0, HUE.brass, { seg: 26, soft: true, snow: 0, rx: Math.PI / 2 });
      g.ball(0.3, 0, 0, -0.95, HUE.band, { snow: 0 }, 12);
    });
    horn.position.set(TOWER[0] + HORN[0], boden + 1.75, TOWER[2] + HORN[1]);
    horn.rotation.x = -0.12;
    const schar = MÖWEN.map(([mx, mz], i) => {
      const o = site.part(gull.base), flügel = gull.parts.map((p) => { const f = site.part(p.draw); f.position.set(...p.at); o.add(f); return f; });
      o.scale.setScalar(1.9);
      o.rotation.order = 'YXZ';
      return { o, flügel, r: Math.hypot(mx, mz), a: Math.atan2(mx, mz), y: heightAt(TOWER[0] + mx, TOWER[2] + mz) - TOWER[1], i };
    });
    // Solange der Löffel stillsteht, hat eine Möwe auf seiner Spitze Wache. Dreht er sich, zieht sie aufs Geländer um, auf den Pfosten gleich unter ihr:
    // Auf der anderen Seite spielt Folge 4, dort säße sie vor der Kamera.
    const wache = site.part(gull.base), schwingen = gull.parts.map((p) => { const f = site.part(p.draw); f.position.set(...p.at); wache.add(f); return f; }), [hoch, hinten] = LÖFFELSPITZE;
    wache.scale.setScalar(2.1);
    wache.rotation.order = 'YXZ';
    const LEHNE: V3 = [3.12 * Math.sin(0.196), GALLERY_Y + 1.06, 3.12 * Math.cos(0.196)], SITZ: V3 = [Math.sin(REST) * hinten, hoch, Math.cos(REST) * hinten];
    let umgezogen = burning(site.world) ? 1 : 0, tasche = 0;
    // Tagsüber schläft er im Sessel. Das Bett gehört den Zeitungen.
    const quast = site.world.people.list.find((p) => p.home === home), [cx, cy, cz] = ARMCHAIR.at, [sx, sz] = atHut(cx, cz);
    const asleep = quast && indoors(quast, [sx, HUT.at[1] + cy, sz], HUT.ry + ARMCHAIR.ry, 'schlaf');
    let on = burning(site.world), flicker = 1;
    // Eine Kerze braucht kein Netz.
    const candle = site.lamp({ x: TOWER[0], z: TOWER[2], r: 17, color: 0xffb964, power: 0.8, q: -1, on: () => (on ? 1 : 0) });
    // Weiter Schein über dem Wasser. Er gehört zur Kerze und fehlt, solange der Turm dunkel ist.
    site.lamp({ x: TOWER[0], z: TOWER[2], r: 48, color: 0xffd08a, power: 0.55, q: -1, on: () => (on ? 1 : 0) });
    // Die Taschenlampe leuchtet nur dem Löffel, nicht dem Meer.
    const funzel = site.lamp({ x: TOWER[0], z: TOWER[2], r: 5, color: 0xffd08a, power: 0, q: -1, on: () => (tasche > 0.05 ? 1 : 0) });
    return {
      figures: asleep ? [asleep] : [],
      update: (w, dt, eye) => {
        const { seit, schwung, tipps } = griff(w, 'ding:nebelhorn'), letzter = tipps.at(-1), t = letzter ? w.time - letzter.zeit : Infinity;
        const tutet = t < 2 ? Math.sin(Math.min(1, t / 0.15) * Math.PI / 2) * (1 - smooth(1.2, 2, t)) : 0;
        horn.scale.setScalar(1 + tutet * (eye.calm ? 0.1 : 0.22 + 0.05 * Math.sin(w.time * 40)));
        // Jede kreist vor ihrem Platz, nach außen versetzt, damit keine dem Turm zu nahe kommt. Alles mischt sich über `k`, deshalb landet sie weich.
        const auf = eye.calm ? 0 : smooth(0, 0.35, schwung), salto = letzter ? TAU * smooth(0.3, 1.3, w.time - (tipps.findLast((q) => q.nr % 3 === 0)?.zeit ?? Infinity)) : 0;
        for (const { o, flügel, r, a, y, i } of schar) {
          const k = seit === Infinity ? 0 : Math.min(auf, smooth(0, 0.8, seit)), b = a + Math.PI + (seit === Infinity ? 0 : seit * 1.7), sx = Math.sin(a), sz = Math.cos(a);
          const kx = sx * (r + 2.8) + Math.sin(b) * 3, kz = sz * (r + 2.8) + Math.cos(b) * 3, ruhe = a + i * 1.3 - 2, kurs = b + Math.PI / 2;
          o.position.set(TOWER[0] + lerp(sx * r, kx, k), TOWER[1] + lerp(y, 2.8 + i * 0.6 + 0.4 * Math.sin(w.time * 2 + i), k), TOWER[2] + lerp(sz * r, kz, k));
          o.rotation.set(-salto, ruhe + Math.atan2(Math.sin(kurs - ruhe), Math.cos(kurs - ruhe)) * smooth(0, 0.35, k), -0.25 * k);
          flügel.forEach((f, s) => { f.rotation.z = (s ? -1 : 1) * lerp(-1.25, 0.75 * Math.sin(w.time * 14 + i), smooth(0, 0.15, k)); });
        }
        const er = quast && w.people.list[quast.id]!;
        if (er && asleep) asleep.alpha = er.inside && !er.awake ? 1 : 0;
        on = burning(w);
        const wer = oben(w), spitze = griff(w, TURMSPITZE).tipps, gruß = wirkt(spitze, w.time, (t) => smooth(0, 0.3, t) * smooth(2.6, 0.9, t));
        flicker = 1 + 0.05 * Math.sin(w.time * 7.3) + 0.04 * Math.sin(w.time * 11.9 + 1);
        candle.power = 0.8 * flicker;
        // Ein Tipp geht der Suche vor: Dann gibt es drei klare Blitze.
        const seitTipp = w.time - (spitze.at(-1)?.zeit ?? -Infinity), antwortet = seitTipp < 4;
        tasche = wer === 'quast' || wer === 'treppenhaus' ? (antwortet ? blitz(seitTipp) * (eye.calm ? 0.6 : 1) : wer === 'quast' && dusk(w) ? sucht(w) : 0) : 0;
        funzel.power = 0.5 * tasche;
        tower.pose({ turn: on ? spiegelZu(w) : REST, lit: on, flicker: on ? flicker + 0.55 * gruß * (eye.calm ? 0.4 : 1) : flicker, basket: basket(w.hour), tasche, fenster: wer === 'treppenhaus' });
        umgezogen = dt > 5 ? (on ? 1 : 0) : damp(umgezogen, on ? 1 : 0, 2.5, dt);
        // Nach einem Tipp fliegt sie eine Runde um die Spitze und landet, wo sie saß.
        const runde = wer === 'möwe' ? wirkt(spitze.slice(-1), w.time, (t) => (t > 0 && t < 3.4 ? t / 3.4 : 0)) : 0, weit = Math.sin(runde * Math.PI), bogen = runde ? smooth(0, 1, runde) * TAU : 0, zieht = 4 * umgezogen * (1 - umgezogen), k = eye.calm ? 0 : 1;
        const [mx, my, mz] = SITZ.map((v, i) => lerp(v, LEHNE[i]!, umgezogen)) as unknown as V3, r = Math.hypot(mx, mz) + 2.4 * weit * k, a0 = Math.atan2(mx, mz) + bogen * k;
        wache.position.set(TOWER[0] + Math.sin(a0) * r, TOWER[1] + my + (0.9 * weit * k + 1.5 * zieht), TOWER[2] + Math.cos(a0) * r);
        const fliegt = Math.max(smooth(0, 0.25, weit), smooth(0.05, 0.4, zieht)), schaut = 0.9 + 0.5 * Math.sin(w.time * 0.23) + 0.25 * Math.sin(w.time * 0.71);
        wache.rotation.set(0, schaut + Math.atan2(Math.sin(a0 + Math.PI / 2 - schaut), Math.cos(a0 + Math.PI / 2 - schaut)) * smooth(0, 0.3, weit) * k, 0);
        schwingen.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * lerp(-1.25, 0.7 * Math.sin(w.time * (eye.calm ? 4 : 13)), fliegt); });
      },
    };
  },
};
