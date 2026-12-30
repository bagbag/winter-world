import { TAU, angleDamp, approach, damp, smooth } from '../../../core/math.ts';
import { griff, type Lage } from '../../../sim/griffe.ts';
import type { Beast } from '../../../view/folk/beasts.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt, houses } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { dort } from '../dort.ts';
import { DAUER, KRÜMEL_GÄHNT, angesteckt, gähntSeit, weit } from '../land/gaehnen.ts';
import { HÜGEL } from '../land/lage.ts';
import { seitMäh } from '../land/miene.ts';
import { placeRaum } from '../raum.ts';
import { SPUR, ausflug, daheimSeit, warFort, hüpftDaheim } from './ausreisser.ts';
import { HERDE, HÜPFER, Herde, LAGE, MITTE, SCHRITT, TAGSÜBER, boden, nachts } from './index.ts';
import type { Haltung, Placed, SchafState } from './index.ts';
import { KRÜMEL } from './masse.ts';
import { yarn } from './kit.ts';
import { klappe, wagenRaum } from './wagen.ts';
import { zählung } from './zaehlen.ts';

/** So oft hüpft das Schaf, das nicht stillstehen kann: alle neun Sekunden. */
const PAUSE = 9;
/** Dicke von Krümels Garn, wenn es über die Wiese läuft */
const GARN = 0.06;
/** Halbmesser der Runde von Ringel */
const RUNDE = 1.1;

/** Welches Schaf ein Tipp meint. Wer gerade fort ist, zählt nicht. */
const gemeint = (x: number, z: number, fort: boolean): number => TAGSÜBER.map((p, i) => [fort && i === KRÜMEL ? Infinity : Math.hypot(MITTE[0] + p.at[0] - x, MITTE[1] + p.at[1] - z), i] as const).sort((a, b) => a[0] - b[0])[0]![1];
/** Sekunden seit dem Absprung und ob es sich dreht. Wer schon springt, springt zu Ende. Bei jedem dritten Tipp hüpft die ganze Weide in einer Welle. */
function sprung(l: Lage, i: number, jetzt: number, fort: (zeit: number) => boolean): { t: number; dreht: boolean } | null {
  let ab = -Infinity, dreht = false, mal = 0;
  for (const { zeit, nr, wo } of l.tipps) {
    const alle = nr % 3 === 0, selbst = gemeint(wo.x, wo.z, fort(zeit)) === i, los = alle && !selbst ? zeit + 0.05 * Math.hypot(MITTE[0] + TAGSÜBER[i]!.at[0] - wo.x, MITTE[1] + TAGSÜBER[i]!.at[1] - wo.z) : zeit;
    if ((alle || selbst) && los <= jetzt && los >= ab + HÜPFER) [ab, dreht] = [los, selbst && ++mal % 2 === 0];
  }
  return jetzt - ab < HÜPFER ? { t: jetzt - ab, dreht } : null;
}

/** Der Hüpfer, den ein Schaf gerade macht. Was indessen dazukommt, wartet auf den nächsten Anfang: Es springt immer erst zu Ende. `neu`: was seit dem letzten Bild begann */
type Hüpfer = { readonly ab: number; readonly dreht: boolean };
function zuEnde(läuft: Hüpfer | undefined, jetzt: number, neu: number, wahl: readonly ({ readonly t: number; readonly dreht: boolean } | null)[]): Hüpfer | undefined {
  if (läuft && jetzt >= läuft.ab && jetzt - läuft.ab < HÜPFER) return läuft;
  const q = wahl.find((k) => k && k.t <= neu + 1e-6);
  return q ? { ab: jetzt - q.t, dreht: q.dreht } : undefined;
}

/** Mäht der Hügel, antwortet die Herde: Wer ihm am nächsten steht, hüpft zuerst. Dann läuft es über die Weide. */
const ANTWORT = TAGSÜBER.map((p) => 1.5 + 0.075 * (Math.hypot(MITTE[0] + p.at[0] - HÜGEL.x, MITTE[1] + p.at[1] - HÜGEL.z) - 16));
const antwort = (mähs: readonly number[], i: number): { t: number; dreht: boolean } | null => { const t = mähs.map((m) => m - ANTWORT[i]!).find((q) => q >= 0 && q < HÜPFER); return t === undefined ? null : { t, dreht: false }; };

/** Zwirns Weide am Tisch. Die Herde bleibt an ihren Tagesplätzen, bis die Simulation sie treibt. */
export const scene: Scene = {
  build: (site) => {
    const put = <S>(p: Placed<S>) => {
      const q = place(site, p.model, [p.x, heightAt(p.x, p.z), p.z], p.ry);
      if (p.state !== undefined) q.pose(p.state);
      return q;
    };
    const { tränke, wagen, kämmplatz, knopf, unterstand, nadelgatter, stieltor, mützenständer, zählrahmen, hundehütte, flickzeug } = LAGE;
    for (const p of [unterstand, flickzeug]) put(p);
    const pantoffel = put(hundehütte);
    put(stieltor);
    put(mützenständer);
    const gate = put(nadelgatter), beads = put(zählrahmen), door = houses.find((h) => h.key === 'wollweiden/schäferwagen')?.door;
    const trough = put(tränke), home = placeRaum(site, wagen.model, wagenRaum, [wagen.x, heightAt(wagen.x, wagen.z), wagen.z], wagen.ry), comb = put(kämmplatz), button = put(knopf);
    place(site, boden(heightAt), [MITTE[0], 0, MITTE[1]]);

    // Fussel liegt im Pantoffel, die Schnauze nach draußen.
    const { x, z, ry } = hundehütte, fussel: Beast = { kind: 'hund', x: x + Math.sin(ry) * 0.5, y: heightAt(x, z) + 0.36, z: z + Math.cos(ry) * 0.5, heading: ry, pose: 'liegt', alpha: 1, seed: 0.4 };

    const herd = new Herde(site);
    const hüpfer: (Hüpfer | undefined)[] = [];
    let zuletzt = -Infinity;
    let lap = 0, offen = 0, eng = 0, raus = 0, tür = 0, perlen = 0;
    // Krümel unterwegs: seine letzte und seine jetzige Haltung
    let vorher: Haltung = 'schauen', jetzt: Haltung = 'schauen', gewechselt = 0, gelandet = 0;
    // Sein Garn: gleiche Stücke, eine Einheit lang nach +z, jedes auf seine Strecke gezogen
    const garn = (g: Geo): void => yarn(g, [[0, 0, 0], [0.03, 0, 0.33], [-0.03, 0, 0.67], [0, 0, 1]], GARN, HERDE[KRÜMEL]!.garn[0], { n: 3, sides: 4 });
    const spur = SPUR.slice(1).map(() => site.part(garn));
    return {
      beasts: [fussel],
      update: (w, dt, eye) => {
        const stups = griff(w, 'ding:schafherde'), t = w.time, night = nachts(w.hour), mähs = seitMäh(w);
        trough.pose({ t });
        comb.pose({ kamm: 0, t });
        const near = (x: number, z: number, r: number): number => (w.people.list.some((p) => p.visible && p.pose === 'geh' && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) ? 1 : 0);
        // Das Gatter hebt, wer hindurch will. Am Zaun entlang bleibt es zu.
        offen = damp(offen, near(nadelgatter.x, nadelgatter.z, 1.5), 5, dt);
        gate.pose({ offen });
        tür = damp(tür, door ? near(door[0], door[1], 1.1) : 0, 5, dt);
        const reihe = dort(w, 'wollweiden/schafweide:zählen') || w.regie.stand('zwirn') ? zählung(w).perlen : 0;
        perlen = damp(perlen, reihe, 5, dt);
        beads.pose({ gezählt: Math.abs(perlen - reihe) < 0.01 ? reihe : perlen });
        button.pose({ t });
        home.pose({ klappe: klappe(w.hour), tür });
        lap += (dt * (1 - night) * SCHRITT.länge) / SCHRITT.dauer / RUNDE;
        // Steckt jemand den Kopf herein, rückt Fussel zur Seite und schaut heraus. Kommt Zwirn ihn kraulen, springt er über den Rand zu ihm.
        eng = damp(eng, w.people.list.some((p) => p.pose === 'steckt' && Math.hypot(p.x - x, p.z - z) < 2.5) ? 1 : 0, 5, dt);
        pantoffel.pose({ t, wackelt: eng * (eye.calm ? 0.3 : 1) });
        const krault = dort(w, 'wollweiden/schafweide:fussel') ? 1 : 0, läuft = raus !== krault, vor = 0.5 + eng * 0.25 + raus * 2.15, quer = eng * 0.4 + raus * 0.05;
        raus = approach(raus, krault, dt / 1.5);
        fussel.x = x + Math.sin(ry) * vor + Math.cos(ry) * quer;
        fussel.z = z + Math.cos(ry) * vor - Math.sin(ry) * quer;
        fussel.y = heightAt(fussel.x, fussel.z) + 0.36 * (1 - smooth(0.45, 0.8, raus)) + 0.3 * smooth(0.2, 0.45, raus) * (1 - smooth(0.52, 0.85, raus));
        fussel.pose = läuft ? 'geh' : krault ? 'sitz' : 'liegt';
        fussel.heading = angleDamp(fussel.heading, ry + (läuft && !krault ? Math.PI : krault && !läuft ? -0.8 : 0), 9, dt);
        const flucht = w.regie.lage('krümel') ? null : ausflug(w), fort = w.regie.lage('krümel') ?? flucht, seit = gähntSeit(w);
        SPUR.slice(1).forEach((ende, i) => {
          const o = spur[i]!, a = SPUR[i]!;
          if (!(o.visible = !!flucht && i <= flucht.gelegt)) return;
          const [x, y, z] = i < flucht!.gelegt ? ende : [flucht!.x, flucht!.y + 0.1, flucht!.z], flach = Math.hypot(x - a[0], z - a[2]);
          o.position.set(a[0], a[1] + GARN * 0.6, a[2]);
          o.rotation.set(-Math.atan2(y - a[1], flach), Math.atan2(x - a[0], z - a[2]), 0, 'YXZ');
          o.scale.set(1, 1, Math.max(0.01, Math.hypot(flach, y - a[1])));
        });
        // Bei jeder Landung auf dem Rahmen stiebt es. Das sieht man von Weitem.
        if (flucht && flucht.landung > gelandet && !eye.calm) site.puff(flucht.x, flucht.y + 0.1, flucht.z, 0.22, 1, 0.9, 0.35);
        gelandet = flucht?.landung ?? 0;
        const neu = t - zuletzt;
        zuletzt = t;
        TAGSÜBER.forEach((p, i) => {
          if (i === KRÜMEL && fort) {
            // Ein Sprung beginnt und endet am Boden. Alles andere blendet aus dem Stand herüber und auf einem Weg auch wieder zurück.
            const k = fort.haltung as Haltung, seit = t - fort.seit;
            if (k !== jetzt) [vorher, jetzt, gewechselt] = [jetzt, k, t];
            // Vom Hinsetzen bis in den Arm steht es nie dazwischen auf, auch nicht von Halt zu Halt.
            if (k === 'sitzt' || k === 'baumelt') return herd.set(i, fort.x, fort.y, fort.z, fort.ry, { haltung: k, t, von: k === 'sitzt' ? 'schauen' : vorher === 'sitzt' ? 'sitzt' : k, anteil: smooth(0, 0.2, t - gewechselt) });
            return herd.set(i, fort.x, fort.y, fort.z, fort.ry, k === 'hüpfen' ? { haltung: k, t: seit - i * 1.37 } : { haltung: k, t, von: 'schauen', anteil: smooth(0, 0.2, seit) * (fort.da ? 1 : 1 - smooth(0.88, 1, fort.u)) });
          }
          let [sx, sz] = p.at, heading = p.ry, by = p.haltung, at = t;
          if (by === 'gehen') [sx, sz, heading] = [sx + RUNDE * Math.cos(lap), sz + RUNDE * Math.sin(lap), -lap];
          if (by === 'hüpfen') [by, at] = t % PAUSE < HÜPFER ? [by, t % PAUSE - i * 1.37] : ['schauen', t];
          sx += MITTE[0];
          sz += MITTE[1];
          // Kommt Krümel erst im Dunkeln heim, legt er sich dann hin.
          const müde = i === KRÜMEL ? night * smooth(0, 1.5, daheimSeit(w)) : night;
          let lage: SchafState = müde > 0 ? { haltung: 'schlafen', t: at, von: by, anteil: müde, seite: p.seite } : { haltung: by, t: at, seite: p.seite };
          const ruf = i === KRÜMEL ? hüpftDaheim(w) : null;
          if (stups.tipps.length || mähs[0] < 6 || ruf !== null || hüpfer[i]) {
            // Nachts hüpft es im Halbschlaf: halb so hoch, und danach liegt es wieder wie vorher.
            const q = (hüpfer[i] = zuEnde(hüpfer[i], t, neu, [sprung(stups, i, t, (zeit) => warFort(w, zeit)), antwort(mähs, i), ruf === null ? null : { t: ruf, dreht: false }])), hoch = q && { t: t - q.ab, dreht: q.dreht }, schläft = night > 0.5;
            if (hoch) lage = { haltung: 'hüpfen', t: hoch.t - i * 1.37, von: schläft ? 'schlafen' : by, vonT: at, anteil: (schläft ? 0.6 : 1) * smooth(0, 0.12, hoch.t) * (1 - smooth(HÜPFER - 0.15, HÜPFER, hoch.t)) * (eye.calm ? 0.3 : 1), seite: p.seite };
            if (hoch?.dreht && !eye.calm) heading += TAU * smooth(0.2, HÜPFER - 0.2, hoch.t);
          }
          const gähnt = seit === Infinity ? 0 : i === KRÜMEL ? weit(seit - KRÜMEL_GÄHNT, DAUER.krümel) : weit(angesteckt(w, sx, sz), DAUER.schaf);
          herd.set(i, sx, heightAt(sx, sz), sz, heading, gähnt ? { ...lage, gähnt } : lage);
        });
      },
    };
  },
};
