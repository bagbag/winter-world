/** Playwright gehört nicht zum Projekt. Genommen wird, was npx schon geholt hat und wozu ein Chromium vorliegt. */
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function findChromium() {
  const cache = join(homedir(), '.npm/_npx');
  for (const dir of existsSync(cache) ? readdirSync(cache) : []) {
    const at = join(cache, dir, 'node_modules/playwright-core/package.json');
    if (!existsSync(at)) continue;
    const { chromium } = createRequire(at)('playwright-core');
    if (existsSync(chromium.executablePath())) return chromium;
  }
  throw new Error('Kein lokales Playwright mit Chromium unter ~/.npm/_npx gefunden.');
}
