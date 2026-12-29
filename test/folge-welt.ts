import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Ablauf, type Bild } from '../src/folge/ablauf.ts';
import { eiligsNacht } from '../src/folge/eilig.ts';
import { richte, winkel } from '../src/folge/erzaehler.ts';
import type { Folge, Kapitel } from '../src/folge/typen.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';
import { Vorlauf } from '../src/vorlauf.ts';
import { verstellt } from './folge-sicht.ts';

/** Unten liegt der Textstreifen, auch wenn gerade kein Satz dasteht. `frei`: welcher Teil der Höhe darüber bleibt */
const SCHIRME = [{ name: 'Rechner', seite: 1280 / 720, frei: 0.85 }, { name: 'Handy hochkant', seite: 390 / 844, frei: 0.75 }, { name: 'Handy quer', seite: 844 / 390, frei: 0.77 }];
/** Ab hier aufwärts muss die Hauptfigur zu sehen sein. An Bildern geeicht: Liegt dieser Punkt auf der Kante, reicht der Streifen einer nahen Figur bis an den Mund. */
const BRUST = 0.45;
/** Alle so viele Schritte wird gepeilt, ob etwas vor der Figur steht. Quer und am Handy quer steht die Kamera am selben Ort. */
const PEILT = 15;
type Schnitt = { id: string; t: number; ersatz: boolean; text: string | null };

/** Spielt ein Kapitel ohne Bild und misst in jedem Schritt, was die Kamera sähe. */
function spiele(k: Kapitel, je?: (b: Bild, w: World, a: Ablauf) => void, schritt = (w: World, a: Ablauf): void => { a.schritt(w); w.step(1 / 30); }): { schnitte: Schnitt[]; ende: number } {
  const w = new Vorlauf(k.lage, k.vorlauf).finish(), start = w.time, schnitte: Schnitt[] = [];
  const a = new Ablauf(k, w, false, true, { bild: (b) => schnitte.push({ id: b.e.id, t: w.time - start, ersatz: b.ersatz, text: null }), text: (text) => (schnitte.at(-1)!.text = text) });
  for (let i = 0; i < 400 * 30 && !a.fertig; i++) {
    schritt(w, a);
    if (a.bild) je?.(a.bild, w, a);
  }
  assert.ok(a.fertig, `Kapitel ${k.id} kommt nicht zum Schluss`);
  return { schnitte, ende: w.time - start };
}

/** Fast ohne Vorlauf: Die Geschichte hängt nicht davon ab, der Test wird viel kürzer. */
const kurz = (k: Kapitel): Kapitel => ({ ...k, vorlauf: 5 });

/** Prüft ein Kapitel: Jedes hat seine eigene Datei, damit jede für sich kurz bleibt. `gilt`: was die Welt beim Beginn einer Einstellung außerdem zeigen muss, etwa für den Ton. */
export function prüfe(id: string, gilt: Readonly<Record<string, (w: World) => boolean>> = {}, folge: Folge = eiligsNacht): void {
  const k = folge.kapitel.find((q) => q.id === id)!;
  test(`Kapitel ${k.id} „${k.titel}“: jeder Moment kommt vor seiner Frist, die Hauptfigur ist groß im Bild und nicht hinter dem Textstreifen`, () => {
    const pos = new THREE.Vector3(), look = new THREE.Vector3(), klein = new Map<string, number>(), verdeckt = new Map<string, number>(), da = new Map<string, number>(), ruhig = new Map<string, number>(), davor = new Map<string, number>(), gepeilt = new Map<string, number>();
    // Wie im Film (`rahme` in session.ts): Die Bildmitte liegt in der Mitte des freien Teils.
    const cams = SCHIRME.map(({ seite, frei }) => {
      const cam = new THREE.PerspectiveCamera(32, seite, 0.1, 500);
      cam.setViewOffset(seite, 1, 0, (1 - frei) / 2, seite, 1);
      return cam;
    });
    const offen = new Set(Object.keys(gilt));
    const { schnitte, ende } = spiele(k, (b, w, a) => {
      if (offen.delete(b.e.id)) assert.ok(gilt[b.e.id]!(w), `${b.e.id} beginnt in der falschen Lage`);
      const f = b.e.figur?.(w);
      // Unter der Blende läuft die Welt weiter, zu sehen ist nichts.
      if (!f || a.dunkel) return;
      const n = (da.get(b.e.id) ?? 0) + 1, peilt = n % PEILT === 8;
      da.set(b.e.id, n);
      if (peilt) gepeilt.set(b.e.id, (gepeilt.get(b.e.id) ?? 0) + 1);
      const mehr = (l: Map<string, number>, i: number) => l.set(`${b.e.id}, ${SCHIRME[i]!.name}`, (l.get(`${b.e.id}, ${SCHIRME[i]!.name}`) ?? 0) + 1);
      const steh = (cam: THREE.PerspectiveCamera, anteil: number): void => {
        richte(b, anteil, w, cam.aspect < 1, pos, look);
        cam.fov = winkel(cam.aspect, b.blick);
        cam.updateProjectionMatrix();
        cam.position.copy(pos);
        cam.lookAt(look);
        cam.updateMatrixWorld();
      };
      cams.forEach((cam, i) => {
        // Bei „weniger Bewegung“ steht die Kamera an einem festen Punkt ihrer Fahrt.
        steh(cam, b.e.ruhig ?? 0.5);
        const mitte = new THREE.Vector3(f.x, f.y + f.hoch * BRUST, f.z).project(cam);
        if (Math.abs(mitte.x) > 0.95 || Math.abs(mitte.y) > 1 || mitte.z > 1) mehr(ruhig, i);
        steh(cam, a.anteil(w));
        const fuß = new THREE.Vector3(f.x, f.y, f.z).project(cam), brust = new THREE.Vector3(f.x, f.y + f.hoch * BRUST, f.z).project(cam), hut = new THREE.Vector3(f.x, f.y + f.hoch, f.z).project(cam);
        const groß = (hut.y - fuß.y) / 2 / SCHIRME[i]!.frei, drin = Math.abs(hut.x) < 0.95 && fuß.z < 1;
        if (groß < 0.25 || !drin) mehr(klein, i);
        if (peilt && i < 2 && verstellt(w, cam, f) > 0.5) mehr(davor, i);
        // Die Beine dürfen verschwinden, das Gesicht nicht.
        if ((1 - brust.y) / 2 > SCHIRME[i]!.frei) mehr(verdeckt, i);
      });
    });
    assert.deepEqual(schnitte.map((s) => s.id), k.einstellungen.map((e) => e.id));
    assert.deepEqual(schnitte.filter((s) => s.ersatz), []);
    assert.equal(offen.size, 0);
    for (const [i, s] of schnitte.entries()) assert.equal(s.text, k.einstellungen[i]!.text, s.id);
    assert.ok(ende > 24 && ende < 75, `${ende.toFixed(0)} s`);
    // Wer hineinläuft, darf kurz am Rand sein.
    const zuOft = (l: Map<string, number>, anteil = 0.25, von = da) => [...l].filter(([was, n]) => n / von.get(was.split(',')[0]!)! >= anteil).map(([was, n]) => `${was}: ${n} von ${von.get(was.split(',')[0]!)} Schritten`);
    assert.deepEqual(zuOft(klein), [], 'zu klein oder nicht im Bild');
    assert.deepEqual(zuOft(ruhig, 0.6), [], 'bei weniger Bewegung nicht im Bild');
    assert.deepEqual(zuOft(verdeckt), [], 'Gesicht und Brust liegen nicht über dem Textstreifen');
    assert.deepEqual(zuOft(davor, 0.25, gepeilt), [], 'etwas steht vor Gesicht und Brust');
  });

  test(`Kapitel ${k.id}: jeder Ersatz greift, wenn sein Augenblick ausbleibt`, () => {
    // Alle bleiben im selben Durchgang aus: Jeder muss für sich weiterführen.
    const { schnitte } = spiele({ ...k, einstellungen: k.einstellungen.map((e) => (e.wenn ? { ...e, wenn: () => false } : e)) });
    for (const e of k.einstellungen.filter((q) => q.wenn)) {
      const s = schnitte.find((q) => q.id === e.id), { ersatz = 'auslassen' } = e;
      if (typeof ersatz === 'object' && 'text' in ersatz) assert.deepEqual([s?.ersatz, s?.text], [true, ersatz.text], e.id);
      else assert.equal(s, undefined, e.id);
    }
  });
}

/** Der Film rechnet beim Zeigen feiner als beim Vorrechnen. Jede Szene muss trotzdem gleich eintreten; tut sie es nicht, hängt eine Bedingung an einem zu kurzen Augenblick. */
export function prüfeSchritt(id: string, folge: Folge = eiligsNacht): void {
  const k = folge.kapitel.find((q) => q.id === id)!;
  test(`Kapitel ${id}: gezeigt wie vorgerechnet, jede Szene tritt gleich ein`, () => {
    const shown = new Shown(new World());
    let läuft: Ablauf | null = null;
    const grob = spiele(kurz(k)), fein = spiele(kurz(k), undefined, (w, a) => {
      // Unter der Blende rechnet auch der Erzähler grob voraus.
      if (a.dunkel) return a.schritt(w), w.step(1 / 30);
      if (läuft !== a) shown.show(w, () => a.schritt(w));
      läuft = a;
      shown.advance(1 / 30);
    });
    const was = (l: typeof grob) => l.schnitte.map(({ id, ersatz, text }) => ({ id, ersatz, text }));
    assert.deepEqual(was(fein), was(grob));
    const weit = Math.max(Math.abs(fein.ende - grob.ende), ...fein.schnitte.map((s, i) => Math.abs(s.t - grob.schnitte[i]!.t)));
    assert.ok(weit < 0.25, `${weit.toFixed(2)} s auseinander`);
  });
}

/**
 * Stört die übrige Welt: anderer Zufall, zehn Leute mehr oder weniger, eine Minute mehr Vorlauf. Die Geschichte muss trotzdem gleich ablaufen.
 * Je Datei eine Störung, damit jede für sich kurz bleibt.
 */
export function prüfeStörung(id: string, leute: 10 | -10, folge: Folge = eiligsNacht): void {
  const k = folge.kapitel.find((q) => q.id === id)!;
  test(`Kapitel ${id}: läuft gleich ab, auch wenn die Welt ringsum anders ist (${leute} Leute, anderer Zufall, mehr Vorlauf)`, () => {
    const was = (l: ReturnType<typeof spiele>) => l.schnitte.map(({ id, ersatz, text }) => ({ id, ersatz, text }));
    const ruhig = spiele(kurz(k)), gestört = spiele({
      ...k, vorlauf: kurz(k).vorlauf + 60,
      lage: (w) => {
        k.lage(w);
        const { people } = w, stadt = people.eilig.circle;
        for (let i = 0; i < 137; i++) [stadt.self, stadt.visit, stadt.meet].forEach((zufall) => zufall());
        const andere = people.list.filter((q) => q !== people.eilig && q.home && q.circle === stadt && q.day).slice(-10);
        if (leute > 0) for (const p of andere) people.settle(people.add(`Störer ${p.id}`, 0.5, { home: p.home }), p.day!.steps);
        else for (const p of andere) Object.assign(p, { script: null, day: null, visible: false });
      },
    });
    assert.deepEqual(was(gestört), was(ruhig));
    const weit = Math.max(Math.abs(gestört.ende - ruhig.ende), ...gestört.schnitte.map((s, i) => Math.abs(s.t - ruhig.schnitte[i]!.t)));
    assert.ok(weit < 0.5, `${weit.toFixed(2)} s auseinander`);
  });
}
