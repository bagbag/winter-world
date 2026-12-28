/** Rezept → fertiger Klang (32-Bit-Gleitkomma, 48 kHz). Reines Rechnen, ohne Browser. */
const SR = 48000;

/* -------------------------------------------------------------- Filter */
/** Hoch- oder Tiefpass zweiter Ordnung, an Ort und Stelle */
function pass(x, art, f) {
  const w = (2 * Math.PI * f) / SR, s = Math.sin(w) / (2 * 0.707), c = Math.cos(w), a0 = 1 + s;
  const b = art === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [(1 - c) / 2, 1 - c, (1 - c) / 2];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = (b[0] * v + b[1] * x1 + b[2] * x2 + 2 * c * y1 - (1 - s) * y2) / a0;
    [x2, x1, y2, y1] = [x1, v, y1, y];
    x[i] = y;
  }
  return x;
}
function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const a = ((inverse ? 2 : -2) * Math.PI) / l, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += l) {
      let r = 1, m = 0;
      for (let k = 0; k < l / 2; k++) {
        const p = i + k, q = p + l / 2, t = re[q] * r - im[q] * m, u = re[q] * m + im[q] * r;
        re[q] = re[p] - t;
        im[q] = im[p] - u;
        re[p] += t;
        im[p] += u;
        const z = r * wr - m * wi;
        m = r * wi + m * wr;
        r = z;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) {
    re[i] /= n;
    im[i] /= n;
  }
}
/** Senkt Rauschen im Spektrum. Das Vorbild sind die leisesten Fenster; nie mehr als `db` weg, damit nichts gluckert. */
function denoise(x, db) {
  const N = 2048, H = 512, win = Float64Array.from({ length: N }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))), frames = [], energy = [];
  for (let s = -N + H; s < x.length; s += H) {
    const re = new Float64Array(N), im = new Float64Array(N);
    let q = 0;
    for (let i = 0; i < N; i++) {
      const v = (x[s + i] ?? 0) * win[i];
      re[i] = v;
      q += v * v;
    }
    fft(re, im);
    frames.push([s, re, im]);
    energy.push(q);
  }
  const whole = frames.map((_, i) => i).filter((i) => frames[i][0] >= 0 && frames[i][0] + N < x.length).sort((a, b) => energy[a] - energy[b]);
  const quiet = whole.slice(0, Math.max(3, (whole.length * 0.12) | 0)), noise = new Float64Array(N / 2 + 1);
  for (const i of quiet) for (let k = 0; k <= N / 2; k++) noise[k] += (frames[i][1][k] ** 2 + frames[i][2][k] ** 2) / quiet.length;
  const out = new Float32Array(x.length), floor = 10 ** (-db / 20), gain = new Float64Array(N / 2 + 1).fill(floor);
  for (const [s, re, im] of frames) {
    const want = new Float64Array(N / 2 + 1);
    for (let k = 0; k <= N / 2; k++) want[k] = Math.max(floor, Math.sqrt(Math.max(0, 1 - (2.2 * noise[k]) / (re[k] ** 2 + im[k] ** 2 + 1e-15))));
    for (let k = 0; k <= N / 2; k++) {
      const m = (want[Math.max(0, k - 1)] + want[k] * 2 + want[Math.min(N / 2, k + 1)]) / 4;
      // Sofort auf, langsam zu: Der Ausklang bleibt erhalten.
      gain[k] = m > gain[k] ? m : gain[k] * 0.7 + m * 0.3;
      re[k] *= gain[k];
      im[k] *= gain[k];
      if (k && k < N / 2) {
        re[N - k] *= gain[k];
        im[N - k] *= gain[k];
      }
    }
    fft(re, im, true);
    for (let i = 0; i < N; i++) if (s + i >= 0 && s + i < out.length) out[s + i] += ((re[i] * win[i] * H) / N) * 2;
  }
  return out;
}

/* --------------------------------------------------------------- Pegel */
const peak = (c) => {
  let p = 1e-9;
  for (const x of c) for (const v of x) p = Math.max(p, Math.abs(v));
  return p;
};
const rms = (c) => {
  let s = 0, n = 0;
  for (const x of c) for (const v of x) {
    s += v * v;
    n++;
  }
  return Math.sqrt(s / n);
};
const scale = (c, k) => {
  for (const x of c) for (let i = 0; i < x.length; i++) x[i] *= k;
};
function centre(x) {
  let m = 0;
  for (const v of x) m += v;
  m /= x.length;
  for (let i = 0; i < x.length; i++) x[i] -= m;
  return x;
}
/** Hüllkurve in Fenstern von `ms`, dazu deren Länge in Abtastwerten */
function envelope(x, ms = 4) {
  const n = Math.round((SR * ms) / 1000), o = new Float32Array(Math.ceil(x.length / n));
  for (let i = 0; i < o.length; i++) {
    let s = 0;
    for (let j = i * n; j < Math.min(x.length, i * n + n); j++) s += x[j] ** 2;
    o[i] = Math.sqrt(s / n);
  }
  return [o, n];
}
/** Gleicht Pegel über `sec` aus, damit man die Schleife nicht am Lauterwerden erkennt. */
function level(c, sec, strength) {
  const [h, w] = envelope(c[0].map((v, i) => (c.length > 1 ? (v + c[1][i]) / 2 : v)), 50), k = Math.round(sec * 20), mean = rms(c);
  const local = h.map((_, i) => {
    let s = 0, n = 0;
    for (let j = Math.max(0, i - k); j < Math.min(h.length, i + k); j++) {
      s += h[j] ** 2;
      n++;
    }
    return Math.sqrt(s / n) + 1e-6;
  });
  for (const x of c) for (let i = 0; i < x.length; i++) {
    const u = i / w - 0.5, a = Math.max(0, Math.min(h.length - 1, Math.floor(u))), b = Math.min(h.length - 1, a + 1), t = Math.max(0, Math.min(1, u - a));
    x[i] *= (mean / (local[a] * (1 - t) + local[b] * t)) ** strength;
  }
}
/** Rundet Spitzen über 0,54 weich ab, mehr als 0,9 wird es nie. */
function soften(c) {
  const top = 0.9, knee = top * 0.6;
  for (const x of c) for (let i = 0; i < x.length; i++) {
    const m = Math.abs(x[i]);
    if (m > knee) x[i] = Math.sign(x[i]) * (knee + top * 0.4 * Math.tanh((m - knee) / (top * 0.4)));
  }
}

/* -------------------------------------------------------------- Stellen */
/** Die `n` stärksten freistehenden Anschläge: Anstieg gegenüber den 60 ms davor */
function onsets(x, { n, len = 0.4, abst = len, band }) {
  const [h, w] = envelope(band ? pass(pass(x.slice(), 'hp', band[0]), 'lp', band[1]) : x), d = (1000 * w) / SR, before = Math.round(60 / d), rise = [];
  for (let i = before; i < h.length - (len * SR) / w; i++) {
    let b = 0, p = 0;
    for (let j = i - before; j < i; j++) b += h[j] / before;
    for (let j = i; j < i + 20 / d; j++) p = Math.max(p, h[j] ?? 0);
    rise.push([p - b * 1.5, i]);
  }
  rise.sort((a, b) => b[0] - a[0]);
  const at = [];
  for (const [s, i] of rise) {
    if (at.length >= n || s <= 0) break;
    if (at.every((k) => (Math.abs(k - i) * w) / SR > abst)) at.push(i);
  }
  return at.map((i) => {
    const m = Math.max(...h.subarray(i, i + Math.ceil(24 / d)));
    for (let g = 0; i > 0 && h[i] > m * 0.12 && h[i - 1] < h[i] * 1.05 && g++ < 80 / d; ) i--;
    return Math.max(0, (i * w) / SR - 0.004);
  }).sort((a, b) => a - b).filter((t, i, a) => !i || t - a[i - 1] > 0.05);
}
/** Erste hörbare Stelle; `lead` Sekunden davor beginnt der Schnitt. */
function start(x, share) {
  const [h, w] = envelope(x), m = Math.max(...h);
  let i = 0;
  while (h[i] < m * share) i++;
  return i * w;
}

/* --------------------------------------------------------------- Arten */
/** Ausschnitt einer Aufnahme: ein gemischter Kanal oder, mit `stereo`, zwei */
function cut({ channels, samples }, stereo, from = 0, to = 1e9) {
  const n = samples.length / channels, a = Math.round(from * SR), z = Math.min(n, Math.round(to * SR)), out = Array.from({ length: stereo ? 2 : 1 }, () => new Float32Array(z - a));
  for (let i = a; i < z; i++) {
    if (stereo) for (let c = 0; c < 2; c++) out[c][i - a] = samples[i * channels + (channels > 1 ? c : 0)];
    else {
      let s = 0;
      for (let c = 0; c < channels; c++) s += samples[i * channels + c];
      out[0][i - a] = s / channels;
    }
  }
  return out;
}
const clean = (c, r) => c.map((x) => {
  centre(x);
  if (r.rausch) x = denoise(x, r.rausch);
  pass(x, 'hp', r.hp ?? 40);
  if (r.lp) pass(pass(x, 'lp', r.lp), 'lp', r.lp);
  return x;
});
/** Jede Art liefert ihre Fassungen, je Fassung eine Liste von Kanälen. */
const ARTEN = {
  schlag: (r, load) => r.aus.flatMap(([name, where]) => {
    const list = Array.isArray(where), o = list ? {} : (where ?? {}), [x] = clean(cut(load(name), false, o.von, o.bis), { ...r, ...o });
    const spots = list ? where : o.n ? onsets(x, o).map((t) => [t, o.len]) : [[Math.max(0, start(x, 0.04) / SR - 0.004), o.len ?? r.len ?? 9]];
    return spots.map(([t, len]) => {
      const a = Math.max(0, Math.round(t * SR));
      let y = x.slice(a, Math.min(x.length, a + Math.round(len * SR)));
      if (!list && !o.n) {
        // Stille am Ende ab
        const quiet = peak([y]) * 0.004;
        let e = y.length;
        while (e > SR * 0.05 && Math.abs(y[e - 1]) < quiet) e--;
        y = y.slice(0, e);
      }
      const rise = Math.min(y.length >> 3, Math.round(SR * (r.an ?? 0.002))), fall = Math.min(y.length >> 1, Math.round(Math.max(0.02, ((r.ab ?? 0.35) * y.length) / SR) * SR));
      for (let i = 0; i < rise; i++) y[i] *= i / rise;
      for (let i = 0; i < fall; i++) y[y.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fall);
      scale([y], 0.9 / peak([y]));
      return [y];
    });
  }),
  schleife: (r, load) => r.aus.map(([name, von, bis]) => {
    const X = Math.round((r.blende ?? 1.5) * SR), c = clean(cut(load(name), r.stereo, von, bis), r);
    if (r.ebnen) level(c, r.ebnen === true ? 1.2 : r.ebnen, r.staerke ?? 0.8);
    const L = c[0].length - X, out = c.map((x) => {
      // Das Ende blendet in den Anfang. Je ähnlicher beide sind, desto weniger darf die Summe überhöhen.
      const o = x.slice(0, L);
      let both = 0, ea = 1e-9, eb = 1e-9;
      for (let i = 0; i < X; i++) {
        both += x[i] * x[L + i];
        ea += x[i] ** 2;
        eb += x[L + i] ** 2;
      }
      const alike = Math.max(0, both / Math.sqrt(ea * eb));
      for (let i = 0; i < X; i++) {
        const a = Math.sin(((i / X) * Math.PI) / 2), b = Math.cos(((i / X) * Math.PI) / 2);
        o[i] = (x[i] * a + x[L + i] * b) * (1 / Math.sqrt(1 + 2 * alike * a * b));
      }
      return centre(o);
    });
    scale(out, (r.eff ?? 0.14) / rms(out));
    soften(out);
    return out;
  }),
  ton: (r, load) => r.aus.map(([name]) => {
    const [x] = clean(cut(load(name), false, 0, r.len + 1.2), r), a = Math.max(0, start(x, 0.06) - Math.round(SR * 0.006)), y = x.slice(a, a + Math.round(r.len * SR)), rise = Math.round(SR * 0.004), fall = Math.round(SR * 0.3);
    for (let i = 0; i < rise; i++) y[i] *= i / rise;
    for (let i = 0; i < Math.min(fall, y.length); i++) y[y.length - 1 - i] *= i / fall;
    scale([y], r.eff ? r.eff / rms([y.subarray((SR * 0.15) | 0, Math.min(y.length, (SR * 1.2) | 0))]) : 0.8 / peak([y]));
    soften([y]);
    return [y];
  }),
  stück: (r, load) => r.aus.map(([name, von, bis]) => {
    const c = clean(cut(load(name), r.stereo, von, bis), { hp: 35, ...r }), n = c[0].length, rise = SR * 0.02, fall = SR * r.ab;
    if (r.ebnen) level(c, r.ebnen, r.staerke);
    for (const x of c) {
      for (let i = 0; i < rise; i++) x[i] *= i / rise;
      for (let i = 0; i < fall; i++) x[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fall);
    }
    scale(c, (r.eff ?? 0.1) / rms(c));
    soften(c);
    return c;
  }),
};

/** `load(name)` liefert eine Aufnahme als `{ channels, samples }`. Alle Fassungen stehen danach hintereinander, `parts` nennt Beginn und Dauer. */
export function schneide(r, load) {
  const takes = ARTEN[r.art](r, load), channels = takes[0].length, loop = r.art === 'schleife', pad = Math.round((loop ? 0.12 : 0.06) * SR);
  let n = 0;
  const at = takes.map(([x]) => {
    const a = n + pad;
    n = a + x.length + pad;
    return [a, x.length];
  });
  const samples = new Float32Array(n * channels);
  takes.forEach((c, i) => c.forEach((x, j) => {
    const [a, len] = at[i];
    // Schleifen bekommen an beiden Enden etwas von sich selbst, dann ist der genaue Schnittpunkt gleichgültig.
    const from = loop ? -pad : 0, to = loop ? len + pad : len;
    for (let k = from; k < to; k++) samples[(a + k) * channels + j] = x[(k + len) % len];
  }));
  return { samples, channels, art: r.art, parts: at.map(([a, len]) => [+(a / SR).toFixed(5), +(len / SR).toFixed(5)]), ...(r.art === 'ton' ? { tones: r.aus.map(([, midi]) => midi) } : {}) };
}
