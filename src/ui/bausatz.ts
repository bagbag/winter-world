/**
 * Der Bausatz im Karton: alles, was sich auf dem Startbild auspackt, gezeichnet aus wenigen Formen. Maße in Bühneneinheiten, Ursprung jeder
 * Zeichnung unten in der Mitte. Kein three, keine Bilddateien: Das hier hält den ersten Augenblick auf und bleibt deshalb klein.
 */

/** Wie ein Teil auf Tippen antwortet */
export type Art = 'wackelt' | 'haus' | 'hüpft' | 'kopf';
export type Teil = {
  readonly bild: string; readonly art: Art;
  /** Breite und Höhe der Zeichnung */
  readonly maß: readonly [number, number];
  /** Fußpunkt auf der breiten und auf der schmalen Bühne */
  readonly breit: readonly [number, number]; readonly schmal: readonly [number, number];
  /** Leuchtet später für sich auf */
  readonly licht?: string;
  /** Landet erst einmal auf dem Kopf */
  readonly kopfüber?: true;
  /** Was in der Anleitung steht, wenn dieses Teil an der Reihe ist */
  readonly schritt?: string;
};

const SCHNEE = 'url(#b-dach)', DUNKEL = '#1c2540', KONTUR = '#141b30';
export const svg = (w: number, h: number, inhalt: string): string => `<svg viewBox="${-w / 2} ${-h} ${w} ${h}">${inhalt}</svg>`;
const f = (farbe: string, d: string, mehr = ''): string => `<path fill="${farbe}" d="${d}" ${mehr}/>`;
const n = (x: number): string => String(Math.round(x * 100) / 100);
const vieleck = (farbe: string, p: readonly (readonly [number, number])[]): string => `<path fill="${farbe}" d="M${p.map((q) => q.map(n).join(' ')).join('L')}z"/>`;
const oval = (farbe: string, x: number, y: number, rx: number, ry = rx, mehr = ''): string => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${farbe}" ${mehr}/>`;
const schatten = (rx: number, x = 0): string => oval('#1b254555', x, -0.9, rx, rx * 0.16);

/** Einmal im Dokument: Farbverläufe für alle Zeichnungen */
const verlauf = (id: string, ...farben: string[]): string => `<linearGradient id="b-${id}" x2="0" y2="1">${farben.map((c, i) => `<stop offset="${i / (farben.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
export const FARBEN = `<svg width="0" height="0" style="position:absolute"><defs>${verlauf('dach', '#f4f7ff', '#a9b9dc')}${verlauf('tann', '#1d4a38', '#2c6049', '#dfe8f4')}${verlauf('tann2', '#143629', '#1f4c3a', '#aebfda')}${verlauf('berg', '#ffffff', '#c3cfe8', '#8c9cc6')}${verlauf('berg2', '#aebbdc', '#6d7dad')}${verlauf('pappe', '#c79d63', '#9a7241')}${verlauf('gold', '#fff3b0', '#ffb52e')}<radialGradient id="b-schein"><stop stop-color="#ffcf70" stop-opacity=".95"/><stop offset=".45" stop-color="#ffab45" stop-opacity=".42"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient><radialGradient id="b-watte" cy=".42"><stop stop-color="#ecebf2"/><stop offset=".55" stop-color="#bccbe8"/><stop offset="1" stop-color="#7f93c2"/></radialGradient></defs></svg>`;

/** Tannen wie in der Welt: gefaltetes Papier, unten verschneit */
function tanne(w: number, h: number, stufen: number, zacken = 7): string {
  let s = schatten(w * 0.46) + `<path fill="#4a2c1e" d="M${-w * 0.055} -${h * 0.13}h${w * 0.11}V-.8h-${w * 0.11}z"/>`;
  for (let k = 0; k < stufen; k++) {
    const q = k / stufen, r = (w / 2) * (1 - q * 0.68), y = -h * (0.09 + q * 0.7), spitze = Math.max(-h, y - h * (0.42 - q * 0.1));
    for (let i = 0; i < zacken; i++) {
      const x = (j: number): number => -r * Math.cos((Math.PI * j) / zacken), tief = (j: number): number => y + r * 0.2 * Math.sin((Math.PI * j) / zacken), m = i + 0.5;
      s += vieleck('url(#b-tann2)', [[0, spitze], [x(i), tief(i) - r * 0.1], [x(m), tief(m) + r * 0.12]]) + vieleck('url(#b-tann)', [[0, spitze], [x(m), tief(m) + r * 0.12], [x(i + 1), tief(i + 1) - r * 0.1]]);
    }
  }
  return s;
}

type Haus = { readonly bau: string; readonly licht: string; readonly breite: number; readonly höhe: number };
/** Giebelhaus schräg von oben: Vorderwand, rechte Seite, verschneites Dach. Fenster gibt es zweimal, dunkel im Bau und hell im Licht. */
function haus(w: number, h: number, giebel: number, tief: number, wand: string, seite: string, balken = false): Haus {
  const dx = tief * 0.8, dy = tief * 0.36, breite = w + dx + 6, l = -(w + dx) / 2, r = l + w, m = l + w / 2, unten = -1;
  const y = (v: number): number => unten - v, F: [number, number, number, number, number][] = [];
  const reihen = h > 11 ? 2 : 1;
  for (let k = 0; k < reihen; k++) for (const s of k || reihen === 1 ? [-1, 1] : [-1.12, 1.12]) F.push([m + s * w * 0.24, 2.6 + (k * h) / 2.1, 2.3, 3, 0]);
  F.push([m, h + giebel * 0.16, 2, 2.5, 0]);
  for (const s of [0.28, 0.7]) for (let k = 0; k < reihen; k++) F.push([r + dx * s, 2.6 + (k * h) / 2.1 + dy * s, 2, 3, dy / dx]);
  const fenster = (rahmen: string, glas: string): string => F.map(([x, v, b, t, neigt]) => {
    const e = (u: number, z: number): [number, number] => [x + u, y(v + z) - u * neigt], b2 = b / 2;
    return vieleck(rahmen, [e(-b2 - 0.4, -0.4), e(b2 + 0.4, -0.4), e(b2 + 0.4, t + 0.4), e(-b2 - 0.4, t + 0.4)]) + vieleck(glas, [e(-b2, 0), e(b2, 0), e(b2, t), e(-b2, t)]) + `<path stroke="${rahmen}" stroke-width=".35" d="M${e(0, 0).map(n)}L${e(0, t).map(n)}M${e(-b2, t * 0.55).map(n)}L${e(b2, t * 0.55).map(n)}"/>`;
  }).join('');
  const first: [number, number] = [m, y(h + giebel)], hinten: [number, number] = [m + dx, y(h + giebel + dy)];
  const holz = balken ? `<path fill="none" stroke="#4b2f22" stroke-width=".8" d="M${n(l + 0.4)} ${n(unten)}V${n(y(h))}H${n(r - 0.4)}V${n(unten)}M${n(l)} ${n(y(h * 0.52))}H${n(r)}M${n(m)} ${n(y(h))}L${n(l + w * 0.2)} ${n(y(h + giebel * 0.36))}M${n(m)} ${n(y(h))}L${n(r - w * 0.2)} ${n(y(h + giebel * 0.36))}"/>` : '';
  const bau = oval('#1b254550', dx * 0.2, unten + 0.1, breite * 0.5, 2.2)
    + vieleck(seite, [[r, unten], [r + dx, unten - dy], [r + dx, y(h) - dy], [r, y(h)]])
    + vieleck(wand, [[l, unten], [r, unten], [r, y(h)], first, [l, y(h)]]) + holz
    + f('#4b2a20', `M${n(m - 1.4)} ${unten}v-4.200a1.400 1.400 0 0 1 2.800 0v4.200z`) + oval('#ffcf70', m + 0.8, unten - 2.2, 0.28)
    // Schornstein mit Mütze
    + f('#8c4636', `M${n(m + dx * 0.6 + 1.8)} ${n(first[1] - dy * 0.6 + 4)}v-6.500h2.600v7.600z`) + f('#f4f7ff', `M${n(m + dx * 0.6 + 1.5)} ${n(first[1] - dy * 0.6 - 2.2)}q1.600-2 3.200 0z`)
    + vieleck(SCHNEE, [first, hinten, [r + dx + 1.1, y(h - 1.2) - dy], [r + 1.1, y(h - 1.2)]])
    + `<path fill="none" stroke="#f4f7ff" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round" d="M${n(l - 1)} ${n(y(h - 1))}L${first.map(n)}L${n(r + 1)} ${n(y(h - 1))}"/>`
    + fenster('#e9dcc0', DUNKEL);
  return { bau, breite, höhe: h + giebel + dy + 5, licht: oval('url(#b-schein)', l + w * 0.5, unten + 0.4, w * 1.15, 6) + fenster('#fff1cd', '#ffc65a') + oval('url(#b-schein)', m, y(3.6), w * 0.62, 6, 'opacity=".5"') };
}
const alsTeil = (h: Haus, breit: Teil['breit'], schmal: Teil['schmal']): Teil => ({ bild: h.bau, licht: h.licht, art: 'haus', maß: [h.breite, h.höhe], breit, schmal });
const alsTanne = (w: number, h: number, stufen: number, breit: Teil['breit'], schmal: Teil['schmal']): Teil => ({ bild: tanne(w, h, stufen), art: 'wackelt', maß: [w + 2, h + 1], breit, schmal });

function kirche(): Teil {
  const schiff = haus(13, 11, 8, 17, '#cfc4ae', '#8f8a86'), turm = -15, fenster = (glas: string): string => f(glas, 'M-12.600-17v-4a1.500 1.500 0 0 1 3 0v4zM-6.200-17.500v-4a1.200 1.200 0 0 1 2.400-.4v4z');
  return {
    bild: `<g transform="translate(5)">${schiff.bau}</g>` + f('#ddd3bd', `M${turm} -1V-31h8V-1z`) + f('#9c958c', 'M-7-1V-31l5-2V-3z') + `<path fill="none" stroke="#f4f7ff" stroke-width="1.200" d="M-15.500-13h8.700l5-2"/>`
      + f('#2b5a4c', 'M-16-31L-9.500-50L-7-31z') + f('#1d4338', 'M-7-31L-9.500-50L-1-33.400z') + f('#f4f7ff', 'M-16-31q2-4 3.400-7q2.600 2.500 5.600 7z') + f('#b9c7e4', 'M-7-31q.6-3 0-5.500l6 3.100z') + oval('url(#b-gold)', -9.5, -50.5, 0.9)
      + oval('#f3ead2', -11, -26, 2.7) + `<path stroke="${KONTUR}" stroke-width=".5" stroke-linecap="round" d="M-11-26v-1.900M-11-26l1.300.8"/>` + fenster(DUNKEL) + f('#4b2a20', 'M-12.900-1v-4a1.900 1.900 0 0 1 3.800 0v4z'),
    licht: `<g transform="translate(5)">${schiff.licht}</g>` + oval('url(#b-schein)', -11, -1, 10, 3.6) + fenster('#ffc65a') + oval('#ffe9a8', -11, -26, 2.7, 2.7, 'opacity=".55"'),
    art: 'haus', maß: [38, 53], breit: [82, 61], schmal: [38, 66],
  };
}
function baum(): Teil {
  const kugeln = [[-8, -8.5], [-2, -7], [5, -8], [9, -10], [-6, -17], [0, -16], [6, -18], [-3.500, -26], [3.500, -26.500], [0, -33]] as const;
  return {
    bild: tanne(27, 41, 4, 9) + kugeln.map(([x, y], i) => oval(['#c23b33', '#e0a83a', '#3f6fb5'][i % 3]!, x, y + 1.6, 1) + oval('#ffffff99', x - 0.3, y + 1.2, 0.25)).join(''),
    licht: oval('url(#b-schein)', 0, -2, 19, 5) + oval('url(#b-schein)', 0, -18, 15, 21, 'opacity=".22"') + kugeln.map(([x, y], i) => oval('url(#b-schein)', -x * 0.92, y, 2.7) + oval('#fff6cf', -x * 0.92, y, 0.62) + (i % 2 ? oval('#fff6cf', x * 0.6 + 1, y - 2.5, 0.5) : '')).join(''),
    art: 'wackelt', maß: [30, 43], breit: [107, 81], schmal: [61, 90],
  };
}

const berg = (w: number, h: number, s: number): string => oval('#1b254540', 0, -1, w * 0.48, 2.6) + f('url(#b-berg)', `M${-w * 0.48} -1Q${-w * 0.3} ${-h * 0.42} ${-w * 0.2} ${-h * 0.62}Q${-w * 0.1 * s} ${-h} 0 ${-h}Q${w * 0.1} ${-h * 0.92} ${w * 0.17} ${-h * 0.6}Q${w * 0.27} ${-h * 0.5} ${w * 0.48} -1Q0 2 ${-w * 0.48} -1z`)
  + f('url(#b-berg2)', `M0 ${-h}Q${w * 0.1} ${-h * 0.92} ${w * 0.17} ${-h * 0.6}Q${w * 0.27} ${-h * 0.5} ${w * 0.48} -1Q${w * 0.2} .6 ${w * 0.06} 0Q${w * 0.13} ${-h * 0.3} ${w * 0.03} ${-h * 0.48}Q${w * 0.07} ${-h * 0.7} 0 ${-h}z`, 'opacity=".75"');

/** Ein Viertel des Schienenovals: Bettung, Schwellen, zwei Schienen */
function gleis(sx: 1 | -1, sy: 1 | -1): string {
  const bogen = (r: number): string => `<path fill="none" d="M${sx * (74 + r)} 0A${74 + r} ${25 + r} 0 0 ${sx * sy > 0 ? 1 : 0} 0 ${sy * (25 + r)}"`;
  return `${bogen(0)} stroke="#6f7fa8" stroke-width="5.200" opacity=".5"/>${bogen(0)} stroke="#6b4a30" stroke-width="4.400" stroke-dasharray="1.300 1.700"/>${[-1.1, 1.1].map((r) => `${bogen(r)} stroke="#39415a" stroke-width=".9"/>${bogen(r - 0.15)} stroke="#d9dfec" stroke-width=".35"/>`).join('')}`;
}
export const GLEISE = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([sx, sy]) => ({ sx, sy, bild: `<svg viewBox="${sx < 0 ? -78 : 0} ${sy < 0 ? -29 : 0} 78 29" preserveAspectRatio="none">${gleis(sx, sy)}</svg>` }));

/** Schneedecke aus Watte. Der Rand ist dick und wirft Falten auf den Tisch. */
const WATTE = 'M4 38C1 20 24 14 40 11C58 3 84 7 101 3C122 0 142 8 158 9C176 12 199 22 196 38C199 54 176 63 160 66C140 74 118 70 101 74C80 77 58 70 40 68C22 64 2 54 4 38z';
export const DECKE = `<svg viewBox="0 0 200 80" preserveAspectRatio="none"><path fill="#1a0f0a" opacity=".45" transform="translate(0 4.500)" d="${WATTE}"/><path fill="#7f92bd" transform="translate(0 2.200)" d="${WATTE}"/><path fill="url(#b-watte)" d="${WATTE}"/><path fill="none" stroke="#fff" stroke-width=".7" opacity=".6" d="M12 40C10 26 28 18 44 15C60 8 84 11 101 7M170 20C184 25 190 32 188 40"/></svg>`;

/** In dieser Reihenfolge kommt alles aus dem Karton. Die Lichter folgen danach in derselben Reihenfolge. */
export const TEILE: readonly Teil[] = [
  { ...alsTanne(15, 24, 4, [29, 56], [9, 62]), schritt: 'Tannen und Häuser aufstellen. In einem wohnt schon jemand.' },
  alsTeil(haus(11, 8.5, 8, 11, '#a93f31', '#7c2c28'), [62, 76], [31, 84]),
  { bild: berg(62, 35, 1), art: 'wackelt', maß: [62, 37], breit: [49, 42], schmal: [28, 49] },
  { ...alsTanne(12, 19, 3, [40, 62], [19, 63]), kopfüber: true, schritt: 'Tanne umdrehen. Die Spitze gehört nach oben.' },
  kirche(),
  alsTeil(haus(12, 13, 8.5, 9, '#e2b14e', '#ab7a34', true), [132, 66], [88, 73]),
  { bild: oval('#7ea3cf', 0, -2.6, 9, 2.8) + oval('#bcd8ef', -0.6, -2.9, 7.6, 2) + f('#ffcf3f', 'M-5.600-6.600q2 1.600 4.200.3c-.9-1-1.300-2-1.200-3.200a3.400 3.400 0 1 1 6.200 1.500c1.300 1 1.900 2.300 1.500 3.700c-.6 2-2.700 2.600-5.300 2.500c-3-.1-5-1.500-5.400-4.800z') + f('#e9a92b', 'M-1.500-4.600q2.400 1.800 4.600-.9q.4 2.300-1.700 2.700t-2.900-1.800z') + f('#ee6b2f', 'M3.700-10.200q2.600-.2 3.200.8q-1.200 1.100-3.300.8z') + oval(KONTUR, 2, -10.4, 0.55) + oval('#fff', 2.2, -10.6, 0.18), art: 'hüpft', maß: [19, 14], breit: [86, 86], schmal: [43, 103], schritt: 'Die Ente gehört nicht dazu. Sie bleibt trotzdem.' },
  alsTanne(14, 23, 4, [171, 56], [110, 66]),
  alsTeil(haus(11, 9, 7.5, 12, '#5d7f8f', '#41596a'), [149, 80], [98, 88]),
  { bild: schatten(6) + oval('#e9eefb', 0, -4.6, 5, 4.7) + oval('#b7c5e4', 1.6, -3.2, 2.900, 2.600, 'opacity=".6"') + oval('#f4f7ff', 0, -10, 3.7, 3.4) + oval(KONTUR, 0.3, -9.2, 0.42) + oval(KONTUR, 0.3, -5.6, 0.45) + `<path stroke="#6b4a30" stroke-width=".6" stroke-linecap="round" d="M-3.200-10.500l-4.500-2.700M-6.400-12.600l-.4-1.600M3.300-10.400l4.200-2"/>`, art: 'hüpft', maß: [17, 16], breit: [122, 87], schmal: [80, 100], schritt: 'Schneemann zusammensetzen. Der Kopf kommt gleich nach.' },
  { bild: `${oval('#f8faff', 0, -14.8, 2.9)}${f('#c23b33', 'M-3-13.300q3 1.700 6 0l.2 1.300q-1.200.7-2.200.8l.9 3l-1.700.3l-.8-3.100q-1.500 0-2.600-.6z')}${oval(KONTUR, -0.7, -15.4, 0.4)}${oval(KONTUR, 1.5, -15.4, 0.4)}${f('#ee7b2f', 'M.4-14.900l3.600.7l-3.600.5z')}${f('#262f4d', 'M-3-17.200h6.200l-.1-.9h-1.300v-3.300h-3.500v3.300h-1.300z')}${f('#c23b33', 'M-1.700-18.800h3.500v.9h-3.500z')}`, art: 'kopf', maß: [10, 23], breit: [122, 88], schmal: [80, 101] },
  { ...baum(), schritt: 'Baum aufstellen. Der Stern fehlt. Maus?' },
  { bild: berg(46, 25, 0.4), art: 'wackelt', maß: [46, 27], breit: [150, 43], schmal: [96, 50] },
  alsTeil(haus(10, 8, 7, 9, '#c8705a', '#924a42', true), [42, 73], [15, 77]),
  alsTanne(12, 19, 3, [182, 66], [115, 79]),
  alsTanne(11, 17, 3, [115, 59], [66, 62]),
  alsTanne(17, 27, 4, [166, 100], [88, 121]),
];

/* ---------------------------------------------------------------- Zug, Karton, Becher, Maus */
const räder = (...x: number[]): string => x.map((q) => oval('#20273c', q, -1.6, 1.6) + oval('#9aa6bf', q, -1.6, 0.6)).join('');
const kupplung = f('#20273c', 'M-7.500-2.600h2v.9h-2z');
export const WAGEN: readonly string[] = [
  svg(17, 14, räder(-3.8, 0, 3.8) + f('#a5302b', 'M-6-3v-7.500h5v3.500h6.500a2 2 0 0 1 2 2V-3z') + f('#7c211d', 'M-6-4.300H7.500V-3H-6z') + f('#262f4d', 'M-6.800-11.500h6.600v1.300h-6.600zM3-10.500h2.400l-.4 3.500H3.400z') + f('#f4f7ff', 'M-6.800-11.500q3.200-1.700 6.600 0z') + f('#ffca62', 'M-5-9.500h2.800v2.700H-5z') + oval('url(#b-gold)', 7.3, -5, 0.9) + f('#39415a', 'M7-3l1.500 2.200H6z')),
  svg(17, 14, kupplung + räder(-4, 4) + f('#2c6049', 'M-6-3v-3.500H6V-3z') + f('#8b5a34', 'M-5.400-6.500q.5-2 2-2h7q1.500 0 1.900 2z') + oval('#c89058', -3.4, -7.3, 0.9) + oval('#c89058', -0.6, -7.3, 0.9) + oval('#c89058', 2.2, -7.3, 0.9) + f('#f4f7ff', 'M-4.500-8.300q4-1.700 8.600 0z')),
  svg(17, 14, kupplung + räder(-4, 4) + f('#24487f', 'M-6.500-3v-6.500h13V-3z') + f('#f4f7ff', 'M-7.200-9.500q7-2.600 14.400 0z') + f('#ffca62', 'M-5-8.300h2.600V-5.600H-5zM-1.300-8.300h2.600V-5.600h-2.600zM2.400-8.300H5V-5.600H2.400z') + f('#e0a83a', 'M-6.500-4.400h13v.6h-13z')),
  svg(17, 14, kupplung + räder(-4, 4) + f('#a5302b', 'M-6-3l-.6-3H6.600L6-3z') + f('#3f6fb5', 'M-4.800-6v-4h4.300v4z') + f('#f3ead2', 'M-3-10h.8v4H-3zM-4.800-8.400h4.300v.8h-4.300z') + f('#e0a83a', 'M.6-6v-5.200h4.200V-6z') + f('#c23b33', 'M2.300-11.200h.8V-6h-.8z') + `<path fill="none" stroke="#c23b33" stroke-width=".7" d="M2.700-11.200q-2.500-2.300-2.100-.6zq2.500-2.300 2.100-.6z"/>`),
];
export const KARTON = {
  hinten: svg(38, 34, oval('#0f0805', 1, -1.6, 19, 2.6, 'opacity=".5"') + f('#6d4c29', 'M-15-19L-11-25H17L14-19z') + f('#7d5830', 'M-15-19h29v9h-29z') + f('#b98f57', 'M-11-25L-8-33L18-32L17-25z') + f('#a87e48', 'M17-25l3 6l-4 3l-2-3z')),
  vorn: svg(38, 34, f('url(#b-pappe)', 'M-15-19H14V-1H-15z') + f('#d2aa70', 'M-15-19l-3.500 5.500L-15.600-12zM-15-19H14l-2 4.800q-12 1.600-25-.2z') + f('#e4c795', 'M-2.400-14h4V-1h-4z', 'opacity=".55"') + `<path fill="none" stroke="#5c3a1c" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round" d="M-11.500-9.500v5.500m-1.700-1.600l1.700 1.800l1.700-1.800M-7-9.500v5.500m-1.700-1.600L-7-3.800l1.700-1.800M-13.200-2.600h8"/>` + oval('#c23b33', 8, -7, 3.2) + f('#f3ead2', 'M8-9.500l.8 1.600l1.700.2l-1.300 1.200l.4 1.700L8-5.600l-1.600.8l.4-1.700l-1.300-1.200l1.700-.2z')),
};
export const BECHER = svg(26, 22, oval('#0f0805', 1, -1.6, 12, 2.4, 'opacity=".5"') + `<path fill="none" stroke="#dfe5ee" stroke-width="2.200" d="M8-15q6.500-1 5.500 4t-6.300 4.500"/>` + f('#eef2f6', 'M-9.500-18Q-9.500-3-7-2Q0 .5 7-2Q9.500-3 9.500-18z') + f('#b9c4d6', 'M4-17Q4.500-4 2.500-.9Q5-1.200 7-2Q9.500-3 9.500-18z') + oval('#24487f', 0, -18, 9.7, 2.8) + oval('#eef2f6', 0, -17.9, 8.9, 2.3) + oval('#5a3320', 0, -17.5, 8.4, 1.8) + f('#f7efe2', 'M-4-18.600l3-.8l1.600 1.200l-3 .9zM1.500-17.800l2.600-.9l1.800 1l-2.500 1z') + f('#c23b33', 'M-2.500-6.500C-6-9-5-12-2.500-10.500C0-12 1-9-2.500-6.500z'));

/** Die Kantenmaus aus der Welt, unterwegs nach rechts. Der Stern auf ihrem Kopf gehört auf den Baum. */
const STERN = 'M0-6.400L1.800-2.100L6.300-1.800L2.900 1.200L4 5.700L0 3.300L-4 5.700L-2.900 1.200L-6.300-1.800L-1.800-2.100z';
export const MAUS = svg(26, 26, `<path fill="none" stroke="#dca79a" stroke-width="1" stroke-linecap="round" d="M-6-2.400q-4 .6-4.600-2t-1.900-1.600"/>` + oval('#1b254566', 0, -0.6, 7.500, 1) + oval('#dca79a', -3, -0.9, 1.9, 0.9) + oval('#dca79a', 3.8, -0.9, 1.9, 0.9)
  + f('#a18a74', 'M-7.300-3.800C-7.300-8.500-3-10.500.5-10.300C4-10 5.600-6.500 5.400-3.800C5.200-1-7-.6-7.300-3.800z') + oval('#d9c8b0', 1.2, -3.500, 3.2, 2.300)
  + oval('#8d7660', 0.4, -13.8, 3) + oval('#c48f84', 0.4, -13.6, 2) + f('#a98f78', 'M-1.300-9C-1.500-13 2-14.200 5-13.200C7.600-12.300 9.300-9.900 10.400-8.500C10.600-7.700 9.800-7.200 9-7C6-6-1-5.600-1.300-9z') + oval('#a18a74', 5.6, -14.2, 3) + oval('#dca79a', 5.8, -14, 2.1)
  + oval('#e6d8c4', 7.2, -8.3, 2.200, 1.3) + oval('#e58d86', 10.300, -8.6, 0.8, 0.7) + oval('#171310', 5.9, -10.200, 0.95, 1.1) + oval('#fff', 6.2, -10.6, 0.34) + oval('#171310', 2.7, -10, 0.85, 1) + oval('#fff', 3, -10.4, 0.3) + oval('#e58d8666', 3.900, -8, 1.1, 0.6)
  + `<path stroke="#f3ead2" stroke-width=".25" d="M8.500-7.900l4 .8M8.500-8.300l4.200-.4"/>` + `<g transform="translate(2.600 -18.800) rotate(-8) scale(.82)">${f('url(#b-gold)', STERN, 'stroke="#c9862a" stroke-width=".6" stroke-linejoin="round"')}${f('#ffffff88', 'M0-6.400L-1.800-2.100L-6.300-1.800L0 0z')}</g>`);
/** Sein Licht, sobald er oben ist: hinter der Maus und auf dem Stern */
export const GLANZ = [svg(26, 26, '<circle cx="2.600" cy="-18.800" r="17" fill="url(#b-schein)"/>'), svg(26, 26, f('#fffbe0', STERN, 'transform="translate(2.600 -18.800) rotate(-8) scale(.88)"'))] as const;
