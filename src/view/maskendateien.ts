/** Die Pakete aus `tools/masken.mjs`, gepackt mit gzip. Sie heißen nicht `.gz`, sonst packt mancher Server sie schon unterwegs aus. Vite gibt ihnen Namen nach ihrem Inhalt, der Browser verwechselt also keine alten mit neuen. Ohne Pakete bleibt die Liste leer. */
const dateien = new Map(Object.entries(import.meta.glob<string>('../../masken/*.maske', { query: '?url&no-inline', import: 'default', eager: true })).map(([pfad, url]) => [pfad.split('/').at(-1)!.split('.')[0]!.replace('_', '/'), url]));
export async function holePaket(kachel: string): Promise<Uint8Array | null> {
  const url = dateien.get(kachel);
  if (!url || typeof DecompressionStream === 'undefined') return null;
  // Nur wenige sind zugleich unterwegs: Blieben sie hängen, warteten alle anderen mit.
  const r = await fetch(url, { priority: 'low', signal: AbortSignal.timeout(60_000) });
  if (!r.ok || !r.body) return null;
  return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
