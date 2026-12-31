import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';

/** `null` ohne Git oder außerhalb eines Archivs. Gebaut wird trotzdem. */
function git(...args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}
/**
 * Welche Fassung läuft, steht auf der Messtafel (src/diagnose.ts): Sonst weiß auf dem Foto niemand, ob das Gerät noch eine alte aus dem Zwischenspeicher nahm.
 * „+“ heißt, beim Bauen lag Ungespeichertes darüber, „?“, der Commit ist unbekannt.
 */
const stand = `${git('rev-parse', '--short', 'HEAD') ?? '?'}${git('status', '--porcelain') ? '+' : ''}, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;

export default defineConfig({ define: { 'import.meta.env.VITE_STAND': JSON.stringify(stand) } });
