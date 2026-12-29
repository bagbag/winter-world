import { smooth } from '../../../core/math.ts';
import { griff, runden, wirkt } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';
import { place } from '../../place.ts';
import type { Fuß } from '../lage.ts';
import { C, DRY, still } from './kit.ts';
import { draehte, lagen, leitwarte, leitwarteFest, leitwarteNah, leitwartenLicht, ringlicht, spulenhaus } from './index.ts';
import { HAUPTSCHALTER, LEITWARTE, RINGELHAEUSER, SPULENHAUS, spulenDrehung } from './lage.ts';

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
    // Hauptschalter: Eisenplatte, Messinghebel mit roter Kugel. Grün heißt an, Rot heißt aus.
    const [lx, ly, lz] = fuß(LEITWARTE), wand = [lx + HAUPTSCHALTER[0], ly + 2, lz + HAUPTSCHALTER[1]] as const;
    site.g.at(...wand, 0, () => {
      site.g.box(1.5, 2.5, 0.14, 0, -1.25, 0.05, C.eisen, DRY).box(1.3, 2.3, 0.05, 0, -1.15, 0.14, C.creme, DRY).box(0.3, 1.7, 0.05, 0, -0.95, 0.17, C.eisen, DRY);
      for (const s of [-1, 1]) site.g.box(0.5, 0.14, 0.2, 0, s * 0.85 - 0.07, 0.24, C.kupfer, DRY);
    });
    const hebel = site.part((g) => { g.cyl(0.17, 0.17, 0.5, 0, 0, 0, C.messing, { ...DRY, rz: Math.PI / 2 }, 14).cyl(0.1, 0.13, 1.1, 0, 0, 0, C.messing, DRY, 12).ball(0.32, 0, 1.25, 0, C.rot, DRY, 16); });
    const [an, aus] = [0x4fd06a, 0xe0402c].map((c) => { const o = site.part((g) => { g.ball(0.17, 0, 0, 0, c, still(2.4), 12); }); o.position.set(wand[0] + 0.45, wand[1] + 0.95, wand[2] + 0.22); return o; });
    const funken = Array.from({ length: 8 }, (_, i) => site.part((g) => { g.ball(0.07 + (i % 3) * 0.03, 0, 0, 0, i % 2 ? 0xfff2b0 : 0x9fd8ff, still(3.5), 6); }));
    hebel.position.set(wand[0], wand[1], wand[2] + 0.3);
    const schalten = (w: World, calm: boolean): void => {
      const { tipps, mal } = griff(w, 'ding:hauptschalter'), q = tipps.at(-1), t = q ? w.time - q.zeit : Infinity, voll = w.power.level[site.q]!, k = 1 - (1 - voll) ** 2;
      hebel.rotation.x = 2.45 - 2 * k + (mal > 1 && t < 1.2 ? 0.5 * Math.sin(t * 18) * (1 - t / 1.2) * (calm ? 0.3 : 1) : 0);
      an!.visible = voll > 0.5;
      aus!.visible = voll <= 0.5;
      funken.forEach((o, i) => {
        const u = t - i * 0.02, a = i * 2.4, weit = mal % 3 ? 1.6 : 3.2;
        o.visible = !calm && u > 0 && u < 0.7;
        if (o.visible) o.position.set(wand[0] + Math.sin(a) * u * weit, wand[1] + 0.8 + Math.cos(a) * u * weit - 3 * u * u, wand[2] + 0.4 + u * weit * 0.7);
      });
    };
    // Abends zeigt die Hausnummer, wer daheim ist.
    const ringe = RINGELHAEUSER.map((h) => {
      const o = site.part(ringlicht(h.nr)), haus = site.house(`ring${h.nr}`);
      o.position.set(...fuß(h));
      o.rotation.y = h.ry;
      return (w: World) => { o.visible = w.daylight < 0.5 && w.people.lit(haus) > 0; };
    });
    const spule = place(site, spulenhaus, fuß(SPULENHAUS), SPULENHAUS.ry), lauf = spulenlauf(site.q);
    return {
      update: (w, dt, eye) => {
        schalten(w, eye.calm);
        for (const f of [...bewegt, ...ringe]) f(w);
        const { tipps } = griff(w, 'ding:spulenhaus'), k = eye.calm ? 0.35 : 1;
        // Jeder Tipp schenkt eine ganze Runde. Danach steht die Tür wieder dort, wo die Uhr sie haben will.
        spule.pose({
          drehung: lauf(w, dt) + runden(tipps, w.time, 5, (u) => smooth(0, 1, u)),
          schleudert: k * wirkt(tipps, w.time, (t) => smooth(0.5, 2, t) * (1 - smooth(3, 4.8, t))),
          fort: k * wirkt(tipps.filter((p) => p.nr % 3 === 0), w.time, (t) => smooth(1.2, 2.4, t) * (1 - smooth(3.4, 5, t))),
        });
      },
    };
  },
};
