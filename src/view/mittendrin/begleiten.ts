import * as THREE from 'three';
import { clamp } from '../../core/math.ts';
import type { InteriorPlan } from '../../regions/contract.ts';
import type { Person } from '../../sim/people.ts';
import { FEUERPLATZ } from '../../sim/town.ts';
import type { World } from '../../sim/world.ts';
import type { Spot } from '../../contract.ts';
import { RAILS } from '../../world/layout.ts';
import { ring } from '../../world/table/index.ts';
import type { Source } from '../cabin/types.ts';
import { Neben, freierBlick } from './neben.ts';
import type { Bühne } from './quelle.ts';

/*
 * Jemanden begleiten: Man geht dicht neben jemandem her, der gerade etwas Schönes tut, auf Augenhöhe. Er grüßt zurück, ein Schneeball bringt ihn zum Lachen.
 */
/** Was sich anzusehen lohnt, das Beste zuerst. Wer nur geht, kommt dran, wenn er dabei etwas trägt oder einen Hund hat. */
const SCHÖN: Readonly<Record<string, number>> = { dirigiert: 5, bläst: 5, singt: 5, eis: 5, reit: 4, applaudiert: 4, plauder: 3, arbeit: 3, strick: 3, klatscht: 3, wink: 2, geh: 1, schau: 1, steh: 1, sitz: 1 };
const QUER = { weit: 1.95, hoch: 0.34 } as const, HOCHKANT = { weit: 2.7, hoch: 0.4 } as const;
/** Wer verschwindet, etwa durch eine Haustür, dem sieht man so lange nach. */
const NACHSEHEN = 0.8;
/** So lange läuft die Welt höchstens vor, bis jemand da ist. */
const HÖCHSTENS = 20;
/** Flugzeit eines Schneeballs wie in sim/port.ts, und ein kurzer Augenblick */
const TRIFFT = 0.95;
/** Abends trägt man selbst eine kleine Laterne: Sein Gesicht ist zu sehen, die Umgebung bleibt Nacht. */
const LATERNE: InteriorPlan = {
  box: { x0: -0.75, x1: 0.75, y0: 0.05, y1: 1.75, z0: -0.75, z1: 0.75 },
  lights: [{ kind: 'lampe', at: [0.35, 1.25, 0.72], power: 0.34, color: 0xffd3a0 }, { kind: 'lampe', at: [-0.5, 1.5, 0.3], power: 0.16, color: 0xffb877 }],
};

const kopf = (p: Person) => ({ x: p.x, y: p.y + 0.72 * p.size, z: p.z });
const lohnt = (p: Person): number => (!p.visible || p.kind === 'fuchs' || p.alpha < 0.9 || p.rush ? 0 : (SCHÖN[p.pose] ?? 0) + (p.pet ? 1.5 : 0) + (p.hold ? 1 : 0) + (p.kind === 'kind' ? 1 : 0));
/** Hat er die Hände voll, kann er nicht winken. */
const beschäftigt = (p: Person): boolean => !!p.hold || p.carry || !!p.pet || !['steh', 'geh', 'schau', 'sitz', 'wink', 'plauder'].includes(p.pose);
/** Hier stellt man sich nicht hin: ans Lagerfeuer, auf ein Gleis */
const gefährlich = ({ x, z }: Spot): boolean => Math.hypot(x - FEUERPLATZ.mitte[0], z - FEUERPLATZ.mitte[1]) < 2.2 || Object.values(RAILS).some((r) => r.nearest(x, z).d < 2.2) || ring.nearest(x, z).d < 2.2;
/** Freie Sicht, an der auch niemand anders davorsteht */
const sicht = (w: World, b: Bühne, wer: Person): Pick<Bühne, 'sieht'> => ({
  sieht: (a, c) => b.sieht(a, c) && !gefährlich(a) && !w.people.list.some((q) => {
    if (q === wer || !q.visible) return false;
    const dx = c.x - a.x, dz = c.z - a.z, u = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 0.85);
    return Math.hypot(q.x - a.x - dx * u, q.z - a.z - dz * u) < 0.42 && Math.abs(q.y - c.y) < 2;
  }),
});
/** Wen man zuletzt besucht hat. Beim nächsten Mal kommt jemand anderes dran. */
const besucht: number[] = [];

/** Ist gerade jemand unterwegs, den man begleiten kann? Wer eben erst auftaucht, etwa nach einem Sprung der Uhr, zählt mit. */
export const jemandDa = (w: World): boolean => w.people.list.filter((p) => p.visible && p.kind !== 'fuchs').length >= 8;
function sucht(w: World, b: Bühne, weit: number, hoch: number): Person | null {
  // Wer eine Hand frei hat, winkt zurück, und darum geht es hier. Wer dabei stehen bleibt, ist besser zu sehen.
  const wert = (p: Person): number => lohnt(p) + (beschäftigt(p) ? 0 : p.pose === 'geh' ? 3 : 6), alle = w.people.list.filter((p) => lohnt(p) > 0 && !besucht.includes(p.id)).sort((p, q) => wert(q) - wert(p));
  let halb: Person | null = null;
  const p = alle.slice(0, 40).find((q) => {
    const a = freierBlick(sicht(w, b, q), kopf(q), q.heading, weit, hoch);
    if (a !== null) halb ??= q;
    // Sein Gesicht soll zu sehen sein. Wer dem Feuer zugewandt sitzt, zeigt nur den Rücken.
    return a !== null && Math.cos(a - q.heading) > 0.3;
  }) ?? halb ?? alle[0] ?? null;
  if (p) besucht.push(p.id);
  if (besucht.length > 10) besucht.shift();
  return p;
}

export function beiJemandem(b: Bühne): Source {
  const rahmen = new THREE.Matrix4();
  let wen = -1, seit = -1, neben = new Neben(), fort = 0, zuletzt = -1, nr = 0, dreht = 0;
  return (w, out) => {
    const { weit, hoch } = b.hoch() ? HOCHKANT : QUER, dt = zuletzt < 0 ? 0 : clamp(w.time - zuletzt, 0, 0.1);
    zuletzt = w.time;
    let p = w.people.list.find((q) => q.id === wen);
    if (p?.visible) fort = 0;
    else fort ||= w.time;
    if (!p || (fort && w.time - fort > NACHSEHEN)) {
      p = sucht(w, b, weit, hoch) ?? undefined;
      if (!p) {
        // Gleich nach einem Sprung der Uhr sind alle erst halb da.
        if (seit < 0) seit = w.time;
        if (w.time - seit > HÖCHSTENS) return null;
        b.eile(() => w.people.list.some((q) => lohnt(q) > 0));
        out.veil = 1;
        return out;
      }
      seit = -1;
      [wen, neben, fort] = [p.id, new Neben(), 0];
    }
    const ich = p, k = kopf(p);
    out.wer = b.wer(p);
    out.veil = neben.folge(sicht(w, b, ich), out, k, p.heading, weit, hoch, dt);
    out.look = { side: 1.2, up: 0.5, down: 0.4 };
    out.after = { ...k, yaw: out.heading + Math.PI, pitch: 0.3, dist: 12 };
    if (w.daylight < 0.45) b.schein({ plan: LATERNE, frame: rahmen.makeRotationY(out.heading + Math.PI).setPosition(p.x, p.y, p.z) });
    // Getroffen: Er dreht sich um und schaut, wer das war.
    if (dreht && w.time > dreht) {
      dreht = 0;
      w.people.winkt(ich);
      b.stimme(ich, 'staunen');
    }
    out.rat = 'Tipp und sag Hallo.';
    out.ziel = { x: k.x, y: k.y - 0.15, z: k.z };
    out.tipp = () => {
      nr++;
      const at = kopf(ich);
      // Er winkt, das nächste Mal trifft ihn ein Schneeball. Wer die Hände voll hat, bekommt immer einen. Beim fünften Mal winken alle in der Nähe.
      const voll = beschäftigt(ich);
      if (nr % 5 && (voll || nr % 2 === 0)) {
        dreht = w.time + TRIFFT;
        const a = b.bitte({ kind: 'werfen', at, on: b.wer(ich) });
        return a.ok ? { ...a, text: 'Ein Schneeball! Da dreht sich jemand um.' } : a;
      }
      const alle = nr % 5 === 0 ? w.people.list.filter((q) => Math.hypot(q.x - ich.x, q.z - ich.z) < 14) : [ich];
      for (const q of alle) w.people.winkt(q);
      b.stimme(ich, nr % 5 === 0 ? 'staunen' : 'gruß');
      b.klang('glöckchen', at);
      return { ok: true, when: 'sofort', text: nr % 5 === 0 ? 'Alle winken dir zu.' : 'Da winkt jemand zurück.' };
    };
    return out;
  };
}
