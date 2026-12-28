import { clamp, lerp, smooth } from '../../../core/math.ts';
import { TAUCHT, UNTERWEGS, versteckspiel, wagt, type Schaut, type Spiel } from '../../../sim/versteck.ts';
import type { World } from '../../../sim/world.ts';
import type { V3 } from '../../model.ts';
import { HALTUNG, halten, übergang, type Haltung, type Katzenstand } from './haltungen.ts';
import { KATZENPLATZ } from './lage.ts';

/*
 * Verstecken an der Katzenwarte: wie die Katze dabei aussieht. Allein aus dem Spielstand und der Zeit berechnet (sim/versteck.ts).
 * Sie steckt hinter dem Tischrand; hoch oder tief heißt, wie viel von ihr darüber hinausschaut.
 */
/** Der Kopf ist unten, nur der Schwanz steht wie ein Fähnchen. */
const fähnchen: Haltung = {
  ...HALTUNG.ducken, hüfte: [0, 0.6, -13], rücken: [0, -2, -10], brust: [0, -6, -6], kopf: [0, -8, -2],
  schwanz: [3.14, 1.35, 3.14, 1.5, 3.14, 1.5, 0.4, 1.05], miene: [1, 0, 0, 0], sonst: [0, 0, 0],
};
type Bild = { readonly haltung: Haltung; /** Höhe ihres Platzes: kaum und ganz hervorgewagt */ readonly tief: readonly [number, number];
  /** Was man davon sieht, von ihr aus: Mitte und Halbmesser */ readonly da: readonly (readonly [...V3, number])[] };
const BILD: Readonly<Record<Schaut, Bild>> = {
  ohren: { haltung: HALTUNG.ducken, tief: [-4.6, 1.5], da: [[0, 7, -1.4, 6]] },
  augen: { haltung: HALTUNG.ducken, tief: [-1.4, 2.2], da: [[0, 6, -1.4, 6.5]] },
  schwanz: { haltung: fähnchen, tief: [-17, -6], da: [[0, 18, -16, 3.4], [0, 23, -16, 3.6], [0, 28, -16, 4]] },
  pfote: { haltung: HALTUNG.angeln, tief: [-8, -4.5], da: [[4.6, 11, 4.4, 4.6]] },
};
/** So lange her, dass sich nichts mehr davon bewegt */
const LANGE = 60;
/** Ganz unten, dort sieht man nichts mehr von ihr */
const UNTEN = -30;
const fenster = (t: number, ab: number, bis: number, weich: number): number => smooth(ab, ab + weich, t) * (1 - smooth(bis - weich, bis, t));
/** Was sie tut, wenn man sie gefunden hat, reihum. Danach fängt sie von vorn an. */
const FREUDE = ['blinzeln', 'winken', 'gähnen', 'lecken', 'schmusen'] as const;

/** Wie oft es bei ihr zuckt, damit man hinschaut: alle paar Sekunden zweimal kurz */
const zuckt = (t: number): number => { const u = t % 3.6; return fenster(u, 1.1, 1.45, 0.14) + 0.7 * fenster(u, 1.55, 1.9, 0.14); };

export type Verstecken = { readonly platz: { readonly at: V3; readonly ry: number; readonly licht: readonly [number, number]; readonly dunkel: number }; readonly stand: Katzenstand;
  /** Treffflächen in Weltkoordinaten */ readonly da: readonly { readonly x: number; readonly y: number; readonly z: number; readonly r: number }[] };

/** null: Gerade spielt niemand. */
export function verstecken(w: World): Verstecken | null {
  const s = versteckspiel(w);
  if (!s) return null;
  const { haltung, höhe, dunkel, blick, kneif, da } = s.fund === null ? lauert(w, s, w.time) : freut(w, s, s.fund);
  // Zum Freuen rückt sie in die Mitte: Dort sieht man sie am besten, und nichts steht davor.
  const [ax, ay, az] = KATZENPLATZ.at, seite = s.ort * s.weite * (s.fund === null ? 1 : 1 - 0.8 * smooth(0.1, 1.3, w.time - s.fund));
  return {
    platz: { ...KATZENPLATZ, licht: [-1, 0], dunkel },
    stand: { haltung, ort: [seite, höhe], weg: 0, blick: { zuschauer: blick }, schreck: 0, schmal: true, kneif },
    da: da.map(([x, y, z, r]) => ({ x: ax - z, y: ay + y + höhe, z: az + seite + x, r })),
  };
}
type Lage = { readonly haltung: Haltung; readonly höhe: number; readonly dunkel: number; readonly blick: number; readonly kneif: number; readonly da: Bild['da'] };

function lauert(w: World, s: Spiel, zeit: number): Lage {
  const b = BILD[s.schaut], t = zeit - s.seit, hier = smooth(UNTERWEGS * 0.4, UNTERWEGS + 0.7, t), z = zuckt(t), irrt = Math.min(LANGE, w.time - s.irrt), ruck = fenster(irrt, 0.05, 1.3, 0.35);
  // Tippt man daneben, verrät sie sich: ein Stück höher und deutlich in Bewegung.
  const höhe = lerp(UNTEN, lerp(...b.tief, wagt(w, s)) + 0.5 * z + 2.6 * ruck, hier);
  let h = b.haltung;
  if (s.schaut === 'schwanz') {
    const wedelt = Math.sin(zeit * 2.2) * 0.3 + Math.sin(irrt * 9) * 0.45 * ruck;
    h = { ...h, schwanz: [3.14 + wedelt * 0.2, 1.35, 3.14 + wedelt, 1.45 - Math.abs(wedelt) * 0.3, 3.14 + wedelt * 2, 1.35 - Math.abs(wedelt) * 0.4, 0.4, 1.05] };
  } else if (s.schaut === 'pfote') {
    const tapp = Math.sqrt(0.5 + 0.5 * Math.sin(t * 2.3)), winkt = Math.sin(irrt * 11) * ruck;
    h = { ...h, pl: [h.pl[0] + winkt * 2.2, h.pl[1] + tapp * 3 + ruck * 2, h.pl[2]], pd: [0.1 - 0.95 * Math.max(tapp, ruck), 0.1 + winkt * 0.3, 0, 0] };
  } else h = { ...h, dreh: [h.dreh[0], h.dreh[1], h.dreh[2] + 0.12 * Math.sin(irrt * 10) * ruck], miene: [fenster(t % 5.3, 3.9, 4.2, 0.12), 0, 0, 0.1 + 0.35 * z] };
  const nacht = 1 - w.daylight;
  return { haltung: h, höhe, dunkel: s.schaut === 'augen' ? 0.92 * nacht : 0, blick: 1, kneif: 0, da: b.da };
}

function freut(w: World, s: Spiel, fund: number): Lage {
  const t = w.time - fund, vorher = lauert(w, s, fund), was = FREUDE[s.nr % FREUDE.length]!;
  const auf = smooth(0, 0.75, t), ab = smooth(0, TAUCHT, w.time - s.bis), ziel = HALTUNG.schauen;
  let h = übergang(vorher.haltung, ziel, clamp(t / 0.95)), kneif = 0, vor = 0;
  const g = Math.min(LANGE, w.time - s.gestreichelt), krault = fenster(g, 0, 2.4, 0.3), tut = fenster(t, 1.5, 6.2, 0.8);
  if (was === 'winken') {
    const oben = fenster(t, 1.1, 5.6, 0.7), winkt = Math.sin((t - 1.1) * 6.5) * oben, p = HALTUNG.pfoteHoch;
    h = übergang(h, { ...p, pl: [p.pl[0] + 6.4 + winkt * 2.4, p.pl[1] + 4 + Math.abs(winkt), p.pl[2] - 1], pd: [-0.9, winkt * 0.35, 0, -0.08] }, oben);
  } else if (was === 'gähnen') h = übergang(h, HALTUNG.gähnen, fenster(t, 1.5, 4.6, 1));
  else if (was === 'lecken') h = übergang(h, halten('putzen', t - 1.5), tut);
  else if (was === 'schmusen') {
    // Kommt so weit herüber, wie sie kann, und kneift die Augen zu: Näher ist nur noch die Nase.
    vor = fenster(t, 1.2, 6.3, 1.2);
    h = übergang(h, { ...HALTUNG.pfote, kopf: [0, 14.5, 6.5], brust: [0.4, 9, -3], dreh: [-0.05, 0, 0.14 * Math.sin(t * 1.6)], sonst: [0, 0.5, 0] }, vor);
    kneif = fenster(t, 2.3, 5.9, 0.4);
  }
  // Langsames Blinzeln heißt bei Katzen: Ich mag dich.
  const lang = was === 'blinzeln' ? Math.max(fenster(t, 1.7, 3.4, 0.7), fenster(t, 4.2, 5.8, 0.7)) : 0;
  h = { ...h, miene: [Math.max(h.miene[0], lang, kneif, krault), h.miene[1], h.miene[2], h.miene[3]], dreh: [h.dreh[0], h.dreh[1], h.dreh[2] + lang * 0.14 + krault * 0.2 * Math.sin(g * 5)] };
  h = übergang(h, HALTUNG.ducken, ab);
  return { haltung: h, höhe: lerp(lerp(vorher.höhe, 0, auf), UNTEN, ab), dunkel: vorher.dunkel * (1 - auf), blick: 1, kneif: Math.max(kneif, krault) * (1 - ab), da: [[0, 20 - vor * 5, -4, 8.5], [0, 9, -8, 8]] };
}
