/**
 * Misst Aufbau, Vorlauf und Simulationsschritt in Node, dann fünf Blicke zu zwei Uhrzeiten im Browser.
 *
 *   npm run -s browser -- --alone node tools/measure.mjs http://localhost:5199/ <Ausgabeordner>
 *
 * --alone hält andere Browserläufe des Projekts fern, die sonst die Zeiten verfälschen.
 * Braucht die Entwicklungsfassung (window.ww) und ein lokal vorhandenes Playwright samt Chromium.
 * Schreibt messung.md und je Blick ein Bild. Vergleichbar sind nur Läufe derselben Sitzung ohne andere Grafiklast.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [url, out] = process.argv.slice(2);
if (!url || !out) {
  console.error('Aufruf: npm run -s browser -- --alone node tools/measure.mjs <Adresse> <Ausgabeordner>');
  process.exit(2);
}
const HOURS = [12.5, 18.5];
/** x, z, Drehung, Neigung, Abstand; der Blick auf eine Figur sucht sich seine Mitte selbst. */
const VIEWS = [
  ['tisch', [0, 0, 0, 0.75, 800]],
  ['stadt', [0, 6, 0, 0.55, 190]],
  ['markt', [-12, 4, 0, 0.62, 45]],
  ['wald', [-80, -30, 0.4, 0.4, 60]],
  ['figur', [0, 0, 0.3, 0.42, 14]],
];
const FRAMES = 60;
const LEAD = 2700;
const STEPS = 3000;
const RUNS = 3;

const sorted = (l) => [...l].sort((a, b) => a - b);
const median = (l) => sorted(l)[l.length >> 1];
const p95 = (l) => sorted(l)[Math.floor(l.length * 0.95)];
const ms = (v, n = 1) => v.toFixed(n).replace('.', ',');

/** Jede Probe in einem eigenen Prozess, weil der Lageplan beim Laden entsteht. */
function measureNode() {
  const src = (f) => JSON.stringify(new URL(`../src/${f}`, import.meta.url).href);
  const code = `
    const t0 = performance.now();
    await import(${src('world/layout.ts')});
    const t1 = performance.now();
    const { World, STEP } = await import(${src('sim/world.ts')});
    const w = new World(), t2 = performance.now();
    for (let i = 0; i < ${LEAD}; i++) w.step(STEP);
    const t3 = performance.now();
    for (let i = 0; i < ${STEPS}; i++) w.step(STEP);
    console.log(JSON.stringify([t1 - t0, t3 - t2, (performance.now() - t3) / ${STEPS}]));`;
  const runs = Array.from({ length: RUNS }, (_, i) => {
    console.log(`Node: Lauf ${i + 1} von ${RUNS}`);
    return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' }).trim().split('\n').at(-1));
  });
  return [0, 1, 2].map((k) => median(runs.map((r) => r[k])));
}

/** Playwright gehört nicht zum Projekt. Genommen wird, was npx schon geholt hat und wozu ein Chromium vorliegt. */
function findChromium() {
  const cache = join(homedir(), '.npm/_npx');
  for (const dir of existsSync(cache) ? readdirSync(cache) : []) {
    const at = join(cache, dir, 'node_modules/playwright-core/package.json');
    if (!existsSync(at)) continue;
    const { chromium } = createRequire(at)('playwright-core');
    if (existsSync(chromium.executablePath())) return chromium;
  }
  throw new Error('Kein lokales Playwright mit Chromium unter ~/.npm/_npx gefunden.');
}

async function measureBrowser() {
  // channel: volles Chromium ohne Fenster. Die abgespeckte Fassung rechnet Grafik ohne Grafikkarte.
  const browser = await findChromium().launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
    // Feste Stufe, sonst regelt die Seite unter Last herunter und jede Zeile misst etwas anderes.
    await context.addInitScript(() => localStorage.setItem('tischrand.wahl', JSON.stringify({ quality: 'hoch' })));
    const page = await context.newPage();
    // Ohne Verbindung zum Entwicklungsserver lädt die Seite nicht neu, wenn jemand Dateien ändert.
    await page.routeWebSocket(/.*/, () => {});
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.ww, null, { timeout: 60_000 }).catch(() => {
      throw new Error(`Die Seite meldet kein window.ww. ${errors.join(' | ')}`);
    });
    page.on('framenavigated', (f) => f === page.mainFrame() && errors.push('Die Seite wurde während der Messung neu geladen.'));
    await page.click('[data-a=leise]');
    const gpu = await page.evaluate(() => {
      const gl = window.ww.eng.gl.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
      return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    });
    if (/swiftshader|llvmpipe|software/i.test(gpu)) throw new Error(`Keine echte Grafikkarte: ${gpu}`);

    console.log(`Browser bereit: ${gpu}`);
    const rows = [];
    for (const hour of HOURS)
      for (const [name, view] of VIEWS) {
        const aim = () => page.evaluate(({ name, view, hour }) => {
          const { w, rig, free } = window.ww;
          let [x, z, yaw, pitch, dist] = view, who = '';
          if (name === 'figur') {
            // Der Angler sitzt immer am selben Fleck. So bleibt das Bild von Lauf zu Lauf vergleichbar.
            const p = w.people.list.find((q) => q.visible && q.name === 'Eisangler Ansgar') ?? w.people.list.find((q) => q.visible);
            [x, z, who] = [p.x, p.z, p.name];
          }
          w.hour = hour;
          w.weather.auto = false;
          w.weather.set('klar', 1e9);
          // Ohne diesen Sprung zögen Wolken und Nebel vom Vorlauf noch durch die ersten Blicke.
          Object.assign(w.weather, { snowfall: 0, wind: 0.15, cloud: 0, mist: 0, cover: 0.45 });
          free();
          rig.onInput();
          rig.jump({ x, z, yaw, pitch, dist }, true);
          return { who, time: w.time };
        }, { name, view, hour });
        // Licht und Kamera schwingen in Weltzeit ein, unabhängig von der Bildrate. Nach einem Sprung der Uhr dauert es länger.
        const { who, time } = await aim();
        await page.waitForFunction((t) => window.ww.w.time > t, time + (name === VIEWS[0][0] ? 6 : 1.5), { timeout: 60_000 });

        // Alles in einem Zug, damit die Bildschleife der Seite nicht dazwischenkommt.
        const r = await page.evaluate((frames) => {
          const { w, eng, stage } = window.ww, gl = eng.gl.getContext(), px = new Uint8Array(4), info = eng.gl.info;
          const all = [], cpu = [];
          let calls = 0, triangles = 0;
          for (let i = -5; i < frames; i++) {
            info.reset();
            const t0 = performance.now();
            w.step(1 / 60);
            stage.update(w, 1 / 60);
            // eng.render setzt die Zählung zurück; Vorarbeiten wie die Lichtkarte zählen mit.
            const pre = { ...info.render };
            eng.render();
            const t1 = performance.now();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            const t2 = performance.now();
            if (i < 0) continue;
            all.push(t2 - t0);
            cpu.push(t1 - t0);
            calls = Math.max(calls, pre.calls + info.render.calls);
            triangles = Math.max(triangles, pre.triangles + info.render.triangles);
          }
          return { all, cpu, calls, triangles, geometries: info.memory.geometries, textures: info.memory.textures, quality: eng.quality, pixel: eng.gl.getPixelRatio() };
        }, FRAMES);
        const label = `${name}-${String(hour).replace('.5', '30')}`;
        await page.screenshot({ path: join(out, `${label}.jpg`), type: 'jpeg', quality: 85 });
        if (errors.length) throw new Error(errors.join(' | '));
        rows.push({ label, who, ...r });
        console.log(label, `${ms(median(r.all))} ms`, r.calls, r.triangles, who);
      }
    return { gpu, rows };
  } finally {
    await browser.close();
  }
}

mkdirSync(out, { recursive: true });
const [build, lead, step] = measureNode();
console.log(`Node: Lageplan ${ms(build)} ms, Vorlauf ${ms(lead)} ms, Schritt ${ms(step, 4)} ms`);
const { gpu, rows } = await measureBrowser();
const text = `# Messung ${new Date().toLocaleString('de-DE')}

- Adresse: ${url}
- Grafik: ${gpu}, 1440 x 810, Stufe ${rows[0].quality}, Pixeldichte ${ms(rows[0].pixel, 2)}
- Node ${process.version}: Mitte aus ${RUNS} Läufen. Browser: Mitte aus ${FRAMES} Bildern, je Bild auf die fertige Grafik gewartet.

| Node | ms |
|---|---|
| Lageplan aufbauen | ${ms(build)} |
| ${LEAD} Schritte Vorlauf | ${ms(lead)} |
| ein Schritt | ${ms(step, 4)} |

| Blick | ms je Bild | 95 % unter | davon CPU | Aufrufe | Dreiecke | Geometrien | Texturen |
|---|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.label}${r.who ? ` (${r.who})` : ''} | ${ms(median(r.all))} | ${ms(p95(r.all))} | ${ms(median(r.cpu))} | ${r.calls} | ${r.triangles.toLocaleString('de-DE')} | ${r.geometries} | ${r.textures} |`).join('\n')}
`;
writeFileSync(join(out, 'messung.md'), text);
console.log(`\n${text}`);
