import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Beast } from '../../../view/folk/beasts.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { laterne, tafel } from '../../streichholzwald/land/weg.ts';
import { front, gestrick, maschen } from './gestrick.ts';
import { KNÄUEL, LATERNE, SCHAF, SCHLITTEN, TAFELN, ZUNGE } from './lage.ts';
import { faden, halslicht, knäuel, schlitten, stechend, tragend } from './nadeln.ts';
import { saum } from './saum.ts';

const figur = (name: string, coat: number, hat: number, size = 1): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: 0, size, coat, hat, pose: 'steh', hold: '', carry: false, alpha: 1, name, ...(size < 0.8 ? { kind: 'kind' } : {}) });
/** Legt ein Teil, das entlang +z gezeichnet ist, von `a` in Richtung `b` */
const zeige = (o: THREE.Object3D, a: readonly [number, number, number], b: readonly [number, number, number]): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  o.position.set(...a);
  o.rotation.set(-Math.asin(dy / l), Math.atan2(dx, dz), 0, 'YXZ');
  return l;
};

/** Hier endet die Decke der Wollweiden. Tagsüber strickt jemand weiter, nachts ribbelt jemand auf. */
export const strickrand: Scene = {
  build: (site) => {
    const { g } = site, boden = (x: number, z: number): number => heightAt(x, z);
    saum(site);
    const fuß = boden(KNÄUEL.x, KNÄUEL.z) - 0.3;
    g.at(KNÄUEL.x, fuß, KNÄUEL.z, 0, () => knäuel(g, KNÄUEL.r, 0, 6, 18));
    site.near(KNÄUEL.x, KNÄUEL.z, (d) => d.at(KNÄUEL.x, fuß, KNÄUEL.z, 0, () => knäuel(d, KNÄUEL.r, 6, 14, 18)));
    place(site, laterne, [LATERNE.x, boden(LATERNE.x, LATERNE.z), LATERNE.z], LATERNE.ry);
    for (const t of TAFELN) place(site, tafel(t.text), [t.x, boden(t.x, t.z), t.z], t.ry);

    const strick = gestrick(), a = site.part(tragend), b = site.part(stechend), kufen = site.part(schlitten(SCHLITTEN.hoch)), garn = site.part(faden), licht = site.part(halslicht), group = new THREE.Group();
    group.add(strick.mesh);
    const schiebt = figur('Strickerin am Schlitten', 0.95, 0.12), reicht = figur('Strickerin am Knäuel', 0.52, 0.02), zählt = figur('Maschenzähler', 0.13, 0.6, 0.72);
    const schaf: Beast = { kind: 'schaf', x: 0, y: 0, z: 0, heading: 0, pose: 'steh', alpha: 1, size: 1.5, seed: 0.3 };
    // Sein Schein fällt dahin, wo es nachts steht. Unterwegs geht er langsam an.
    let wach = 0;
    site.lamp({ x: SCHAF.nachts[0], z: SCHAF.nachts[1] - 0.8, r: 7, color: 0xffb870, power: 0.4, q: -1, on: () => wach });
    const quelle = [KNÄUEL.x - 0.6, boden(KNÄUEL.x, KNÄUEL.z) + KNÄUEL.r * 1.72, KNÄUEL.z + 0.4] as const;
    return {
      group, figures: [schiebt, reicht, zählt], beasts: [schaf],
      update: (w, dt) => {
        const h = w.hour, m = maschen(h), f = front(m), tags = smooth(7.7, 8, h) * (1 - smooth(20.2, 20.5, h)), arbeit = h >= 8 && h < 20;
        strick.zeige(m);
        zeige(a, f.a, f.b);
        // Einstechen und durchziehen, im Takt von gut einer Sekunde
        // Nachts liegt die zweite Nadel links auf der ersten und wandert mit ihr. Beide Feierabende enden an dieser Seite.
        const nachts = h >= 20 || h < 8, takt = arbeit ? Math.sin(w.time * 5) * 0.28 : 0, px = nachts ? ZUNGE.x0 : f.x, pz = nachts ? f.a[2] : f.z, sx = px + SCHLITTEN.dx, sz = pz + SCHLITTEN.dz, grund = boden(sx, sz);
        const auf = (x: number, z: number) => [x, lerp(f.a[1], f.b[1], clamp((x - f.a[0]) / (f.b[0] - f.a[0]))) + 0.74, z - 0.1] as const, masche = auf(f.x + 0.5 + takt, f.z);
        zeige(b, nachts ? auf(px + 0.5, pz) : masche, [sx, grund + SCHLITTEN.hoch + 0.3, sz]);
        kufen.position.set(sx, grund - 0.04, sz);
        kufen.rotation.set(0, 0, Math.atan2(boden(sx + 1.5, sz) - boden(sx - 1.5, sz), 3));

        // Sie bleibt links vom Schlitten: hin schiebt sie, zurück zieht sie. Am Ende der Reihe dreht sie sich um.
        const um = smooth(0, 0.06, f.k);
        schiebt.x = sx - 2.4, schiebt.z = sz + 0.1, schiebt.heading = (f.rechts ? lerp(-1, 1, um) : lerp(1, -1, um)) * (Math.PI / 2), schiebt.pose = !arbeit ? 'schau' : um < 1 ? 'steh' : f.rechts ? 'schieb' : 'zieh';
        reicht.x = KNÄUEL.x - 1.8, reicht.z = KNÄUEL.z + 5, reicht.heading = -2, reicht.pose = arbeit ? 'arbeit' : 'schau';
        zählt.x = ZUNGE.x1 + 1.5, zählt.z = ZUNGE.z + 1.6, zählt.heading = -2.4, zählt.pose = 'schau';
        for (const p of [schiebt, reicht, zählt]) p.y = boden(p.x, p.z), p.alpha = tags, p.phase += dt * (arbeit ? 1 : 0.4);

        // Das Schaf grast bei Tag auf der Decke. Nach Feierabend geht es zum Faden, vor dem Frühstück zurück.
        const hin = h > 12 ? smooth(20.8, 21.4, h) : 1 - smooth(5.2, 5.8, h), geht = hin > 0.001 && hin < 0.999;
        const [ax, az] = SCHAF.tags, [bx, bz] = SCHAF.nachts;
        schaf.x = lerp(ax, bx, hin), schaf.z = lerp(az, bz, hin), schaf.y = boden(schaf.x, schaf.z);
        schaf.heading = geht ? (h > 12 ? Math.atan2(bx - ax, bz - az) : Math.atan2(ax - bx, az - bz)) : hin > 0.5 ? Math.PI + 0.35 : 0.9;
        schaf.pose = geht ? 'geh' : hin > 0.5 ? 'steh' : Math.floor(w.time / 9) % 3 ? 'frisst' : 'schau';
        wach = hin;
        licht.visible = hin > 0.02;
        licht.position.set(schaf.x + Math.sin(schaf.heading) * 0.34, schaf.y + 0.52, schaf.z + Math.cos(schaf.heading) * 0.34);
        // Tags kommt der Faden vom Knäuel. Nachts hat ihn jemand im Maul, der Ruck geht durch die ganze Reihe.
        const zug = h > 12 ? smooth(21.4, 21.5, h) : 1 - smooth(5.05, 5.15, h), maul = [schaf.x + Math.sin(schaf.heading) * 0.6, schaf.y + 0.7 + Math.sin(w.time * 3) * 0.05, schaf.z + Math.cos(schaf.heading) * 0.6] as const;
        garn.scale.set(1, 1, zeige(garn, masche, [lerp(quelle[0], maul[0], zug), lerp(quelle[1], maul[1], zug), lerp(quelle[2], maul[2], zug)]));
      },
    };
  },
};
