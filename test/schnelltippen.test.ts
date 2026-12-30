// Rechenzeit: 10 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ThingId } from '../src/contract.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { DRUCKPRESSE } from '../src/regions/buecherkuppen/druckerei/masse.ts';
import { SCHULGLOCKE } from '../src/regions/buecherkuppen/bibliothek/masse.ts';
import { schulglocke } from '../src/regions/buecherkuppen/bibliothek/zustand.ts';
import { presse } from '../src/regions/buecherkuppen/druckerei/zustand.ts';
import { werk } from '../src/regions/glutwinkel/grosser-ofen/index.ts';
import { TURMSPITZE, RUNDFLUG } from '../src/regions/harzmeer/leuchtturm/dienst.ts';
import { KLUMPENLAUF, klumpen } from '../src/regions/stadt/bauhof/griffe.ts';
import { salt } from '../src/regions/stadt/bauhof/salz.ts';
import { KATZENGLOCKE } from '../src/regions/klemmenau/katzenwarte/lage.ts';
import { standVon } from '../src/regions/klemmenau/katzenwarte/zustand.ts';
import { ZIRKELGRIFF } from '../src/regions/vorlaeufig/land/lage.ts';
import { BRUNNEN, DAUER, HERR, KINDER, auftritt, darfAuf, offen } from '../src/regions/vorlaeufig/rathaus/brunnen.ts';
import { MÜHLEN, tempo } from '../src/regions/wollweiden/muehlen/zustand.ts';
import { SPINNRAD, tempo as spinnt } from '../src/regions/wollweiden/spinnerei/takt.ts';
import { AUSREISSER, ausflug, hüpftDaheim } from '../src/regions/wollweiden/schafweide/ausreisser.ts';
import { fassAn, griff, imTakt, runden } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';

/* Kinder tippen schnell und oft: 40-mal alle 0,3 s. Jede Bewegung läuft dabei weiter, wird immer wieder ganz fertig und hört danach auf. */
const DT = 1 / 30;
const um = (stunde: number): World => { const w = new World(); w.day = 3; w.hour = stunde; return w; };
const tipp = (w: World, id: ThingId): string => fassAn(w, id, { x: 0, y: 0, z: 0 }, griffe.get(id)!);
/** Tippt 40-mal alle `alle` Sekunden und liest danach noch `rest` Sekunden weiter. */
function hämmert(w: World, id: ThingId, je: (tippt: boolean) => void, rest = 11, alle = 0.3): void {
  for (let i = 0; i < (40 * alle + rest) * 30; i++) {
    const n = i / (alle * 30), tippt = n < 40;
    if (tippt && Number.isInteger(Math.round(n * 1e6) / 1e6)) tipp(w, id);
    je(tippt);
    w.time += DT;
  }
}

test('Was sich im Takt bewegt, bringt jeden Durchgang zu Ende, ganz gleich, wie schnell getippt wird', () => {
  const alle = [...griffe].filter(([, g]) => g.takt);
  for (const id of ['ding:blasebalg', TURMSPITZE, 'ding:schmiedehammer', AUSREISSER, DRUCKPRESSE, ZIRKELGRIFF, 'ding:badebrunnen']) assert.ok(alle.some(([k]) => k === id), id);
  for (const [id, { takt, sekunden }] of alle) for (const abstand of [0.1, 0.3, 0.7]) {
    const w = um(11.5), { dauer, mal = 1 } = takt!;
    assert.ok(sekunden >= (mal + 1) * dauer, `${id} ruht, bevor er fertig ist`);
    let vor = 0, ganze = 0, spät = 0, pausen = 0, war = false;
    hämmert(w, id, (tippt) => {
      const t = imTakt(w, id);
      if (tippt && t === null) pausen++;
      if (war && (t === null || t < vor)) { ganze++; if (griff(w, id).mal > 24) spät++; assert.ok(vor > dauer - 1.5 * DT, `${id} bricht nach ${vor} von ${dauer} s ab`); }
      else if (war) assert.ok(Math.abs(t! - vor - DT) < 1e-6, `${id} springt`);
      [vor, war] = [t ?? 0, t !== null];
    }, 11, abstand);
    assert.ok(ganze >= Math.min(40, Math.floor((40 * abstand) / dauer)) && spät > 0, `${id} alle ${abstand} s: ${ganze} ganze, ${spät} nach dem 24. Tipp`);
    assert.ok(!war);
    if (abstand < dauer) assert.equal(pausen, 0, `${id} stockt`);
  }
});

test('Der Hammer trifft bei schnellem Tippen den Amboss, auch wenn dort schon jemand arbeitet', () => {
  for (const besetzt of [false, true]) {
    const w = um(besetzt ? 10 : 3);
    if (besetzt) { for (let i = 0; i < 30 * 700 && !(werk(w).hammer > 0.9); i++) w.step(DT); assert.ok(werk(w).hammer > 0.9, 'am Amboss steht jemand'); }
    let schläge = 0, vor = werk(w).hammer;
    hämmert(w, 'ding:schmiedehammer', (tippt) => {
      const h = werk(w).hammer;
      if (tippt && vor > 0.05 && h <= 0.05) schläge++;
      assert.ok(Math.abs(h - vor) < 0.75, `ruckt: ${vor} → ${h}`);
      vor = h;
    });
    assert.ok(schläge >= 13, `${schläge} Schläge in 12 s`);
  }
});

test('Krümel hüpft daheim auch nach vielen Tipps ganze Hüpfer, und gerade heimgerufen hüpft er weiter', () => {
  const w = um(9.4);
  for (let i = 0; i < 30 * 30 && !ausflug(w)?.da; i++) w.step(DT);
  assert.ok(ausflug(w), 'Krümel ist fort');
  let daheim = 0, vor: number | null = null, hüpfer = 0;
  // Er wird gerufen, und die Kinder tippen einfach weiter.
  for (let i = 0; i < 30 * 40; i++) {
    if (i % 9 === 0) tipp(w, AUSREISSER);
    const fort = ausflug(w) !== null, t = hüpftDaheim(w);
    if (fort) assert.equal(t, null);
    else daheim++;
    if (vor === null && t !== null) assert.ok(t < DT, `steigt mitten im Hüpfer ein: ${t}`);
    if (vor !== null && t !== null && t < vor) { hüpfer++; assert.ok(vor > 0.9); }
    if (daheim > 40) assert.notEqual(t, null, 'daheim antwortet er auf jeden Tipp');
    vor = t;
    w.time += DT;
  }
  assert.ok(daheim > 300 && hüpfer > 8, `${daheim} Bilder daheim, ${hüpfer} Hüpfer`);
});

test('Glocken, Presse, Mühlen, Spinnrad und Thermometer laufen bei schnellem Tippen glatt weiter und kommen zur Ruhe', () => {
  const w = um(3);
  w.weather.wind = 0;
  const dinge: readonly (readonly [ThingId, () => number, schritt: number, mindestens: number])[] = [
    [KATZENGLOCKE, () => standVon(w).ausguck.läuten, 0.45, 1], [KATZENGLOCKE, () => standVon(w).ausguck.alarm, 0.1, 0.9], [SCHULGLOCKE, () => schulglocke(w), 0.25, 0.8], ['ding:thermometer', () => werk(w).glocke!, 0.2, 0.4],
    ['ding:thermometer', () => werk(w).celsius, 2.5, 20], [DRUCKPRESSE, () => presse(w), 0.2, 1.5], [SPINNRAD, () => spinnt(w), 0.4, 4], ...MÜHLEN.map((id, i) => [id, () => tempo(w)[i]!, 0.6, 1.9] as const),
  ];
  for (const [id, wert, schritt, mindestens] of dinge) {
    const ruhe = wert();
    let vor = ruhe, spät = 0;
    hämmert(w, id, () => {
      const jetzt = wert();
      assert.ok(Math.abs(jetzt - vor) < schritt, `${id} ruckt: ${vor} → ${jetzt}`);
      if (griff(w, id).mal > 24) spät = Math.max(spät, Math.abs(jetzt));
      vor = jetzt;
    });
    assert.ok(spät > mindestens, `${id}: ${spät}`);
    assert.ok(Math.abs(wert() - ruhe) < 0.05, `${id} ruht wieder`);
  }
});

test('Auch bei Sturm macht ein Tipp jede Mühle merklich schneller', () => {
  const w = um(10);
  w.weather.wind = 1;
  const vor = tempo(w);
  MÜHLEN.forEach((id) => tipp(w, id));
  w.time += 1;
  tempo(w).forEach((v, i) => assert.ok(v > vor[i]! * 1.4, `${MÜHLEN[i]}: ${vor[i]} → ${v}`));
});

test('Mit weniger Bewegung antwortet alles, aber sanfter', () => {
  const w = um(3);
  w.weather.wind = 0.3;
  const dinge: readonly (readonly [ThingId, (ruhig: boolean) => number])[] = [
    ...MÜHLEN.map((id, i) => [id, (r: boolean) => tempo(w, r)[i]!] as const), [SPINNRAD, (r) => spinnt(w, r)], [DRUCKPRESSE, (r) => presse(w, r)], ['ding:thermometer', (r) => Math.abs(werk(w, r).glocke!)], ['ding:schmiedehammer', (r) => werk(w, r).hammer],
  ];
  for (const [id, wert] of dinge) {
    tipp(w, id);
    let laut = 0, leise = 0;
    for (let i = 0; i < 60; i++) { w.time += DT; laut = Math.max(laut, wert(false)); leise = Math.max(leise, wert(true)); }
    assert.ok(leise > 0.05 && leise < laut * 0.7, `${id}: ${laut} ${leise}`);
  }
});

test('Der gezeichnete Brunnen geht auf einen Tipp auf, wann immer niemand auf dem Papier steht, und dann nie unter jemandem', () => {
  let auf = 0, trocken = 0;
  for (let t = 0; t < DAUER; t += 0.05) {
    const drauf = [...KINDER, HERR].some((r) => { const p = auftritt(r, t); return Math.hypot(p.x - BRUNNEN.x, p.z - BRUNNEN.z) < BRUNNEN.r + 0.2 && p.y > -0.01 && p.y < 0.01; });
    // Während der Vorstellung ist das Wasser ohnehin offen.
    if (offen(t) > 0) continue;
    trocken++;
    if (darfAuf(t) > 0.95) auf++;
    // Mit Anlauf hineinspringen dürfen sie, das spritzt.
    if (drauf && t < 14) assert.ok(darfAuf(t) < 0.02, `Wasser unter einem Kind bei ${t}`);
  }
  assert.ok(auf / trocken > 0.65, `nur ${auf} von ${trocken}`);
});

test('Der Blasebalg geht bei schnellem Tippen immer wieder ganz auf und ganz zu', () => {
  const w = um(12);
  let zu = 0, vor = werk(w).hub, unten = false;
  const voll = vor;
  hämmert(w, 'ding:blasebalg', (tippt) => {
    const h = werk(w).hub;
    assert.ok(Math.abs(h - vor) < 0.25, `ruckt: ${vor} → ${h}`);
    if (h < 0.1 * voll) { if (!unten && tippt) zu++; unten = true; } else if (h > 0.6 * voll) unten = false;
    vor = h;
  });
  assert.ok(zu >= 9, `${zu} Stöße in 12 s`);
});

test('Die Möwe fliegt jede Runde zu Ende, auch wenn man gemächlich weitertippt', () => {
  for (const alle of [0.3, 1.5, 2.5]) {
    const w = um(12);
    let vor = 0, runden = 0;
    hämmert(w, TURMSPITZE, () => {
      const u = (imTakt(w, TURMSPITZE) ?? 0) / RUNDFLUG;
      if (u < vor) { runden++; assert.ok(vor > 0.97, `alle ${alle} s: zurück auf den Platz nach ${vor}`); }
      vor = u;
    }, 11, alle);
    assert.ok(runden >= Math.floor((40 * alle) / RUNDFLUG));
  }
});

test('Jeder Salzklumpen hüpft bei schnellem Tippen zu Ende, und keiner springt', () => {
  const w = um(12), vor: ({ x?: number; y?: number; z?: number } | null)[] = [null, null];
  let ganze = 0;
  hämmert(w, 'ding:salzturm', () => {
    const p = salt.pose({ fill: 1, down: 0, tipp: { tipps: griff(w, 'ding:salzturm').tipps, klumpen: klumpen(w), jetzt: w.time, unten: 1.3, ruhig: false } });
    for (const n of [0, 1]) {
      const k = p[`klumpen${n}`]!, war = vor[n], da = k.show !== false;
      if (da && war) assert.ok(Math.hypot(k.x! - war.x!, k.y! - war.y!, k.z! - war.z!) < 0.6, `Klumpen ${n} springt`);
      if (!da && war) { ganze++; assert.ok(w.time - klumpen(w)[n]! >= KLUMPENLAUF - 1e-6, `Klumpen ${n} verschwindet unterwegs`); }
      vor[n] = da ? k : null;
    }
  });
  assert.ok(ganze >= 4, `${ganze} ganze Klumpen`);
});

test('Zusätzliche Umdrehungen springen auch bei zehn Tipps je Sekunde nicht und enden ganz', () => {
  for (const id of ['ding:spulenhaus', 'ding:papierrad', 'ding:gatter'] as const) {
    const w = um(12);
    let vor = 0;
    hämmert(w, id, () => {
      const r = runden(griff(w, id).tipps, w.time, 5, (u) => u), d = r - vor;
      // Fällt eine fertige Runde weg, fehlt eine ganze: Das sieht man nicht.
      assert.ok(Math.abs(d - Math.round(d)) < 0.45 && Math.abs(d - Math.round(d)) < DT * 2.5, `${id} springt um ${d}`);
      vor = r;
    }, 11, 0.1);
    assert.equal(vor, 0);
  }
});
