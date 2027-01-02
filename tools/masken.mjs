// Rechnet für jede Kachel, welche Dreiecke man nie sieht, und legt je Kachel ein Paket nach masken/. Wofür, steht in src/view/masken.ts.
// npm run masken [-- --frist 900]      alle, die noch fehlen; nach so vielen Sekunden fängt keine neue mehr an
// npm run masken -- 0/0 -1/0           nur diese
//
// masken/ liegt nicht im Repository und ist zugleich der Zwischenspeicher: Im Namen jedes Pakets steckt, woraus es entstand. Ändert sich ein Haus, heißt das Paket seiner Kachel anders, und nur dieses entsteht neu.
// Ein ganzer Lauf legt alte Pakete erst nach masken/alt/ und holt nur zurück, was noch stimmt: Scheitert er mittendrin, veröffentlicht niemand ein Paket, das zu einem früheren Haus gehört.
// Was fehlt, zeichnet die Seite wie gebaut. Darum endet auch ein halber Lauf ohne Fehler, sagt aber, wie viel fehlt.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { richtungen, sichtbar } from './sicht.mjs';

// Schilder malen beim Aufbau. Hier genügt eine Zeichenfläche, die alles hinnimmt.
const tinte = new Proxy(() => undefined, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : tinte), apply: () => tinte, set: () => true });
globalThis.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => tinte }) };

/** Was größer ist, zeichnet jede Qualität, solange die Stufe gilt. Das Anderthalbfache der nächsten Stufe; „niedrig“ lässt in der Ferne mehr weg (`weit` in `fein.ts`). */
const IMMER = [0.075, 0.18, 0.45, 1.6], IMMER_SCHATTEN = [0.038, 0.3, 0.6, 1.5];
/** Schmale Schatten verblassten sonst sichtbar. */
const DICHTE = 0.6;
const ORDNER = new URL('../masken/', import.meta.url), ALT = new URL('alt/', ORDNER), args = process.argv.slice(2), nimm = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const helfer = nimm('--helfer')?.split('/').map(Number), frist = Number(nimm('--frist') ?? Infinity), bis = Number(nimm('--bis') ?? Date.now() + frist * 1000), wahl = args;
mkdirSync(ALT, { recursive: true });
const pakete = (ordner) => readdirSync(ordner).filter((f) => f.endsWith('.maske') || f.endsWith('.teil'));
const name = (kachel) => kachel.replace('/', '_');
if (!helfer && !wahl.length) {
  for (const f of pakete(ORDNER)) renameSync(new URL(f, ORDNER), new URL(f, ALT));
  // Jeder Helfer baut die Welt selbst auf und nimmt sich seinen Teil der Kacheln.
  const n = availableParallelism(), ende = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok) => {
    const p = spawn(process.execPath, [import.meta.filename, '--helfer', `${i}/${n}`, '--bis', String(bis)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (b) => (text += b));
    p.on('exit', (code) => ok({ code, zahlen: text.trim().split('\n').at(-1)?.split(' ').map(Number) ?? [] }));
  })));
  // Nach einem Fehler weiß niemand, was davon noch stimmt. Der nächste Lauf prüft es.
  if (ende.every((e) => e.code === 0)) for (const f of pakete(ALT)) rmSync(new URL(f, ALT));
  const [da, neu, offen] = [0, 1, 2].map((k) => ende.reduce((s, e) => s + (e.code === 0 ? e.zahlen[k] : 0), 0)), kaputt = ende.filter((e) => e.code !== 0).length;
  console.log(`Masken: ${da} Kacheln lagen schon da, ${neu} neu gerechnet, ${offen} fehlen noch.`);
  if (offen || kaputt) console.log(`${process.env.GITHUB_ACTIONS ? '::warning title=Masken unvollständig::' : ''}${offen} Kacheln ohne Maske${kaputt ? `, ${kaputt} von ${n} Helfern gescheitert` : ''}. Die Seite zeichnet dort alles, das kostet Dreiecke. Der nächste Lauf rechnet weiter.`);
  process.exit(kaputt ? 1 : 0);
}
const { World } = await import('../src/sim/world.ts'), { houses } = await import('../src/world/layout.ts'), { Geo } = await import('../src/view/geo.ts'), { buildBuildings } = await import('../src/view/buildings.ts'), { Houses } = await import('../src/view/houses/index.ts'), { townSite } = await import('../src/view/houses/site.ts'), { TOWN } = await import('../src/view/houses/town.ts'), { plantTrees } = await import('../src/view/nature.ts'), { Scenery } = await import('../src/view/scenery.ts'), { TrackView } = await import('../src/view/rolling/trackwork.ts'), { festes } = await import('../src/view/stage.ts'), { Tiles } = await import('../src/view/tiles.ts'), { BILD, LICHTER, LISTEN, Maske, SCHATTEN } = await import('../src/view/masken.ts'), { lichtbahn } = await import('../src/view/lichtbahn.ts');
const g = new Geo();
buildBuildings(g);
const homes = new Houses(houses.filter((h) => !h.shell), townSite(plantTrees()), TOWN), areale = new Scenery(new World(), { add: (x, z, r, farbe, q, power = 1) => ({ x, z, r, color: new THREE.Color(farbe), q, power }) }, [], [], () => undefined);
const tiles = new Tiles(festes(g, homes, areale, new TrackView()), new THREE.MeshBasicMaterial());
// Dieselben Orte wie in `Stage.build`, und in jeder Kachel in derselben Reihenfolge angemeldet.
for (const p of [...homes.places, ...areale.places]) tiles.later(p.x, p.z, p.build, p.seen);
while (tiles.work({ look: new THREE.Vector3() }, 1000));
// Auch leicht von unten: Was auf einem Berg steht, ragt bei flachem Blick über die Kamera, und man sieht unter sein Dach.
const RUNDUM = richtungen(12, [-25, -10, 2, 15, 30, 45, 60, 80]), BAHN = lichtbahn().map((l) => l.map((d) => d.toArray()));
const last = (k) => tiles.stand(k).dreiecke.reduce((s, n) => s + n, 0), kacheln = tiles.namen.sort((a, b) => last(b) - last(a)).filter((k, i) => (helfer ? i % helfer[1] === helfer[0] : wahl.includes(k)));
const folgen = (z) => (z.folge ? [z.folge] : z.kinder.flatMap(folgen));
/** Alles, woraus ein Paket entsteht: das Werkzeug, das Format, der Lauf des Lichts und die Kachel selbst */
const WERKZEUG = createHash('sha256');
for (const f of ['masken.mjs', 'sicht.mjs', '../src/view/masken.ts']) WERKZEUG.update(readFileSync(new URL(f, import.meta.url)));
WERKZEUG.update(JSON.stringify(BAHN));
const schlüssel = (kachel, netze) => {
  const h = WERKZEUG.copy(), { dreiecke, lage } = tiles.stand(kachel);
  h.update(JSON.stringify([kachel, dreiecke, lage]));
  for (const { bau, nah } of netze) {
    h.update(`${bau.gruppe} ${nah}`);
    h.update(bau.form.attributes.position.array);
    for (const a of [bau.erste, tiles.stellen(bau, nah), ...bau.ecken, ...folgen(bau.zelle).map((f) => f.keys)]) h.update(a);
  }
  return h.digest('hex').slice(0, 16);
};
let da = 0, neu = 0, offen = 0;
for (const kachel of kacheln) {
  const netze = tiles.list.filter((t) => t.bau?.kachel === kachel), datei = `${name(kachel)}.${schlüssel(kachel, netze)}.maske`;
  if (helfer && existsSync(new URL(datei, ALT))) renameSync(new URL(datei, ALT), new URL(datei, ORDNER));
  if (!helfer) for (const f of pakete(ORDNER)) if (f.startsWith(`${name(kachel)}.`) && f !== datei) rmSync(new URL(f, ORDNER));
  if (existsSync(new URL(datei, ORDNER))) {
    da++;
    continue;
  }
  if (Date.now() > bis) {
    offen++;
    continue;
  }
  const ab = performance.now(), masken = Array.from({ length: LISTEN }, () => new Map()), gruppen = Map.groupBy(netze, (t) => t.bau.gruppe);
  for (const netze of gruppen.values()) {
    const pos = new Float32Array(netze.reduce((n, t) => n + t.bau.form.attributes.position.array.length, 0)), teile = [];
    let o = 0;
    for (const { bau, nah } of netze) {
      const erste = o / 3, stellen = tiles.stellen(bau, nah);
      pos.set(bau.form.attributes.position.array, o);
      o += bau.form.attributes.position.array.length;
      let k = 0;
      for (const f of folgen(bau.zelle)) f.keys.forEach((key, i) => teile.push({ nr: stellen[k++], nah, key, erste: erste + bau.erste[k - 1], ecken: bau.ecken[k - 1] }));
    }
    // Nahdetails kommen später als der Rest und messen ihren Abstand für sich: Sie verdecken nur einander.
    const rechne = (nr, schritt, sicht, frei, immer, rückseiten) => {
      const ecken = [], teil = [];
      teile.forEach(({ nah, key, erste, ecken: l }, t) => {
        // Nahdetails werfen keinen Schatten.
        if (rückseiten && nah) return;
        // Die Schattenkarte zeichnet abgewandte Flächen.
        for (let i = 0; i < l.length; i += 3) {
          ecken.push(erste + l[i], erste + l[i + (rückseiten ? 2 : 1)], erste + l[i + (rückseiten ? 1 : 2)]);
          teil.push(t);
        }
      });
      if (!teil.length) return;
      const da = sichtbar(pos, Uint32Array.from(ecken), teil, schritt, sicht, frei, (t) => (teile[t].nah ? 2 : teile[t].key > immer ? 0 : 1));
      for (let a = 0, b; a < teil.length; a = b) {
        for (b = a; teil[b] === teil[a]; ) b++;
        masken[nr].set(teile[teil[a]].nr, da.subarray(a, b));
      }
    };
    BILD.forEach((e, s) => rechne(s, e, RUNDUM, 3, IMMER[s], false));
    SCHATTEN.forEach((e, s) => BAHN.forEach((d, l) => rechne(BILD.length + s * LICHTER + l, e * DICHTE, d, 0, IMMER_SCHATTEN[s], true)));
  }
  const roh = Maske.schreib(tiles.stand(kachel), (l, t) => masken[l].get(t) ?? null), gepackt = gzipSync(roh, { level: 9 });
  // Erst fertig unter den richtigen Namen: Ein abgebrochener Lauf ließe sonst ein halbes Paket liegen.
  writeFileSync(new URL(`${datei}.teil`, ORDNER), gepackt);
  renameSync(new URL(`${datei}.teil`, ORDNER), new URL(datei, ORDNER));
  neu++;
  console.error(kachel, `${Math.round(last(kachel) / 1000)}k Dreiecke, ${(gepackt.length / 1000).toFixed(1)} KB, ${((performance.now() - ab) / 1000).toFixed(0)} s`);
}
if (helfer) console.log(da, neu, offen);
else if (offen) console.log(`${offen} fehlen noch.`);
