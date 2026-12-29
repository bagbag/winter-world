import { perWorld } from '../core/per-world.ts';
import { Vector3 } from 'three';
import { pose, type XZ } from '../core/path.ts';
import { amBahnhof, amSchuh, hinterher, nebenher, zuSpät } from '../regions/stadt/bahnhof/film.ts';
import { clamp, lerp, smooth } from '../core/math.ts';
import type { Blick } from '../regions/shots.ts';
import type { Pose } from '../sim/people.ts';
import { BELT_H, FLOOR, LEGS, LINE_Z, SPIRAL, legNo, type V3 } from '../sim/workshop.ts';
import type { World } from '../sim/world.ts';
import { atWindow, besideWindow } from '../view/rolling/fleet.ts';
import { paketblick } from '../regions/stadt/werkstatt/paketblick.ts';
import { mausAmPult } from '../sim/maus.ts';
import { zugImFenster } from '../sim/stories/zug.ts';
import { QUARTERS } from '../world/quarters.ts';
import { FAHRT, bahnAn, bahnAufsBand, bahnhofLeer, bankFrei, freitagSpäter, gehtAus, hebelKippt, imHaus, karussellFährt, laufLos, päckchenBleibt, päckchenKommt, roteBahn, schafeHüpfen, schafeZählen, schäferZählt, stromFort, voltaBereit, zebraFrei, zugHält, zugRolltAn } from './aufstellung.ts';
import type { Figur, Folge, Kapitel } from './typen.ts';

/** Herr Eilig vom Fuß bis zum Hut */
const eilig = (w: World): Figur | null => {
  const e = w.people.eilig;
  return e.visible ? { x: e.x, y: e.y, z: e.z, hoch: 1.3, heading: e.heading } : null;
};
/** Was er gerade tut, an der Haltung abgelesen */
const rennt = (w: World): boolean => w.people.eilig.visible && w.people.eilig.rush;
const tut = (...haltungen: readonly Pose[]) => (w: World): boolean => w.people.eilig.visible && haltungen.includes(w.people.eilig.pose);
const draußen = (w: World): boolean => w.people.eilig.visible;
/** Beim Schnitt steht er schon ganz in der Tür, statt in ihr zu wachsen. */
const ganz = (w: World): void => { w.people.eilig.alpha = 1; };
/** Klares Wetter, keine Überraschungen, und Herr Eilig bleibt daheim, bis das Kapitel ihn ruft. */
const klar = (w: World, stunde: number): void => {
  w.hour = stunde;
  w.events.auto = w.people.auto = false;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
};
/** Eine Wolke zieht vor die Sonne. Ihr weiches Licht macht ein Gesicht im Schatten lesbar, sie braucht etwa 5 s zum Kommen und Gehen. */
const wolke = (w: World, da: boolean): void => w.weather.set(da ? 'wolken' : 'klar', 1e9);

/** Dieses Viertel versorgt auch die Signale am Bahnhof. */
const AM_BAHNHOF = QUARTERS.indexOf('Marktviertel');
/** Die Zebrastreifen auf seinen Wegen: zum Bahnhof, und zum Markt und von dort zum Bahnhof */
const ZUM_BAHNHOF: readonly XZ[] = [[-6.6, 36]], ÜBER_DEN_MARKT: readonly XZ[] = [[-12, 30.6], [-12, 23.4], [-17.4, 18], [-17.4, 36]];

/** 1.1, 7.4: der Uhrenladen, auf Kinderhöhe */
const uhrenladen: Blick = {
  free: true, ap: 0.5,
  frame: (u, _, p, l) => {
    p.set(5.5 - u * 0.6, 1.15 - u * 0.15, 37.9 - u * 1.5);
    l.set(4.6 + u * 0.1, 1.1 - u * 0.2, 32);
  },
};
const schuh: Kapitel = {
  id: '1', titel: 'Der Schuh', bild: 'schuh', einstieg: null, lage: (w) => klar(w, 7.6), vorlauf: 60,
  aufstellung: (w) => {
    zugHält(w, 6.5);
    zebraFrei(w, ZUM_BAHNHOF);
  },
  ablauf: (w, t) => {
    if (!w.people.misses) w.people.aufbruch('schuh');
    // Vor dem Bahnhof scheint nie die Sonne.
    wolke(w, t > 4 && t < 17);
  },
  einstellungen: [
    { id: '1.1', dauer: 7, bis: draußen, blick: uhrenladen, text: 'Hier wohnt Herr Eilig. Siehst du die Katze?' },
    { id: '1.2', dauer: 8, wenn: draußen, frist: 20, beginn: ganz, blick: nebenher, figur: eilig, text: 'Tuuut, der Zug kommt! Lauf, Herr Eilig, lauf!' },
    { id: '1.3', dauer: 2.4, wenn: (w) => rennt(w) && amBahnhof(w), frist: 6, blick: hinterher, figur: eilig, text: 'Der Zug steht noch da. Schafft er es?' },
    // Er rennt auf uns zu. Der Satz bleibt stehen, bis er kniet.
    { id: '1.3a', dauer: 1.2, wenn: (w) => rennt(w) && w.people.eilig.z > 44.3 && w.people.eilig.x < -12.6, frist: 3, blick: amSchuh, figur: eilig, text: 'Der Zug steht noch da. Schafft er es?' },
    // Das Kind sieht den Zug losrollen, er noch nicht.
    { id: '1.4', dauer: 5, wenn: tut('schuh'), frist: 5, beginn: (w) => zebraFrei(w, ZUM_BAHNHOF, true), blick: amSchuh, figur: eilig, text: null },
    { id: '1.5', dauer: 7, wenn: tut('nachwink', 'seufz'), frist: 9, ersatz: { text: null }, blick: zuSpät, figur: eilig, text: 'Der Zug ist weg. Alle zusammen: Zu spät!' },
  ],
};

/** 2.1: neben ihm her, der Brief auf unserer Seite */
const mitBrief: Blick = {
  free: true, ap: 0.5,
  frame: (_, w, p, l) => {
    const e = w.people.eilig;
    p.set(e.x - 2.3, 0.95, 35.4);
    l.set(e.x - 0.1, 0.78, e.z);
  },
};
/** 2.2: Kasten und Hand groß */
const amKasten: Blick = {
  free: true, ap: 0.5,
  frame: (u, _, p, l) => {
    p.set(3 - u * 0.2, 1.4, 10.6);
    l.set(1.05, 0.88, 11.75);
  },
  hochkant: (u, _, p, l) => {
    p.set(3.3 - u * 0.2, 1.4, 10.1);
    l.set(1.05, 0.82, 11.75);
  },
};
/** 2.2a: Der leere Bahnsteig, und der Zug rollt herein. */
const zugKommt: Blick = {
  free: true, ap: 0.4, fov: [40, 62],
  frame: (_, __, p, l) => {
    p.set(-3, 1.2, 46);
    l.set(-16, 1.3, 48.7);
  },
};
/** 2.3a: Er rennt am Zug entlang auf uns zu, der Zug rollt hinter ihm davon. Hochkant quer über den Bahnsteig, sonst passt der Zug nicht neben ihn. */
const umEinHaar: Blick = {
  free: true, ap: 0.4, fov: [34, 62],
  frame: (_, __, p, l) => {
    p.set(-21.4, 0.9, 45.2);
    l.set(-14, 0.95, 45.9);
  },
  hochkant: (_, __, p, l) => {
    p.set(-19.6, 1, 43.6);
    l.set(-14.3, 1.15, 46.6);
  },
};
/** 2.4: wie 1.5, mit Platz für den geschwenkten Hut */
const hutab: Blick = {
  ...zuSpät,
  frame: (_, __, p, l) => {
    p.set(-15.2, 1.05, 45.95);
    l.set(-18, 1.08, 44.7);
  },
};
/** 2.3: auf seinem Weg vor ihm her, durch die Gasse und den Lichterbogen, über den Köpfen der anderen */
const überDenMarkt: Blick = {
  free: true, ap: 0.5, fov: [34, 60],
  frame: (_, w, p, l) => {
    const e = w.people.eilig, gasse = 13;
    const voraus = clamp(1 - e.x, 0, gasse) + (e.x < -11 ? clamp(e.z - 9.2, 0, 5) : 0) + 3.4, um = Math.max(0, voraus - gasse);
    p.set(1 - Math.min(voraus, gasse), 1.75, 9.6 + Math.min(um, 8));
    l.set(e.x, 0.6, e.z);
  },
};
const brief: Kapitel = {
  id: '2', titel: 'Der Brief', bild: 'brief', einstieg: 'Herr Eilig verpasst immer den Zug.', lage: (w) => klar(w, 5.8), vorlauf: 60,
  aufstellung: (w) => {
    zebraFrei(w, ÜBER_DEN_MARKT);
    w.people.aufbruch('brief');
  },
  ablauf: (w, t) => {
    if (w.people.eile.lage === 'brief') wolke(w, t > 7);
  },
  einstellungen: [
    { id: '2.1', dauer: 7, wenn: draußen, frist: 5, beginn: ganz, blick: mitBrief, figur: eilig, text: 'Herr Eilig hat einen Brief. Er wünscht sich etwas.' },
    // Unter der Blende rückt der Zug heran: Wie lange der Weg zum Kasten dauert, weiß niemand vorher.
    { id: '2.2', dauer: 4.6, davor: 'blende', wenn: tut('arbeit'), frist: 45, beginn: (w) => {
      bahnhofLeer(w);
      zugHält(w, 7.3);
    }, blick: amKasten, figur: eilig, text: 'Plumps, drin ist er.', textWenn: (w) => w.people.eilig.hold !== 'wunschbrief' },
    // Das Kind sieht den Zug kommen, er noch nicht. Der Satz bleibt stehen.
    { id: '2.2a', dauer: 2.5, wenn: (w) => w.people.eilig.hold !== 'wunschbrief', frist: 3, blick: zugKommt, text: 'Plumps, drin ist er.' },
    { id: '2.3', dauer: 5.8, wenn: (w) => rennt(w) || w.people.eile.lage === 'schreck', frist: 6, beginn: (w) => wolke(w, false), blick: überDenMarkt, figur: eilig, text: 'Tuuut, der Zug! Lauf, Herr Eilig, lauf!' },
    // Er kommt, und genau da rollt der Zug an.
    { id: '2.3a', dauer: 3.4, davor: 'blende', wenn: (w) => rennt(w) && w.people.eilig.z > 44.3 && w.people.eilig.x < -12.9, frist: 25, ersatz: 'auslassen', bis: tut('nachwink'), beginn: (w) => {
      zebraFrei(w, ÜBER_DEN_MARKT, true);
      zugRolltAn(w, 0.3);
    }, blick: umEinHaar, figur: eilig, text: 'Er rennt und rennt und …' },
    { id: '2.4', dauer: 6.5, wenn: tut('nachwink', 'seufz'), frist: 25, ersatz: { text: null }, blick: hutab, figur: eilig, text: 'Zu spät!' },
  ],
};

/** Fortschritt der roten Bahn an der Station am Ende des Abschnitts, 0…1; -1, solange sie nicht dort liegt */
const arbeit = (w: World, abschnitt: string): number => {
  const p = roteBahn(w);
  return p?.state === 'werk' && p.leg === legNo(abschnitt) && p.d >= LEGS[p.leg]!.track.len - 0.01 ? p.u : -1;
};
/** Von vorn auf eine Station der Fabrik, das Haus ist dort offen. `nah`: Abstand vom Band */
const station = (id: string, x: number, nah: number, hoch: number, schmal: readonly [x: number, zurück: number]): Blick => {
  const s = LEGS[legNo(id)]!.station!;
  return {
    free: true, ap: 0.4, fov: [36, 52],
    frame: (u, _, p, l) => {
      const y = FLOOR[s.floor]! + BELT_H;
      p.set(s.x + x * 0.4 + u * 0.2, y + hoch + 0.5, LINE_Z + nah);
      l.set(s.x + x, y + hoch, LINE_Z - 0.8);
    },
    hochkant: (u, _, p, l) => {
      const y = FLOOR[s.floor]! + BELT_H;
      p.set(s.x + schmal[0] + u * 0.15, y + hoch + 0.3, LINE_Z + nah + schmal[1]);
      l.set(s.x + schmal[0] + 0.1, y + hoch, LINE_Z - 0.8);
    },
  };
};
/** 3.3: neben der Rutsche mit hinab, ohne den Raum im Stockwerk `boden` zu verlassen: Sonst fährt die Decke durchs Bild. */
const rutsche = (boden: number): Blick => ({
  free: true, ap: 0.3, fov: [32, 50],
  frame: (_, w, p, l) => {
    const b = roteBahn(w), y = clamp((b ? w.workshop.position(b)[1] : boden) - boden, 1, 3.2);
    p.set(SPIRAL.x + 0.8, boden + y + 0.7, SPIRAL.z + 8.2);
    l.set(SPIRAL.x, boden + y, SPIRAL.z);
  },
});
/** 3.3b: Mitfahren. Aus dem Karton geht es auf die Wichtel zu. */
const ausDemKarton: Blick = {
  free: true, ap: 0, fov: [48, 50],
  frame: (_, w, p, l) => {
    const b = roteBahn(w);
    if (!b || !paketblick(w, b, SICHT)) return;
    p.set(...SICHT.at);
    l.set(...SICHT.to);
  },
};
const SICHT: { at: V3; to: V3 } = { at: [0, 0, 0], to: [0, 0, 1] };
/** Weg der roten Bahn auf der Rutsche; dahinter zählt er weiter */
const gerutscht = (w: World): number => {
  const p = roteBahn(w), wendel = legNo('wendel');
  if (p?.state !== 'werk' || p.leg < wendel) return -1;
  return p.leg === wendel ? p.d : LEGS[wendel]!.track.len + p.d;
};
/** 3.5: Das Band trägt das Päckchen davon, wir bleiben zurück. */
const aufDemBand: Blick = {
  free: true, ap: 0.3, fov: [34, 50],
  frame: (_, w, p, l) => {
    const b = roteBahn(w), [x, y, z] = b ? w.parcels.position(b) : [-88, 1, 56];
    p.set(-93.5, 2.7, 54.4);
    l.set(x + 1, y + 0.4, z);
  },
};
const geschenk: Kapitel = {
  id: '3', titel: 'Das rote Geschenk', bild: 'schleife', einstieg: 'Herr Eilig hat sich etwas gewünscht.', lage: (w) => klar(w, 9.3), vorlauf: 5,
  aufstellung: (w) => bahnAn(w, 'd1'),
  einstellungen: [
    { id: '3.1', dauer: 6, blick: station('d1', 0.6, 3, 0.9, [0.65, 0.4]), text: 'Das ist sein Brief. Was ist da drauf?' },
    { id: '3.2', dauer: 6, davor: 'blende', beginn: (w) => bahnAn(w, 'c8'), blick: station('c8', 0.5, 3, 0.5, [0.3, 1.3]), text: 'Ein kleiner Zug, ganz rot. So rot wie sein Schal.' },
    // Die Stücke, in denen die Bahn hinter der Rutsche oder in der Decke steckt, liegen in den Schnitten.
    { id: '3.3', dauer: 3.8, davor: 'blende', beginn: (w) => bahnAn(w, 'wendel', 3.6), bis: (w) => gerutscht(w) > 10.6, blick: rutsche(FLOOR[1]!), text: 'Und jetzt die Rutsche … huiii!' },
    { id: '3.3a', dauer: 3.8, wenn: (w) => gerutscht(w) > 10.6, frist: 6, beginn: (w) => bahnAn(w, 'wendel', 13.6), bis: (w) => gerutscht(w) > 20.2, blick: rutsche(FLOOR[0]!), text: 'Und jetzt die Rutsche … huiii!' },
    { id: '3.3b', dauer: 3.2, wenn: (w) => gerutscht(w) > 20.2, frist: 5, ersatz: 'auslassen', beginn: (w) => bahnAn(w, 'a1', 1.6), blick: ausDemKarton, text: null },
    { id: '3.4', dauer: 10, davor: 'blende', beginn: (w) => bahnAn(w, 'a3'), bis: (w) => arbeit(w, 'a3') > 0.44, blick: station('a3', 0.5, 4.2, 0.75, [0.4, 2.6]), text: 'Noch eine Schleife … Oh, viel zu groß!', textWenn: (w) => arbeit(w, 'a3') > 0.17 },
    { id: '3.5', dauer: 6, davor: 'blende', beginn: (w) => bahnAufsBand(w, 19), blick: aufDemBand, text: null },
  ],
};

/** 4.1: Er kommt uns entgegen, der Koffer schwingt. */
const frühLos: Blick = {
  free: true, ap: 0.4, fov: [34, 46],
  frame: (_, w, p, l) => {
    const e = w.people.eilig;
    p.set(e.x - 2.6, 0.9, e.z + 1.9);
    l.set(e.x, 0.75, e.z);
  },
};
/** 4.2a: gleich hinter dem Zaun, die Schafe schauen her */
const zuDenSchafen: Blick = {
  free: true, ap: 0.3, fov: [30, 46],
  frame: (u, _, p, l) => {
    p.set(-253.2 - u * 0.3, 1.45, 182.8);
    l.set(-256.4, 0.95, 180.3);
  },
};
/** 4.2: dem Schäfer über die Schulter: vor ihm die Perlen, dahinter in der Sonne die Schafe. Mit jeder Zahl rutscht eine Perle herüber. */
const schäfer: Blick = {
  free: true, ap: 0.2, fov: [34, 46],
  hochkant: (u, _, p, l) => {
    p.set(-251.9 - u * 0.2, 2.2, 191.6);
    l.set(-254, 1.5, 185.8);
  },
  frame: (u, _, p, l) => {
    p.set(-250.6 - u * 0.2, 2, 190.6);
    l.set(-254, 1.4, 185.8);
  },
};
/** 4.5: von unten, sonst verdeckt ihn sein Hut. Sein Gesicht liegt genau zwischen dem unteren Holz des Rahmens und der unteren Stange. */
const schäferSchläft: Blick = {
  free: true, ap: 0.4, fov: [44, 60],
  frame: (u, _, p, l) => {
    p.set(-252.7, 1.01, 187.05 + u * 0.02);
    l.set(-252.85, 1.95, 188.6);
  },
  hochkant: (u, _, p, l) => {
    p.set(-252.75, 0.98, 187 + u * 0.02);
    l.set(-252.92, 1.95, 188.6);
  },
};
/** 4.3a, 4.4: am Bahnsteig entlang, links sein Gesicht, rechts der Zug */
const aufDerBank: Blick = {
  free: true, ap: 0.3, fov: [52, 78],
  frame: (_, __, p, l) => {
    p.set(-19.35, 0.95, 44.5);
    l.set(-17, 1.1, 44.8);
  },
  // Der Zug hinter ihm, nicht neben ihm
  hochkant: (_, __, p, l) => {
    p.set(-20.4, 0.95, 44.4);
    l.set(-17.4, 1, 44.58);
  },
};
/** 4.4a: wie 1.5, vor seiner Bank */
const zuSpätVorDerBank: Blick = {
  ...zuSpät,
  frame: (_, __, p, l) => {
    p.set(-14.75, 1.05, 46.1);
    l.set(-17.5, 1.05, 44.9);
  },
};
/** Er sitzt und wartet noch. */
const wartet = (w: World): boolean => w.people.eile.lage === 'früh' && w.people.eilig.pose === 'sitz';
const abfahrbereit = (w: World): boolean => w.rail.trains.some((t) => t.kind === 'schienenbus' && t.state === 'abfahrbereit');
/** So lange nach dem Einschlafen regt er sich: Bis dahin ist der Satz vorgelesen, und das Kind hat gerufen. */
const GERUFEN = 6.4;
/** 4.3: Von da an gähnt er einmal herzhaft. */
const gähntAb = perWorld('folge/gähnt', () => ({ zeit: Infinity }));
const früh: Kapitel = {
  id: '4', titel: 'Viel zu früh', bild: 'schlafmütze', einstieg: 'Herr Eilig will endlich einen Zug erwischen.', lage: (w) => klar(w, 7), vorlauf: 60,
  aufstellung: (w) => {
    bahnhofLeer(w);
    bankFrei(w, -17.45);
    zebraFrei(w, ZUM_BAHNHOF);
    w.people.aufbruch('schlaf');
  },
  ablauf: (w) => {
    schafeHüpfen(w);
    // Das Kind hat gerufen: Kurz gehen die Augen auf, dann schläft er weiter.
    const { eile, eilig: e } = w.people, seit = w.time - eile.seit, gähnt = w.time - gähntAb(w).zeit;
    if (eile.lage === 'früh' && gähnt > 0) e.pose = gähnt < 2.4 ? 'gähn' : 'sitz';
    if (eile.lage === 'schläft') e.pose = seit > GERUFEN && seit < GERUFEN + 1.5 ? 'sitz' : 'schlaf';
  },
  einstellungen: [
    { id: '4.1', dauer: 7, wenn: draußen, frist: 5, blick: frühLos, figur: eilig, text: 'Heute ist Herr Eilig schlau. Er geht ganz, ganz früh los.' },
    { id: '4.2', dauer: 3.2, davor: 'blende', beginn: schäferZählt, blick: schäfer, text: 'Weit weg zählt der Schäfer seine Schafe.' },
    // Zum Mitzählen: eins, zwei, und bei drei hüpfen alle.
    { id: '4.2a', dauer: 4.8, beginn: schafeZählen, blick: zuDenSchafen, text: 'Eins, zwei, drei …' },
    // Er hält bis zuletzt durch. Kaum steht der Zug da, fallen ihm die Augen zu.
    { id: '4.3', dauer: 4.6, davor: 'blende', wenn: wartet, frist: 30, beginn: (w) => {
      bahnhofLeer(w);
      zugHält(w, 4.8);
      gähntAb(w).zeit = w.time + 0.9;
    }, blick: aufDerBank, text: 'Uaah! Schafe zählen macht müde.' },
    { id: '4.3a', dauer: 9.5, wenn: (w) => w.people.eile.lage === 'schläft', frist: 4, ersatz: { text: null }, beginn: (w) => zugRolltAn(w, 10.6), blick: aufDerBank, figur: eilig, text: 'Da ist der Zug, aber Herr Eilig schläft. Ruf mal: Aufwachen!' },
    { id: '4.4', dauer: 5.5, wenn: abfahrbereit, frist: 25, ersatz: { text: null }, blick: aufDerBank, figur: eilig, text: null },
    { id: '4.4a', dauer: 7, wenn: tut('nachwink', 'seufz'), frist: 8, ersatz: { text: null }, blick: zuSpätVorDerBank, figur: eilig, text: 'Er wacht auf, und der Zug ist weg. Zu spät!' },
    { id: '4.5', dauer: 3.4, davor: 'blende', wenn: (w) => w.people.list.some((p) => p.name === 'Schäfer Zwirn' && p.pose === 'schlaf'), frist: 3, ersatz: 'auslassen', blick: schäferSchläft, text: null },
  ],
};

/** Sekunden, seit die Katze kommt, sonst negativ */
const katze = (w: World): number => w.events.t.katze!;
/** 5.1, 5.4: das Karussell zwischen den Buden */
const karussell: Blick = {
  free: true, ap: 0.5,
  frame: (u, _, p, l) => {
    // An der Säule vorbei: Hochkant bliebe von den Reitern sonst nichts übrig.
    p.set(-14.3 - u * 0.4, 1.7, 3.9);
    l.set(-19, 1.15, 3.5);
  },
};
/** 5.5: Hier ist die Fahrt aus 5.4 zu Ende. */
const karussellSteht: Blick = { ...karussell, frame: (_, w, p, l) => karussell.frame(1, w, p, l) };
/** 5.2: vom Dorfplatz am Tischrand langsam hoch zu ihren Augen */
const katzeKommt: Blick = {
  free: true, ap: 0.2,
  frame: (_, w, p, l) => {
    // Mit ihr zusammen: Sie richtet sich auf, und das Gesicht bleibt im Bild.
    const hoch = smooth(6.8, 9, katze(w));
    p.set(350, 10.6 - hoch * 5, 32);
    l.set(390, 1 + hoch * 11.8, 19);
  },
};
/** 5.2a: auf Höhe der Maus, die Katze hinter ihr */
const maus: Blick = {
  free: true, ap: 0.2, fov: [47, 58],
  frame: (u, _, p, l) => {
    p.set(361 + u * 0.5, 5.5, 55);
    l.set(381, 6.4, 36);
  },
  hochkant: (u, _, p, l) => {
    p.set(365.5 + u * 0.4, 4.5, 62);
    l.set(381, 6.5, 33);
  },
};
/** 5.3: von der Zimmerseite über das Schaltpult: links noch die Maus, rechts die Pfote, dahinter die Lichter, die gleich ausgehen */
const pfote: Blick = {
  free: true, ap: 0,
  frame: (u, _, p, l) => {
    const nah = smooth(0.2, 0.6, u), dran = smooth(0.62, 0.86, u);
    p.set(lerp(lerp(402, 398, nah), 393, dran), lerp(lerp(6.5, 5, nah), 4.2, dran), lerp(lerp(46, 42, nah), 37, dran));
    l.set(382, lerp(lerp(0.4, -0.4, nah), -1.4, dran), lerp(lerp(34.5, 31, nah), 30, dran));
  },
  hochkant: (u, _, p, l) => {
    const nah = smooth(0.2, 0.6, u), dran = smooth(0.62, 0.86, u);
    p.set(lerp(lerp(407, 402, nah), 395, dran), lerp(lerp(8, 7, nah), 5.6, dran), lerp(lerp(47, 43, nah), 37, dran));
    l.set(382, lerp(lerp(2, 1, nah), -1.6, dran), lerp(lerp(36, 29.5, nah), 29, dran));
  },
};
/** Sekunden nach dem Ruf: Die Pfote trifft den ersten Hebel, er liegt sichtbar um, und erst dann wird es in der Stadt dunkel. */
const TIPPT = 18.9, GEKIPPT = 20.7, DUNKEL = 21.9, UNTER_DER_PFOTE = QUARTERS.indexOf('Weststadt');
const strom = (w: World): boolean => w.power.level[2]! > 0.5;
const pfoten: Kapitel = {
  id: '5', titel: 'Pfoten', bild: 'pfote', einstieg: 'Heute Abend fährt noch ein Zug.', lage: (w) => klar(w, 17.1), vorlauf: 60,
  aufstellung: (w) => karussellFährt(w, 40),
  // Die Katze braucht 5 s, bis sie hinter dem Rand hervorschaut. Sie kommt nur einmal.
  ablauf: (w, t) => {
    if (t > 3.7 && t < 4.2 && katze(w) < 0) w.events.trigger('katze');
    const k = katze(w);
    if (k > TIPPT && k < TIPPT + 0.1) hebelKippt(w, UNTER_DER_PFOTE);
    if (k > DUNKEL && k < DUNKEL + 0.5) gehtAus(w);
  },
  einstellungen: [
    { id: '5.1', dauer: 8, blick: karussell, text: 'Abends leuchten alle Lichter. Das Karussell dreht sich.' },
    { id: '5.2', dauer: 5.2, davor: 'blende', wenn: (w) => katze(w) > 5.4 && katze(w) < 9, frist: 6, ersatz: { text: null, blick: karussell }, blick: katzeKommt, text: 'Da sind zwei Ohren. Und zwei Augen … Hallo, Katze!' },
    { id: '5.2a', dauer: 3.8, wenn: (w) => mausAmPult(w).lage === 'da' && katze(w) > 10.2, frist: 2, ersatz: 'auslassen', blick: maus, text: 'Oh, eine Maus! Die Katze will sie nur antippen.' },
    { id: '5.3', dauer: 5.6, wenn: (w) => katze(w) > 13.8 && strom(w), frist: 4, ersatz: 'auslassen', bis: (w) => katze(w) > GEKIPPT, blick: pfote, ruhig: 1, text: 'Nein, Katze, nicht anfassen!' },
    // Noch dreht es sich hell, dann geht es vor unseren Augen aus.
    { id: '5.4', dauer: 6, wenn: (w) => katze(w) > GEKIPPT || !strom(w), frist: 3, ersatz: { tu: gehtAus }, blick: karussell, text: 'Klick, alles ist dunkel.', textWenn: (w) => !strom(w) },
    { id: '5.5', dauer: 4, wenn: (w) => !strom(w) && w.market.carousel.v === 0, frist: 8, ersatz: { text: null }, blick: karussellSteht, text: 'Das Karussell steht still.' },
  ],
};

/** Sekunden, seit er im Zug sitzt; davor negativ */
const imZug = (w: World): number => (w.people.eile.lage === 'fort' ? w.time - w.people.eile.seit : -1);
const FENSTER = { x: 0, y: 0, z: 0, heading: 0 };
/** 6.2: vorn das rote Signal, dahinter wartet der Zug im Dunkeln */
const daStehtEr: Blick = {
  free: true, ap: 0.2, fov: [36, 56],
  frame: (u, _, p, l) => {
    p.set(9.7 - u * 0.3, 3.2, 47.6);
    l.set(-0.3, 3.45, 51.7);
  },
  hochkant: (u, _, p, l) => {
    p.set(12.4 - u * 0.2, 3.1, 47.4);
    l.set(2.4, 3.1, 49.45);
  },
};
/** 6.1: vor ihm her wie 1.2, auf dem ersten Stück aber auf seinem Gehweg: Vom Fahrbahnrand aus zöge ein Laternenmast vor ihm vorbei. */
const imDunkeln: Blick = {
  ...nebenher,
  frame: (u, w, p, l) => {
    nebenher.frame(u, w, p, l);
    const { x } = w.people.eilig, quer = smooth(-3.9, -6.4, x);
    p.set(lerp(x - 3.4, p.x, quer), lerp(1.25, p.y, quer), lerp(32.95, p.z, quer));
  },
};
/** 6.1a: dicht über dem Boden schräg vor ihm her, der lose Senkel schlackert */
const amSenkel: Blick = {
  free: true, ap: 0.3, fov: [30, 42],
  frame: (_, w, p, l) => {
    const e = w.people.eilig, s = Math.sin(e.heading), c = Math.cos(e.heading);
    p.set(e.x + s * 1.5 + c * 0.9, 0.35, e.z + c * 1.5 - s * 0.9);
    l.set(e.x + s * 0.1, 0.3, e.z + c * 0.1);
  },
};
/** Geht mit ihm zur Wagentür und dann ans Fenster, hinter dem er sitzt. */
function ansFenster(w: World, p: Vector3, l: Vector3): void {
  const e = w.people.eilig, f = FENSTER, seit = imZug(w);
  l.lerp(new Vector3(-17.6, 1.1, 46.6), smooth(44.9, 46, e.z));
  if (!atWindow(w, f)) return;
  p.lerp(new Vector3(f.x - 0.5, f.y - 0.1, f.z - 1.75), smooth(0.2, 2.6, seit));
  l.lerp(new Vector3(f.x, f.y, f.z), smooth(0, 1.8, seit));
}
/** 6.3: Es beginnt wie 1.4, aber er läuft an der Stelle vorbei. */
const einsteigen: Blick = {
  free: true, ap: 0.3, fov: amSchuh.fov,
  frame: (u, w, p, l) => {
    amSchuh.frame(u, w, p, l);
    ansFenster(w, p, l);
  },
  hochkant: (u, w, p, l) => {
    amSchuh.hochkant!(u, w, p, l);
    ansFenster(w, p, l);
  },
};
/** 6.3a: Volta legt am Trafohäuschen den großen Hebel um und dreht sich dann stolz zu uns. */
const amHebel: Blick = {
  free: true, ap: 0.3,
  frame: (u, _, p, l) => {
    // Zwischen ihrem Wagen auf der Straße und dem Trafohäuschen
    p.set(-33.3 + u * 0.2, 1.05, 37.7);
    l.set(-30.75, 0.82, 39.45);
  },
};
/** 6.4a: auf dem Platz gegenüber, sein Gesicht und die Nacht vor dem Fenster */
const mitfahren: Blick = {
  free: true, innen: true, fov: [50, 80],
  frame: (_, w, p, l) => void besideWindow(w, p, l),
  // Etwas mehr zu ihm hin, sonst schneidet der Rand sein Gesicht an.
  hochkant: (_, w, p, l) => {
    if (!besideWindow(w, p, l, true) || !atWindow(w, FENSTER)) return;
    l.x += (FENSTER.x - l.x) * 0.25;
    l.z += (FENSTER.z - l.z) * 0.25;
  },
};
/** 6.4: ein Stück neben seinem Fenster her, dann fährt er davon */
const davon: Blick = {
  free: true, ap: 0.4,
  frame: (u, w, p, l) => {
    const f = FENSTER, hinten = u * u;
    if (!atWindow(w, f)) return;
    p.set(f.x + 0.9 - hinten * 7, f.y - 0.15 + hinten * 0.5, f.z - 2.3 - hinten * 1.5);
    l.set(f.x + hinten * 2, f.y - 0.1, f.z);
  },
  hochkant: (u, w, p, l) => {
    const f = FENSTER, hinten = u * u;
    if (!atWindow(w, f)) return;
    p.set(f.x + 0.3 - hinten * 6.4, f.y - 0.1 + hinten * 0.5, f.z - 2.6 - hinten * 1.4);
    l.set(f.x + 0.12 + hinten * 1.8, f.y - 0.1, f.z);
  },
};
/** Der Schienenbus fährt mit ihm, schneller als `v`. */
const rollt = (w: World, v: number): boolean => imZug(w) > 0 && w.rail.trains.some((t) => t.name === w.people.eilig.aboard && t.v > v);
/** Er rennt vor der Bahnhofshalle entlang und ist schon an `x` vorbei. */
const vorDerHalle = (x: number) => (w: World): boolean => rennt(w) && w.people.eilig.z > 38.3 && w.people.eilig.x < x;
const zug: Kapitel = {
  id: '6', titel: 'Der Zug wartet', bild: 'zug', einstieg: 'Die Katze hat das Licht ausgemacht.', lage: (w) => klar(w, 17.3), vorlauf: 50,
  aufstellung: (w) => {
    // Erst jetzt steht der Mond hoch genug, dass der Schnee leuchtet.
    w.hour = 18.6;
    stromFort(w);
    w.people.grace = true;
    // Der Senkel ist offen, und diesmal lässt er ihn offen.
    w.people.eilig.senkel = 'offen';
    zugHält(w, 1.5, 80);
    freitagSpäter(w);
    zebraFrei(w, ZUM_BAHNHOF);
    karussellFährt(w, FAHRT);
    voltaBereit(w, AM_BAHNHOF, () => w.people.eile.lage === 'erwischt' || imZug(w) > 0);
  },
  ablauf: (w, t) => {
    if (t > 3) laufLos(w);
    // Er sitzt am Fenster, strahlt und winkt.
    if (imZug(w) > 0) Object.assign(w.people.eilig, { mood: 'lacht', gruss: 1 });
  },
  einstellungen: [
    { id: '6.2', dauer: 5, davor: 'blende', blick: daStehtEr, text: 'Ohne Licht kann der Zug nicht los. Er wartet!' },
    { id: '6.1', dauer: 9, wenn: rennt, frist: 12, bis: vorDerHalle(-8.4), blick: imDunkeln, figur: eilig, text: 'Es ist dunkel, und der Weg ist weit. Herr Eilig rennt trotzdem.' },
    // Nur auf dem freien Stück vor der Halle, drinnen stünde die Schwelle im Bild.
    { id: '6.1a', dauer: 2.4, wenn: vorDerHalle(-8.4), frist: 1, ersatz: 'auslassen', bis: vorDerHalle(-11.6), blick: amSenkel, text: 'Und der Schuh? Keine Zeit …' },
    // Der Satz bleibt stehen, bis er am Bahnsteig ist.
    { id: '6.1b', dauer: 2.4, wenn: vorDerHalle(-11.6), frist: 3, blick: hinterher, figur: eilig, text: 'Und der Schuh? Keine Zeit …' },
    { id: '6.3', dauer: 8, wenn: (w) => rennt(w) && w.people.eilig.z > 44.3 && w.people.eilig.x < -12.6, frist: 6, ersatz: { text: null }, blick: einsteigen, text: 'Geschafft!', textWenn: (w) => imZug(w) > 2.4 },
    { id: '6.3a', dauer: 3.2, wenn: (w) => w.people.volta.visible && w.people.volta.pose === 'hebel' && !strom(w), frist: 6, bis: (w) => w.people.volta.pose === 'geh', blick: amHebel, text: 'Volta macht das Licht wieder an. Danke, Volta!' },
    // Ohne Strom für die Signale führe der Zug nie ab. Kommt Volta nicht, geht das Licht von selbst an.
    { id: '6.3b', dauer: 4, wenn: (w) => !w.power.failed[AM_BAHNHOF], frist: 5, ersatz: { tu: (w) => w.power.repair(AM_BAHNHOF) }, blick: karussell, text: 'Volta macht das Licht wieder an. Danke, Volta!' },
    // Hinter den Eisblumen am Fenster sähe jemand auf dem Bahnsteig aus wie ein Geist.
    { id: '6.4a', dauer: 5, wenn: (w) => rollt(w, 0.4), frist: 8, beginn: bahnhofLeer, blick: mitfahren, text: 'Herr Eilig fährt Zug! Tuuut!' },
    { id: '6.4', dauer: 6, wenn: (w) => rollt(w, 1.5), frist: 8, blick: davon, text: 'Herr Eilig fährt Zug! Tuuut!' },
  ],
};

/** 7.1: vom Gehweg vor den Uhren auf die rote Tür, der Lieferwagen hält daneben */
const vorDerTür: Blick = {
  free: true, ap: 0.4,
  frame: (u, _, p, l) => {
    p.set(1.3 + u * 0.3, 1.2, 33.9);
    l.set(5.6, 0.95, 33.35);
  },
  hochkant: (u, _, p, l) => {
    p.set(1.1 + u * 0.3, 1.3, 35.1);
    l.set(5.3, 0.85, 32.8);
  },
};
/** Die Wagentür, vor der er aussteigt: mitten vor dem roten Zug */
const WAGENTÜR = [-10, 46.9] as const;
/** 7.2: sein stolzes Gesicht, dicht hinter ihm der rote Zug, aus dem er kommt */
const zurück: Blick = {
  free: true, ap: 0.4, fov: [44, 58],
  frame: (_, __, p, l) => {
    p.set(WAGENTÜR[0] + 1.9, 1.05, 43.9);
    l.set(WAGENTÜR[0] - 0.2, 1, 45.4);
  },
};
/** 7.4: wie 1.1, hochkant steht die Tür in der Mitte */
const zurTür: Blick = {
  ...uhrenladen,
  hochkant: (u, _, p, l) => {
    p.set(5.2, 1.15, 38.9 - u * 0.6);
    l.set(5.45, 1.05, 32);
  },
};
/** 7.4a: an der Hauswand entlang: links fährt der Zug herein und auf sein Gesicht zu */
const seineFreude: Blick = {
  free: true, ap: 0.3, fov: [34, 66],
  frame: (_, __, p, l) => {
    p.set(1.2, 1.15, 34.6);
    l.set(3.7, 1, 32.18);
  },
  hochkant: (_, __, p, l) => {
    p.set(-0.3, 1.1, 33.9);
    l.set(4.42, 0.9, 32.09);
  },
};
/** Er kommt heim, sieht das Päckchen, hebt es auf und trägt es hinein. */
const heimZumPäckchen = (w: World): void => {
  const { eilig: e } = w.people, [tx, tz] = e.home!.door, liegt = [tx + 0.62, tz] as const, davor = [tx + 0.5, tz + 0.95] as const;
  w.regie.führe('eilig', e, [
    { name: 'kommt', ort: [tx - 2.8, tz + 1.3], schaut: davor, bleibt: 0, dort: { hold: 'koffer', mood: 'froh' } },
    { name: 'staunt', ort: davor, schaut: liegt, tempo: 1.7, bleibt: 1.5, dort: { pose: 'schau', hold: 'koffer', mood: 'staunt' } },
    { name: 'trägt', ort: [tx, tz + 0.75], schaut: [tx, tz - 1], unterwegs: { hold: '', mood: 'lacht' }, tempo: 0.9, bleibt: 0.2, dort: { mood: 'lacht' } },
    { name: 'drinnen', ort: [tx, tz - 0.1], schaut: [tx, tz - 1], tempo: 1.1, beginn: imHaus },
  ]);
};
/** Drinnen hat er ausgepackt. Jetzt steht er davor wie sonst vor dem großen Zug, und der kleine fährt herein. */
const vorSeinemFenster = (w: World): void => {
  const FENSTER = [4.35, 33.15] as const, schaut = [2.4, 32.75] as const;
  w.regie.führe('eilig', w.people.eilig, [
    { name: 'wartet', ort: FENSTER, schaut, bleibt: 0.9, dort: { pose: 'schau', mood: 'froh' } },
    { name: 'staunt', ort: FENSTER, schaut, bleibt: 0.7, dort: { pose: 'schau', mood: 'staunt' } },
    { name: 'freut', ort: FENSTER, schaut, dort: { pose: 'klatscht', mood: 'lacht' } },
  ]);
};
/** Der kleine Zug ist hereingekommen, er hat ihn gesehen. */
const siehtIhn = (w: World): boolean => ['staunt', 'freut'].includes(w.regie.stand('eilig')?.station ?? '');
/** 7.5: still vor den Fenstern, dann ganz langsam näher. Hochkant passt nur ein Fenster ins Bild: Dort warten wir, bis der Zug wiederkommt. */
const amFenster: Blick = {
  free: true, ap: 0.4,
  frame: (u, _, p, l) => {
    p.set(5.4, 1.15, 38.4 - u * 1.2);
    l.set(5.4, 1.1, 32);
  },
  hochkant: (u, _, p, l) => {
    p.set(3.9, 1.1, 38 - u * 0.5);
    l.set(3.9, 1, 32);
  },
};
/** 7.6a: vor der vorderen Tischkante, auf Höhe des Kekses: links der schlafende Katzenkopf, rechts die Maus */
const amKeks: Blick = {
  free: true, ap: 0, fov: [40, 52],
  frame: (u, _, p, l) => {
    p.set(54 - u, 0, 258 - u);
    l.set(34, -1.4, 243.5);
  },
  hochkant: (u, _, p, l) => {
    p.set(55 - u, 1, 259 - u);
    l.set(32.6, -0.5, 243.5);
  },
};
/** 7.6: die ganze Welt auf ihrem Tisch, die einzige Totale der Folge */
const gutNacht: Blick = {
  ap: 0,
  frame: (u, _, p, l) => {
    p.set(20 + u * 14, 46 + u * 12, 120 + u * 34);
    l.set(0, 14 + u * 16, 0);
  },
};
const daheim = (w: World): boolean => w.people.eilig.inside;
/** Der Lieferwagen ist gleich da. */
const liefert = (w: World): boolean => w.traffic.cars.some((c) => c.kind === 'lieferwagen' && Math.hypot(w.traffic.pose(c, HIER).x - 5.4, HIER.z - 32.1) < 9) || w.people.couriers.some((p) => p.visible);
const HIER = pose();
const nachhause: Kapitel = {
  id: '7', titel: 'Der kleine Zug', bild: 'fenster', einstieg: 'Herr Eilig fährt gerade Zug.', lage: (w) => klar(w, 17.3), vorlauf: 50,
  aufstellung: (w) => {
    // Vor 20.8 Uhr daheim, sonst geht ihm vor der Nase das Licht aus.
    w.hour = 18.4;
    bahnhofLeer(w);
    w.people.aufbruch('runde');
    päckchenKommt(w);
  },
  ablauf: (w) => {
    const { eile, eilig: e } = w.people;
    päckchenBleibt(w);
    // Er steigt vor der Wagentür aus, nicht hinter dem Zug.
    if (e.aboard) [e.x, e.z] = WAGENTÜR;
    // Er ist mitgefahren! Das zeigt er allen.
    if (eile.lage === 'zurück' && e.pose === 'schau' && !w.regie.stand('eilig')) Object.assign(e, { gruss: 1, mood: 'lacht' });
  },
  einstellungen: [
    { id: '7.1', dauer: 8, davor: 'blende', wenn: liefert, frist: 15, ersatz: { text: null }, beginn: (w) => zugHält(w, 6.4), bis: (w) => w.parcels.list.some((p) => p.state === 'haustür' && p.age > 2.1), blick: vorDerTür, text: 'Ein Päckchen für Herrn Eilig! Weißt du, was drin ist?' },
    { id: '7.2', dauer: 4.4, davor: 'blende', wenn: (w) => w.people.eile.lage === 'zurück' && w.people.eilig.visible, frist: 20, blick: zurück, figur: eilig, text: null },
    { id: '7.4', dauer: 9, davor: 'blende', beginn: heimZumPäckchen, bis: daheim, blick: zurTür, figur: eilig, text: 'Jetzt geht er nach Hause. Da wartet das Päckchen.' },
    // Genau eine Durchfahrt durch das linke Fenster: Der Satz steht nur, solange der Zug zu sehen ist.
    { id: '7.4a', dauer: 3.7, davor: 'blende', wenn: zugImFenster, frist: 3, ersatz: { text: null }, beginn: vorSeinemFenster, blick: seineFreude, figur: eilig, text: 'Sein eigener Zug!', textWenn: siehtIhn },
    { id: '7.5', dauer: 8, wenn: zugImFenster, frist: 6, blick: amFenster, text: 'Der kommt immer, immer wieder.' },
    // Die Katze schläft schon, die Maus knabbert. Nach zwei Sekunden geht ein Auge auf: Die Maus hält still, und die Katze schläft weiter.
    { id: '7.6a', dauer: 7.5, davor: 'blende', wenn: (w) => katze(w) < 0 && !w.events.auftritt, frist: 0.5, ersatz: 'auslassen', beginn: (w) => {
      if (w.events.zeigt('keks')) w.events.auftritt!.t = 25;
    }, blick: amKeks, text: 'Gute Nacht, Maus. Gute Nacht, Katze.' },
    { id: '7.6', dauer: 12, davor: 'blende', beginn: (w) => {
      w.hour = 2.7;
      w.events.trigger('polarlicht');
    }, blick: gutNacht, text: 'Gute Nacht, Zug. Gute Nacht, Herr Eilig, und gute Nacht, du.' },
  ],
};

export const eiligsNacht: Folge = { id: 'eilig', titel: 'Die Nacht, in der der Zug wartete', bild: 'zug', kapitel: [schuh, brief, geschenk, früh, pfoten, zug, nachhause] };
