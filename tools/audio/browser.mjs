/** Dekodiert und kodiert im Browser, denn der bringt alle Formate mit. Die WebM-Hülle schreibt `mux` selbst. */
import { findChromium } from '../chromium.mjs';

const RATE = 48000;

export async function klangbrowser() {
  const browser = await findChromium().launch(), page = await browser.newPage();
  let body = Buffer.alloc(0);
  await page.route('https://ton.invalid/**', (r) => (r.request().url().endsWith('/ton') ? r.fulfill({ body }) : r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })));
  // Eine Adresse mit https: AudioEncoder gibt es nur in sicherem Zusammenhang. Ins Netz geht dabei nichts.
  await page.goto('https://ton.invalid/');
  await page.evaluate(() => {
    globalThis.base64 = (bytes) => {
      let s = '';
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(s);
    };
  });
  return {
    close: () => browser.close(),
    /** Höchstens `limit` Sekunden. Sind beide Kanäle fast gleich, bleibt einer. */
    async decode(file, limit) {
      body = file;
      const r = await page.evaluate(async ({ limit, RATE }) => {
        const x = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await (await fetch('/ton')).arrayBuffer());
        const n = Math.min(x.length, RATE * limit), ch = Array.from({ length: Math.min(2, x.numberOfChannels) }, (_, i) => x.getChannelData(i));
        let differ = 0, sum = 0;
        if (ch[1]) for (let i = 0; i < n; i += 7) {
          differ += Math.abs(ch[0][i] - ch[1][i]);
          sum += Math.abs(ch[0][i]);
        }
        const channels = ch[1] && differ > sum * 0.02 ? 2 : 1, out = new Float32Array(n * channels);
        for (let i = 0; i < n; i++) for (let j = 0; j < channels; j++) out[i * channels + j] = ch[j][i];
        // In Stücken, sonst wird die Zeichenkette zu lang
        const bytes = new Uint8Array(out.buffer), parts = [], step = 3 << 20;
        for (let i = 0; i < bytes.length; i += step) parts.push(base64(bytes.subarray(i, i + step)));
        return { channels, parts };
      }, { limit, RATE });
      const b = Buffer.concat(r.parts.map((p) => Buffer.from(p, 'base64')));
      return { channels: r.channels, samples: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
    },
    /** Opus in WebM */
    async encode(samples, channels, kbit) {
      body = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
      const r = await page.evaluate(async ({ channels, kbit, RATE }) => {
        const d = new Float32Array(await (await fetch('/ton')).arrayBuffer()), packets = [], n = d.length / channels;
        let head = null, broken = null;
        const e = new AudioEncoder({
          output: (c, meta) => {
            const b = new Uint8Array(c.byteLength);
            c.copyTo(b);
            packets.push(base64(b));
            if (meta?.decoderConfig?.description) head = [...new Uint8Array(meta.decoderConfig.description)];
          },
          error: (x) => (broken = x),
        });
        e.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: channels, bitrate: kbit * 1000, opus: { frameDuration: 20000, complexity: 10, application: 'audio' } });
        for (let i = 0; i < n; i += RATE) {
          const data = d.subarray(i * channels, Math.min(n, i + RATE) * channels);
          const a = new AudioData({ format: 'f32', sampleRate: RATE, numberOfFrames: data.length / channels, numberOfChannels: channels, timestamp: (i / RATE) * 1e6, data });
          e.encode(a);
          a.close();
        }
        await e.flush();
        if (broken) throw broken;
        return { packets, skip: head ? head[10] + head[11] * 256 : 312 };
      }, { channels, kbit, RATE });
      return mux(r.packets.map((p) => Buffer.from(p, 'base64')), channels, samples.length / channels, r.skip);
    },
  };
}

/* --------------------------------------------------------------- WebM */
const size = (n) => {
  let l = 1;
  while (n >= 2 ** (7 * l) - 1) l++;
  const b = Buffer.alloc(l);
  for (let i = l - 1, v = n; i >= 0; i--, v = Math.floor(v / 256)) b[i] = v & 255;
  b[0] |= 0x80 >> (l - 1);
  return b;
};
const el = (id, ...data) => {
  const b = Buffer.concat(data);
  return Buffer.concat([Buffer.from(id, 'hex'), size(b.length), b]);
};
const uint = (n) => {
  const a = [];
  do {
    a.unshift(n & 255);
    n = Math.floor(n / 256);
  } while (n);
  return Buffer.from(a);
};
const f64 = (v) => {
  const b = Buffer.alloc(8);
  b.writeDoubleBE(v);
  return b;
};
const text = (s) => Buffer.from(s);
/** `packets` zu je 20 ms, `n` Abtastwerte, davor `skip` Vorlauf des Kodierers. Kennungen: matroska.org/technical/elements.html */
function mux(packets, channels, n, skip) {
  const head = Buffer.alloc(19);
  head.write('OpusHead');
  head[8] = 1;
  head[9] = channels;
  head.writeUInt16LE(skip, 10);
  head.writeUInt32LE(RATE, 12);
  const track = el('ae', el('d7', uint(1)), el('73c5', uint(1)), el('83', uint(2)), el('86', text('A_OPUS')), el('63a2', head), el('56aa', uint(Math.round((skip / RATE) * 1e9))), el('56bb', uint(80000000)), el('e1', el('b5', f64(RATE)), el('9f', uint(channels))));
  const clusters = [];
  for (let i = 0; i < packets.length; i += 50) {
    const blocks = packets.slice(i, i + 50).map((p, j) => {
      const h = Buffer.alloc(4);
      h[0] = 0x81;
      h.writeInt16BE(j * 20, 1);
      h[3] = 0x80;
      return el('a3', h, p);
    });
    clusters.push(el('1f43b675', el('e7', uint(i * 20)), ...blocks));
  }
  return Buffer.concat([
    el('1a45dfa3', el('4286', uint(1)), el('42f7', uint(1)), el('42f2', uint(4)), el('42f3', uint(8)), el('4282', text('webm')), el('4287', uint(4)), el('4285', uint(2))),
    el('18538067', el('1549a966', el('2ad7b1', uint(1000000)), el('4489', f64((n + skip) / 48)), el('4d80', text('w')), el('5741', text('w'))), el('1654ae6b', track), ...clusters),
  ]);
}
