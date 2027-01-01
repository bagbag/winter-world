import * as THREE from 'three';
import { damp, smooth } from '../../../core/math.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import { QUARTERS, quarterAt } from '../../../world/layout.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Draw, Eye, Scene } from '../../contract.ts';
import { WARM } from '../farben.ts';
import { atlas, glasMaterial, schein } from './fenster.ts';
import { PLÄTZE, einrichtung, gemeinde, gestühl, hülle, raumplan, schmuck } from './innen.ts';
import { MÄUSE, stille } from '../../../sim/kirchenstille.ts';
import { LIED, maus } from './maus.ts';
import { CHOR, FENSTER, ORT, SCHIFF, glas, grund, nah } from './kirche.ts';
import { BITTE, BRUNNEN, BÄLLE, HOF, LATERNEN, TAFEL, hofGrund, hofNah, laterne, platzGrund, platzNah, schneeball } from './platz.ts';
import { HELM, JOCH, SEITEN, TZ, TÜR, UHR, SCHLAG, TAUBEN, flügel, glocke, hahn, klöppel, schwinge, taube, zeiger, zugFest, zugSeil } from './turm.ts';

/** Die Kirche hängt am Netz der Nordstadt. */
const Q = QUARTERS.indexOf('Nordstadt');
/** Bis hierher lohnt der Blick durch die offene Tür. Jenseits davon bleibt sie zu. */
const EINBLICK = 95;
const ANDACHT = [17.3, 19.7] as const;

/** Ausschlag der großen Glocke in rad. Volles Läuten um 0, 6, 12 und 18 Uhr mit drei Schlägen im Abstand von 2,2 s, sonst von 7 bis 21 Uhr ein Schlag (Klang: `stunde` in audio/cues.ts). */
export function läuten(hour: number, dayRate: number): number {
  if (dayRate > 1.5 || dayRate <= 0) return 0;
  const voll = Math.round(hour), s = ((hour - voll) * DAY_SECONDS) / 24 / dayRate, h = voll % 24;
  if (h % 6 === 0) return s < -5 || s > 13 ? 0 : 0.62 * smooth(-5, -0.6, s) * (1 - smooth(4.4, 13, s)) * Math.cos((s * Math.PI) / 2.2);
  return h > 6 && h < 22 && s > 0 && s < 5 ? 0.09 * (1 - s / 5) ** 2 * Math.sin(s * 5) : 0;
}
/** Licht in der Kirche: ab dem Nachmittag, zur Andacht heller, je mehr Leute, desto mehr Kerzen */
const lichter = (w: World, leute: number): number => (w.hour > 15.5 || w.hour < 1 ? 0.62 + 0.3 * Math.min(1, leute / 8) + (w.hour > ANDACHT[0] && w.hour < ANDACHT[1] ? 0.18 : 0) : w.hour > 8.6 && w.hour < 15.5 ? 0.12 : 0);
const aushang = (h: number, leute: number): string =>
  h > 17.9 && h < 19 && leute ? 'Pst.\nWir singen\ngerade.' : h >= 19 || h < 6 ? 'War schön.\nMorgen wieder,\n18 Uhr.' : 'Andacht\n18 Uhr. Kurz,\nes ist kalt.';

export const scene: Scene = {
  build: (site) => {
    const { g } = site, group = new THREE.Group(), innen = new THREE.Group();
    group.position.set(ORT.x, 0, ORT.z);
    innen.position.copy(group.position);
    const mitQ = (q: number, draw: Draw): Draw => (h) => { const alt = h.q; h.q = q; draw(h); h.q = alt; };
    const kirche = (draw: Draw): Draw => mitQ(Q, (h) => h.at(ORT.x, 0, ORT.z, 0, () => draw(h)));
    kirche(grund)(g);
    for (const n of nah) site.near(ORT.x + n.x, ORT.z + n.z, kirche(n.draw));
    mitQ(Q, platzGrund)(g);
    site.near(BRUNNEN.x, BRUNNEN.z, mitQ(Q, platzNah));
    const hofQ = quarterAt(HOF.x, HOF.z);
    mitQ(hofQ, hofGrund)(g);
    site.near(HOF.x, HOF.z, mitQ(hofQ, hofNah));
    for (const [x, z] of LATERNEN) {
      const q = quarterAt(x, z);
      laterne(g, x, z, q);
      site.lamp({ x, z, r: 5.2, color: WARM, power: 0.75, q });
    }
    site.lamp({ x: HOF.x, z: HOF.z, r: 3.4, color: WARM, power: 0.4, q: hofQ });

    /* Glas: außen leuchtet es nachts, innen lässt es tags die Sonne herein. Beides aus einem Bild. */
    const bild = atlas(), außen = glasMaterial(bild), drinnen = glasMaterial(bild);
    const scheiben = (material: THREE.Material, seite: 1 | -1): THREE.Mesh => {
      const pos: number[] = [], nor: number[] = [], uv: number[] = [], v = new THREE.Vector3(), m = new THREE.Matrix4();
      glas((b, f) => {
        if (seite < 0 && f.bild === 'rose') return;
        m.makeRotationY(f.ry).setPosition(f.x, f.y, f.z);
        const t = b.toNonIndexed(), p = t.getAttribute('position'), n = new THREE.Vector3(Math.sin(f.ry) * seite, 0, Math.cos(f.ry) * seite), a = t.getAttribute('uv');
        for (let i = 0; i < p.count; i += 3) for (const k of seite > 0 ? [0, 1, 2] : [0, 2, 1]) {
          v.fromBufferAttribute(p, i + k).applyMatrix4(m);
          pos.push(v.x, v.y, v.z);
          nor.push(n.x, n.y, n.z);
          uv.push(a.getX(i + k), a.getY(i + k));
        }
        t.dispose();
      });
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return new THREE.Mesh(b, material);
    };
    group.add(scheiben(außen, 1));
    innen.add(scheiben(drinnen, -1));
    let heller = 0, glanz = 0, dunkel = 0, offen = 0, leute = 0, zettel = '';
    /* Raum. Er steht nur im Bild, solange man durch die Tür hineinsieht. */
    /** Die Kamera sitzt selbst in der Kirche. */
    const drinnenSitzt = (e: Eye): boolean => Math.abs(e.x - ORT.x) < SCHIFF.w && e.z > ORT.z + CHOR.z - CHOR.r && e.z < ORT.z + SCHIFF.z1 && e.y < SCHIFF.traufe;
    const einsehbar = (e: Eye): boolean => drinnenSitzt(e) || (offen > 0.01 && e.z > ORT.z + SCHIFF.z1 && Math.hypot(e.x - ORT.x, e.y - 3, e.z - ORT.z) < EINBLICK);
    const drin = site.interior(raumplan([ORT.x, 0, ORT.z], Q, { kerzen: () => glanz + heller, strom: () => (leute || glanz > 0.3 ? 1 : 0) * glanz + heller * 0.7, tür: () => offen }));
    for (const draw of [hülle, einrichtung, schmuck, gestühl]) site.near(ORT.x, ORT.z, drin((h) => h.at(ORT.x, 0, ORT.z, 0, () => draw(h))), { seen: einsehbar });
    // Kirchenmäuse: Sie stehen auf der Rückenlehne vor der Bank, in der man sitzt.
    const mäuse = Array.from({ length: MÄUSE }, () => site.part(drin(maus)));
    const sitz = new Geo();
    drin(gemeinde)(sitz);
    const leuteNetz = sitz.mesh(matStatic, false), je = leuteNetz.geometry.getAttribute('position').count / PLÄTZE.length;
    innen.add(leuteNetz);
    // Farbige Flecken auf dem Schnee unter den Fenstern
    for (const f of FENSTER) if (f.bild !== 'rose') site.lamp({ x: ORT.x + f.x + Math.sin(f.ry) * 1.5, z: ORT.z + f.z + Math.cos(f.ry) * 1.5, r: 2.3, color: schein(f.bild), power: 0.95, q: Q, on: () => glanz * dunkel });
    site.lamp({ x: ORT.x, z: ORT.z + TZ + 3.3, r: 4.6, color: WARM, power: 0.7, q: Q });
    site.lamp({ x: ORT.x, z: ORT.z + TZ + 2.7, r: 2.4, color: 0xffa24a, power: 0.9, q: -1, on: () => offen * (0.15 + glanz) });

    /* Bewegtes. Alles hängt an `turm`, dessen Ursprung die Turmachse am Boden ist. */
    const turm = new THREE.Group(), teil = (draw: Draw, x: number, y: number, z: number, eltern: THREE.Object3D = turm, fern?: Draw): THREE.Object3D => {
      const o = site.part(fern ? [{ draw: mitQ(Q, draw), until: 45 }, { draw: mitQ(Q, fern), until: Infinity }] : mitQ(Q, draw));
      o.position.set(x, y, z);
      eltern.add(o);
      return o;
    };
    turm.position.set(ORT.x, 0, ORT.z + TZ);
    const uhren = SEITEN.map((ry, i) => {
      const blatt = new THREE.Group(), nord = i === 2, r = nord ? UHR.nord.r : UHR.r, z = nord ? 2.17 : 2.14;
      blatt.rotation.y = ry;
      blatt.position.y = nord ? UHR.nord.y : UHR.y;
      turm.add(blatt);
      return [teil(zeiger(r, false), 0, 0, z, blatt), teil(zeiger(r, true), 0, 0, z + 0.035, blatt)] as const;
    });
    const große = teil(glocke(0.62), 0, JOCH, 0.36), großer = teil(klöppel(0.62), 0, JOCH, 0.36), kleine = teil(glocke(0.4), 0, JOCH + 0.1, -0.62), kleiner = teil(klöppel(0.4), 0, JOCH + 0.1, -0.62);
    const links = teil(flügel(1, true), -TÜR.w / 2, 0, TÜR.z - TZ, turm, flügel(1, false)), rechts = teil(flügel(-1, true), TÜR.w / 2, 0, TÜR.z - TZ, turm, flügel(-1, false)), gockel = teil(hahn, 0, HELM + 1.2, 0),
      seil = teil(zugSeil, 1.76, 2.35, 2.56);
    teil(zugFest, 1.76, 2.35, 2.56);
    const schar = TAUBEN.map(([x, ry, c]) => {
      const o = teil(taube(c), x, 12.05, 1.7);
      return { x, ry, o, flügel: ([1, -1] as const).map((s) => teil(schwinge(s, c), 0, 0.18, 0, o)) };
    });
    const bälle = BÄLLE.map(([x, y, z]) => {
      const o = site.part(schneeball);
      o.position.set(x, y, z);
      return o;
    });
    site.sign(BITTE);
    const tafel = site.sign({ ...TAFEL, text: aushang(12, 0), wechselt: true });

    return {
      group,
      detail: { group: innen, until: 240 },
      update: (w, dt, eye) => {
        leute = w.people.visits.crowd('kirche');
        const strom = w.power.level[Q]!, flackern = 0.93 + 0.07 * Math.sin(w.time * 7.3) * Math.sin(w.time * 3.1), nahDran = Math.hypot(eye.x - ORT.x, eye.y - 3, eye.z - ORT.z) < EINBLICK;
        const ruhe = stille(w), sitzt = drinnenSitzt(eye);
        heller = sitzt ? ruhe.leuchtet * 2.2 : 0;
        mäuse.forEach((o, i) => {
          const [x, y, z] = LIED[i]!, da = i < ruhe.mäuse ? (i < ruhe.mäuse - 1 || ruhe.seit > 1.6 ? 1 : smooth(0.5, 1.3, ruhe.seit)) : 0, singt = eye.calm ? 0 : ruhe.leuchtet;
          o.visible = sitzt && da > 0.01;
          o.position.set(ORT.x + x, y - 0.3 * (1 - da) + 0.03 * Math.abs(Math.sin(w.time * 7 + i)) * singt, ORT.z + z);
          o.rotation.set(0, 0.25 * (1 - i) + 0.18 * Math.sin(w.time * 1.3 + i * 2), 0.12 * Math.sin(w.time * 3.5 + i) * singt);
        });
        glanz = damp(glanz, lichter(w, leute), 1.4, dt);
        dunkel = 1 - smooth(0.05, 0.5, w.daylight);
        // Ohne Strom bleiben die Kerzen.
        const kerzen = glanz * 0.14 * flackern;
        außen.emissive.setScalar(Math.max(glanz * strom, kerzen) * 1.3);
        drinnen.emissive.setScalar(w.daylight * 1.5);
        // Offen steht sie zur Andacht und jedem, der gerade hineinwill; tagsüber einen Spalt.
        const vorDerTür = w.people.list.some((p) => p.visible && Math.abs(p.x - ORT.x) < 0.7 && p.z < -12.2 && p.z > -13.8), h = w.hour;
        const soll = !nahDran ? 0 : vorDerTür || (h > ANDACHT[0] && h < 18.4) || (h > 18.9 && h < ANDACHT[1]) ? 1 : h > 8.8 && h < 20 ? 0.62 : 0;
        offen = damp(offen, soll, 2.6, dt);
        innen.visible &&= einsehbar(eye);
        leuteNetz.geometry.setDrawRange(0, Math.min(leute, PLÄTZE.length) * je);
        const text = aushang(h, leute);
        if (text !== zettel) tafel.write((zettel = text));

        for (const [stunde, minute] of uhren) {
          stunde.rotation.z = (-h / 12) * Math.PI * 2;
          minute.rotation.z = -(h % 1) * Math.PI * 2;
        }
        // Von Hand gezogen schwingt sie im selben Takt, nur in echten Sekunden. Beides zugleich bleibt ein Ausschlag.
        const zug = griff(w, 'ding:kirchenglocke'), kraft = zug.schwung * (eye.calm ? 0.35 : 1), hand = (t: number) => 0.62 * kraft * Math.sin((Math.max(0, t) * Math.PI) / SCHLAG);
        const a = läuten(h, w.dayRate) * (1 - zug.schwung) + hand(zug.seit === Infinity ? 0 : zug.seit), b = läuten(h - 0.018 * w.dayRate, w.dayRate) * (1 - zug.schwung) + hand(zug.seit === Infinity ? 0 : zug.seit - 0.33);
        seil.position.y = 2.35 - Math.abs(a) * 0.45;
        große.rotation.z = a;
        großer.rotation.z = a * 0.45;
        kleine.rotation.z = b * 1.1;
        kleiner.rotation.z = b * 0.5;
        links.rotation.y = offen * 1.75;
        rechts.rotation.y = -offen * 1.75;
        gockel.rotation.y = 0.5 + Math.sin(w.time * 0.21) * 0.5 + Math.sin(w.time * 1.7) * w.weather.wind * 0.35;
        // Beim gewohnten Läuten ziehen die Tauben die Köpfe ein. Zieht jemand außer der Reihe am Seil, fliegen sie eine Runde um den Turm.
        const auf = eye.calm || zug.seit === Infinity ? 0 : smooth(0.02, 0.45, zug.schwung);
        schar.forEach(({ x, ry, o, flügel: paar }, i) => {
          const w0 = Math.PI / 2 - x * 0.5 - zug.seit * 1.15 + i * 0.32, r = 4.6 + i * 0.5, fliegt = auf > 0.01;
          o.position.set(fliegt ? x + (Math.cos(w0) * r - x) * auf : x, 12.05 + (fliegt ? auf * (1.1 + i * 0.45 + 0.3 * Math.sin(zug.seit * 2 + i)) : 0), fliegt ? 1.7 + (Math.sin(w0) * r - 1.7) * auf : 1.7);
          o.rotation.y = fliegt ? Math.atan2(Math.sin(w0), -Math.cos(w0)) : ry;
          o.scale.set(1 + auf * 0.5, (1 + auf * 0.5) * (1 - (fliegt ? 0 : Math.min(0.32, Math.abs(a) * 3))), 1 + auf * 0.5);
          paar.forEach((f, k) => {
            f.visible = fliegt;
            f.rotation.z = (k ? -1 : 1) * 0.9 * Math.sin(w.time * 17 + i);
          });
        });
        // Je Besucher ein Schneeball, zwei hat niemand abgeholt.
        bälle.forEach((o, i) => void (o.visible = i < 2 + leute));
      },
    };
  },
};
