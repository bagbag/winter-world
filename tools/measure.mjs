/**
 * Misst Rechenzeit, Startzeit, Bilder im Stand und beim Hineinfahren und vergleicht zwei Stände. Jeder Aufruf bleibt unter
 * den 10 Sekunden von tools/browser.mjs.
 *
 *   node tools/browser.mjs node tools/measure.mjs vergleich <Ausgabeordner> <Adresse alt> <Stufe> <Uhrzeit> <Blick> <Adresse neu>
 *   node tools/browser.mjs --alone node tools/measure.mjs node  <Ausgabeordner>
 *   node tools/browser.mjs --alone node tools/measure.mjs start <Ausgabeordner> <Adresse> [Stufe]
 *   node tools/browser.mjs --alone node tools/measure.mjs blick <Ausgabeordner> <Adresse> <Stufe> <Uhrzeit> <Blick> [Blick]
 *   node tools/browser.mjs --alone node tools/measure.mjs fahrt <Ausgabeordner> <Adresse> <Stufe> <Uhrzeit> <Blick>
 *   node tools/measure.mjs tabelle <Ausgabeordner>
 *
 * Auf dem Rechner laufen oft andere Programme auf der Grafikkarte. Verlässlich ist deshalb nur `vergleich`: Er zeichnet alt und
 * neu im selben Lauf abwechselnd, nennt das Verhältnis und zählt abweichende Bildpunkte. Mehrmals wiederholen.
 * --alone hält alle anderen auf, darum nur für `start` und einzelne Zeiten. `vergleich`, `blick` und `fahrt` brauchen die
 * Entwicklungsfassung, `start` misst auch den Produktionsbau. `node` misst den Quelltext neben diesem Skript.
 * Jeder Lauf hängt Zeilen an messung.jsonl an, `tabelle` macht daraus messung.md. Vergleichbar sind nur Läufe derselben Sitzung.
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, newPage, openBench } from './bench-page.mjs';

/** x, z, Drehung, Neigung, Abstand */
const VIEWS = {
  tisch: [0, 0, 0, 0.75, 800],
  stadt: [0, 6, 0, 0.55, 190],
  markt: [-12, 4, 0, 0.62, 45],
  wald: [-80, -30, 0.4, 0.4, 60],
  figur: [0, 0, 0.3, 0.42, 14],
  glutwinkel: [300, -160, 0, 0.55, 150],
  ofen: [302, -178, 0, 0.5, 45],
  klemmenau: [245, 0, 0, 0.55, 150],
  umspannwerk: [240, -20, 0, 0.5, 45],
  vorläufig: [290, 170, 0, 0.55, 150],
  bauplätze: [290, 172, 0, 0.5, 45],
  streichholzwald: [-245, 0, 0, 0.55, 130],
  wollweiden: [-240, 150, 0, 0.55, 150],
  gipsgebirge: [40, -155, 0, 0.55, 170],
  harzmeer: [0, 170, 0, 0.55, 170],
  buecherkuppen: [-250, -140, 0, 0.55, 150],
  hafen: [0, 84, 0, 0.5, 45],
  papiermühle: [-262, -170, 0, 0.5, 45],
  salzstollen: [81, -143, 0, 0.5, 45],
  sägewerk: [-242, 2, 0, 0.5, 45],
  spinnerei: [-237, 133, 0, 0.5, 45],
};
const LEVELS = ['niedrig', 'mittel', 'hoch'], FRAMES = 60, LEAD = 2700, STEPS = 3000;
const usage = () => {
  console.error('Aufruf: node tools/measure.mjs node|start|blick|fahrt|vergleich|tabelle <Ausgabeordner> …, Näheres im Kopf der Datei');
  process.exit(2);
};
const sorted = (l) => [...l].sort((a, b) => a - b);
const median = (l) => sorted(l)[l.length >> 1];
const p95 = (l) => sorted(l)[Math.floor(l.length * 0.95)];
/** Ruhigstes Zehntel: Andere Programme auf der Grafikkarte machen Bilder nur langsamer, nie schneller. */
const calm = (l) => sorted(l)[Math.floor(l.length * 0.1)];
const [mode, out, url, level = 'hoch', hour, ...names] = process.argv.slice(2), other = mode === 'vergleich' ? names.pop() : undefined;
if (!out || !['node', 'start', 'blick', 'fahrt', 'vergleich', 'tabelle'].includes(mode)) usage();
if (mode !== 'node' && mode !== 'tabelle' && (!url || !LEVELS.includes(level))) usage();
if (['blick', 'fahrt', 'vergleich'].includes(mode) && (!(Number(hour) >= 0) || !names.length || names.some((n) => !VIEWS[n]))) usage();
mkdirSync(out, { recursive: true });
const file = join(out, 'messung.jsonl');
const put = (row) => {
  appendFileSync(file, `${JSON.stringify({ mode, ...row })}\n`);
  console.log(JSON.stringify(row));
};

/** Ein Lauf je Aufruf, weil der Lageplan beim Laden entsteht. */
async function measureNode() {
  const t0 = performance.now();
  await import('../src/world/layout.ts');
  const t1 = performance.now();
  const { World, STEP } = await import('../src/sim/world.ts');
  const w = new World(), t2 = performance.now();
  for (let i = 0; i < LEAD; i++) w.step(STEP);
  const t3 = performance.now();
  for (let i = 0; i < STEPS; i++) w.step(STEP);
  put({ plan: t1 - t0, lead: t3 - t2, step: (performance.now() - t3) / STEPS });
}

/** Zeit bis zum ersten fertigen Bild. Erkannt wird es am ersten Zeichenaufruf auf die Leinwand, das geht auch im Produktionsbau. */
async function measureStart(browser) {
  const page = await newPage(browser, level);
  await page.addInitScript(() => {
    const G = WebGL2RenderingContext.prototype, { bindFramebuffer, drawArrays, drawElements } = G;
    let canvas = true, done = false;
    G.bindFramebuffer = function (t, f) {
      if (t !== this.READ_FRAMEBUFFER) canvas = !f;
      return bindFramebuffer.call(this, t, f);
    };
    const seen = (gl) => {
      if (done || !canvas) return;
      done = true;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      window.firstImage = performance.now();
    };
    G.drawArrays = function (...a) { drawArrays.apply(this, a); seen(this); };
    G.drawElements = function (...a) { drawElements.apply(this, a); seen(this); };
    // Längste Blockade: So lange antwortet die Seite nicht.
    window.blocks = [];
    new PerformanceObserver((l) => window.blocks.push(...l.getEntries().map((e) => [e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
  });
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.firstImage, null, { timeout: 60_000 });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({
    first: window.firstImage,
    block: Math.max(0, ...window.blocks.filter(([s]) => s < window.firstImage).map(([, d]) => d)),
    marks: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('start:')).map((m) => [m.name.slice(6), m.startTime]),
  }));
  put({ url, level, ...r });
}

async function measureViews(browser) {
  const { page, gpu, errors } = await openBench(browser, url, level);
  for (const name of names) {
    const r = await page.evaluate(({ view, hour, frames, drive }) => {
      const { stage, eng } = window.ww, { frame, jump, settle, complete } = window.bench, list = [];
      const from = Math.min(view[4] * 4, 400);
      settle(hour, drive ? [...view.slice(0, 4), from] : view);
      if (!drive) {
        complete();
        for (let i = 0; i < 5; i++) frame(1 / 60);
      }
      const far = stage.shadow.far.draws, total = drive ? 180 : frames;
      for (let i = 0; i < total; i++) {
        // In zwei Sekunden heran, dann eine Sekunde stehen. Nahdetails entstehen dabei wie im Betrieb.
        if (drive) jump([...view.slice(0, 4), from * (view[4] / from) ** Math.min(1, i / 120)]);
        list.push(frame(1 / 60));
      }
      return { list, far: stage.shadow.far.draws - far, pending: stage.tiles.pending, lamps: stage.maps.lamps.length, pixel: eng.gl.getPixelRatio() };
    }, { view: VIEWS[name], hour: Number(hour), frames: FRAMES, drive: mode === 'fahrt' });
    await page.screenshot({ path: join(out, `${mode}-${name}-${hour}-${level}.jpg`), type: 'jpeg', quality: 85 });
    if (errors.length) throw new Error(errors.join(' | '));
    const all = r.list.map((f) => f.all);
    put({
      url, gpu, level, hour: Number(hour), name, calm: calm(all), ms: median(all), p95: p95(all), max: Math.max(...all), cpu: median(r.list.map((f) => f.cpu)),
      calls: Math.max(...r.list.map((f) => f.calls)), triangles: Math.max(...r.list.map((f) => f.triangles)),
      far: r.far, pending: r.pending, lamps: r.lamps, pixel: r.pixel,
      ...(mode === 'fahrt' ? { late: all.filter((v) => v > 1000 / 60).length } : {}),
    });
  }
}

/** Zwei Seiten im selben Browser, abwechselnd je fünf Bilder. Beide rechnen dieselben Schritte, also muss auch das Bild gleich sein. */
async function measurePair(browser) {
  const sides = await Promise.all([url, other].map((u) => openBench(browser, u, level))), view = VIEWS[names[0]];
  await Promise.all(sides.map(({ page }) => page.evaluate(({ view, hour }) => {
    window.bench.settle(hour, view);
    window.bench.complete();
    for (let i = 0; i < 4; i++) window.bench.frame(1 / 60);
  }, { view, hour: Number(hour) })));
  const lists = [[], []];
  for (let round = 0; round < 6; round++)
    // Wer zuerst zeichnet, wechselt: Sonst träfe eine wachsende Störung immer dieselbe Seite.
    for (const k of round % 2 ? [1, 0] : [0, 1])
      lists[k].push(...(await sides[k].page.evaluate(() => Array.from({ length: 5 }, () => window.bench.frame(1 / 60)).slice(1))));
  const [a, b] = await Promise.all(sides.map(async ({ page }, k) => {
    const png = await page.evaluate(() => (window.bench.frame(1 / 60), document.querySelector('canvas').toDataURL('image/png')));
    writeFileSync(join(out, `vergleich-${names[0]}-${hour}-${level}-${k ? 'neu' : 'alt'}.png`), Buffer.from(png.split(',')[1], 'base64'));
    return png;
  }));
  const pixels = await sides[0].page.evaluate(async (list) => {
    const [p, q] = await Promise.all(list.map(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = new OffscreenCanvas(img.width, img.height).getContext('2d');
      c.drawImage(img, 0, 0);
      return c.getImageData(0, 0, img.width, img.height).data;
    }));
    let some = 0, clear = 0;
    for (let i = 0; i < p.length; i += 4) {
      const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
      if (d > 2) some++;
      if (d > 16) clear++;
    }
    return { all: p.length / 4, some, clear };
  }, [a, b]);
  const errors = sides.flatMap((s) => s.errors);
  if (errors.length) throw new Error(errors.join(' | '));
  const sum = (l) => ({ calm: calm(l.map((f) => f.all)), ms: median(l.map((f) => f.all)), calls: Math.max(...l.map((f) => f.calls)), triangles: Math.max(...l.map((f) => f.triangles)) });
  const [old, now] = lists.map(sum);
  put({ url, other, level, hour: Number(hour), name: names[0], old, now, ratioCalm: now.calm / old.calm, ratio: now.ms / old.ms, pixels });
}

function table() {
  const rows = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l)), of = (m) => rows.filter((r) => r.mode === m);
  const n = (v, d = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  const mid = (l, f) => median(l.map(f));
  const grid = (head, body) => (body.length ? `\n| ${head.join(' | ')} |\n|${'---|'.repeat(head.length)}\n${body.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n` : '');
  const groups = (l) => [...Map.groupBy(l, (r) => [r.url, r.name, r.hour, r.level].join('|'))].sort(([a], [b]) => a.localeCompare(b)).map(([, g]) => g);
  const text = `# Messung

Grafik: ${rows.find((r) => r.gpu)?.gpu ?? 'nicht gemessen'}, 1440 x 810. Bei mehreren Läufen die Mitte, beim ruhigsten Zehntel der kleinste Wert. Je Bild auf die fertige Grafik gewartet.
${grid(['Node, Läufe', 'Lageplan ms', `${LEAD} Schritte Vorlauf ms`, 'ein Schritt ms'], of('node').length ? [[of('node').length, n(mid(of('node'), (r) => r.plan)), n(mid(of('node'), (r) => r.lead)), n(mid(of('node'), (r) => r.step), 4)]] : [])}${
  grid(['Start', 'Stufe', 'Läufe', 'erstes Bild ms', 'längste Blockade ms', 'Marken (letzter Lauf, ms)'], groups(of('start')).map((l) => [l[0].url, l[0].level, l.length, n(mid(l, (r) => r.first), 0), n(mid(l, (r) => r.block), 0), l.at(-1).marks.map(([k, t]) => `${k} ${n(t, 0)}`).join(', ')]))}${
  grid(['Blick', 'Uhr', 'Stufe', 'Läufe', 'ruhigstes Zehntel ms', 'Mitte ms', '95 % unter', 'längstes', 'davon CPU', 'Aufrufe', 'Dreiecke'], groups(of('blick')).map((l) => [l[0].name, n(l[0].hour), l[0].level, l.length, n(Math.min(...l.map((r) => r.calm))), n(mid(l, (r) => r.ms)), n(mid(l, (r) => r.p95)), n(mid(l, (r) => r.max)), n(mid(l, (r) => r.cpu)), l.at(-1).calls, n(l.at(-1).triangles, 0)]))}${
  grid(['Fahrt', 'Uhr', 'Stufe', 'Läufe', 'ruhigstes Zehntel ms', 'Mitte ms', '95 % unter', 'längstes', 'Bilder über 16,7 ms'], groups(of('fahrt')).map((l) => [l[0].name, n(l[0].hour), l[0].level, l.length, n(Math.min(...l.map((r) => r.calm))), n(mid(l, (r) => r.ms)), n(mid(l, (r) => r.p95)), n(mid(l, (r) => r.max)), mid(l, (r) => r.late)]))}${
  grid(['Vergleich', 'Uhr', 'Stufe', 'Läufe', 'neu/alt, ruhigstes Zehntel', 'neu/alt, Mitte', 'Aufrufe alt → neu', 'Dreiecke alt → neu', 'Bildpunkte deutlich anders'], groups(of('vergleich')).map((l) => [l[0].name, n(l[0].hour), l[0].level, l.length, n(mid(l, (r) => r.ratioCalm), 2), n(mid(l, (r) => r.ratio), 2), `${l.at(-1).old.calls} → ${l.at(-1).now.calls}`, `${n(l.at(-1).old.triangles, 0)} → ${n(l.at(-1).now.triangles, 0)}`, `${n((l.at(-1).pixels.clear / l.at(-1).pixels.all) * 100, 3)} %`]))}`;
  writeFileSync(join(out, 'messung.md'), text);
  console.log(text);
}

if (mode === 'node') await measureNode();
else if (mode === 'tabelle') table();
else {
  const browser = await launch();
  try {
    await ({ start: measureStart, vergleich: measurePair }[mode] ?? measureViews)(browser);
  } finally {
    await browser.close();
  }
}
