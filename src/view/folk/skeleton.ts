/**
 * Gerippe aller Figuren: Gelenkwerte hinein, Knochenlagen heraus. Reine Rechnung ohne three, damit sie im Test läuft.
 * Maße in Figurengröße 1: Hüfte 0,42, Schulter 0,76, Kopfmitte 1,0. Blick nach +z, links ist +x.
 */
import { clamp, lerp, smooth } from '../../core/math.ts';

export const BONES = 27;
/** Zahlen je Figur in der Knochentextur: drei Zeilen einer 3x4-Lage je Knochen */
export const STRIDE = BONES * 12;

export const B = {
  hips: 0, chest: 1, head: 2, eyes: 3, browL: 4, browR: 5, mouth: 6, open: 7, armL: 8, foreL: 9, armR: 10, foreR: 11,
  thighL: 12, shinL: 13, footL: 14, thighR: 15, shinR: 16, footR: 17, skirt: 18, tip: 19, scarf: 20,
  /** Überwurf: Mitte, links, rechts, je vorn und hinten. Er folgt Leib und Armen, hängt aber, wie Stoff hängt. */
  drapeF: 21, drapeFL: 22, drapeFR: 23, drapeB: 24, drapeBL: 25, drapeBR: 26,
} as const;

/** Gelenkwerte. Hände gelten im Rahmen der Brust, Füße (Sohle unter dem Knöchel) im Rahmen der ganzen Figur. */
export const J = {
  lift: 0, hipX: 1, hipZ: 2, lean: 3, hipYaw: 4, hipRoll: 5, bend: 6, twist: 7, chestRoll: 8, nod: 9, turn: 10, tilt: 11,
  handLX: 12, handLY: 13, handLZ: 14, handRX: 15, handRY: 16, handRZ: 17, elbowL: 18, elbowR: 19,
  footLX: 20, footLY: 21, footLZ: 22, pitchL: 23, footRX: 24, footRY: 25, footRZ: 26, pitchR: 27, toes: 28,
  eyes: 29, brow: 30, frown: 31, smile: 32, open: 33, fall: 34, rise: 35, item: 36, swing: 37, sway: 38,
  /** 1: Er sitzt. Der Mantel liegt hinten auf dem Sitz und vorn auf den Schenkeln. */
  saum: 39,
  /** Rückt die ganze Figur nach vorn. */
  vor: 40,
} as const;
export const JOINTS = 41;
export type Joint = keyof typeof J;

export const REST = new Float32Array(JOINTS);
Object.entries({ handLX: 0.245, handLY: 0.415, handLZ: 0.03, handRX: -0.245, handRY: 0.415, handRZ: 0.03, footLX: 0.085, footRX: -0.085, eyes: 1, smile: 0.5, toes: 0.12 } satisfies Partial<Record<Joint, number>>).forEach(([k, v]) => (REST[J[k as Joint]] = v));

/** Körperbau, soweit er Gelenke verschiebt */
export type Build = { readonly girth: number; readonly head: number; /** So weit reicht der Mantel unter die Hüfte, und so weit steht er dort ab */ readonly saum: number; readonly weite: number };

export const NECK = 0.835, HIP = 0.42, WAIST = 0.52, SHOULDER = 0.75, SHOULDER_X = 0.175, LEG = 0.18, UPPER = 0.175, FORE = 0.19, ANKLE = 0.06;
/** Augen, Brauen und Mund in Ruhelage */
export const FACE = { eyeY: 1.0, browY: 1.052, browX: 0.066, mouthY: 0.928, mouthZ: 0.15 };

type M = Float64Array;
const m3 = (): M => new Float64Array(9), v3 = (): M => new Float64Array(3);
const Rh = m3(), Rc = m3(), Rk = m3(), L = m3(), T = m3(), R1 = m3(), R2 = m3(), Rf = m3();
const ph = v3(), pc = v3(), pk = v3(), s = v3(), h = v3(), e = v3(), pole = v3(), p = v3();

/** Drehung in der Reihenfolge Y, X, Z wie überall im Projekt */
export function turn(o: M, x: number, y: number, z: number): void {
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), f = Math.cos(z), g = Math.sin(z);
  o[0] = c * f + d * g * b; o[1] = f * d * b - c * g; o[2] = a * d;
  o[3] = a * g; o[4] = a * f; o[5] = -b;
  o[6] = c * g * b - d * f; o[7] = d * g + c * f * b; o[8] = a * c;
}
export function mul(o: M, a: M, b: M): void {
  for (let i = 0; i < 9; i += 3)
    for (let k = 0; k < 3; k++) o[i + k] = a[i]! * b[k]! + a[i + 1]! * b[k + 3]! + a[i + 2]! * b[k + 6]!;
}
export function move(o: M, r: M, x: number, y: number, z: number, at: M): void {
  const a = r[0]! * x + r[1]! * y + r[2]! * z + at[0]!, b = r[3]! * x + r[4]! * y + r[5]! * z + at[1]!, c = r[6]! * x + r[7]! * y + r[8]! * z + at[2]!;
  o[0] = a; o[1] = b; o[2] = c;
}
/** Schreibt eine Knochenlage: gebaut wurde um den Drehpunkt (x,y,z), jetzt liegt er bei `at`. */
export function put(out: Float32Array, i: number, r: M, at: M, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): void {
  for (let k = 0; k < 3; k++) {
    const a = r[k * 3]! * sx, b = r[k * 3 + 1]! * sy, c = r[k * 3 + 2]! * sz;
    out[i++] = a;
    out[i++] = b;
    out[i++] = c;
    out[i++] = at[k]! - a * x - b * y - c * z;
  }
}
/**
 * Zwei Knochen von `a` nach `b`, Knick Richtung `pole`. Reicht es nicht, dehnen sie sich bis `give`, danach rückt `b` heran.
 * Ruhelage: hängt nach −y. Liefert Drehungen und Knickpunkt, Rückgabe ist die Dehnung.
 */
export function limb(a: M, b: M, l1: number, l2: number, pole: M, give: number, r1: M, r2: M, mid: M): number {
  let x = b[0]! - a[0]!, y = b[1]! - a[1]!, z = b[2]! - a[2]!, d = Math.hypot(x, y, z) || 1e-6;
  x /= d; y /= d; z /= d;
  let k = 1;
  if (d > (l1 + l2) * 0.999) {
    k = Math.min(give, d / (l1 + l2));
    d = Math.min(d, (l1 + l2) * k * 0.9995);
    b[0] = a[0]! + x * d; b[1] = a[1]! + y * d; b[2] = a[2]! + z * d;
  } else if (d < Math.abs(l1 - l2) + 0.02) {
    d = Math.abs(l1 - l2) + 0.02;
    b[0] = a[0]! + x * d; b[1] = a[1]! + y * d; b[2] = a[2]! + z * d;
  }
  l1 *= k; l2 *= k;
  let q = pole[0]! * x + pole[1]! * y + pole[2]! * z;
  let u = pole[0]! - x * q, v = pole[1]! - y * q, w = pole[2]! - z * q;
  const n = Math.hypot(u, v, w) || 1e-6;
  u /= n; v /= n; w /= n;
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), t = Math.sqrt(Math.max(0, 1 - c * c));
  mid[0] = a[0]! + (x * c + u * t) * l1; mid[1] = a[1]! + (y * c + v * t) * l1; mid[2] = a[2]! + (z * c + w * t) * l1;
  bone(r1, a, mid, u, v, w);
  bone(r2, mid, b, u, v, w);
  return k;
}
/** −y zeigt von a nach b, +z möglichst zur Knickseite */
function bone(o: M, a: M, b: M, u: number, v: number, w: number): void {
  let x = a[0]! - b[0]!, y = a[1]! - b[1]!, z = a[2]! - b[2]!;
  const d = Math.hypot(x, y, z) || 1e-6;
  x /= d; y /= d; z /= d;
  const q = u * x + v * y + w * z;
  u -= q * x; v -= q * y; w -= q * z;
  const n = Math.hypot(u, v, w) || 1e-6;
  u /= n; v /= n; w /= n;
  o[0] = y * w - z * v; o[1] = x; o[2] = u;
  o[3] = z * u - x * w; o[4] = y; o[5] = v;
  o[6] = x * v - y * u; o[7] = z; o[8] = w;
}

/** Wo die Hände, Brust und Kopf gerade sind, im Rahmen der Figur. Daran hängen Handsachen. */
export type Grip = { l: Float32Array; r: Float32Array; chest: Float32Array; head: Float32Array; yaw: number };
export const newGrip = (): Grip => ({ l: new Float32Array(3), r: new Float32Array(3), chest: new Float32Array(12), head: new Float32Array(12), yaw: 0 });

/** Führt eine Hand genau an einen Ort im Rahmen der Figur. Erst aufrufen, wenn Hüfte und Brust stehen; `w` ist das Gewicht. Reicht der Arm nicht, zeigt er dorthin. */
export function führt(j: Float32Array, build: Build, right: boolean, x: number, y: number, z: number, w: number): void {
  const g = (k: number): number => j[k]!, a = right ? J.handRX : J.handLX, side = right ? -1 : 1;
  ph[0] = g(J.hipX); ph[1] = HIP + g(J.lift); ph[2] = g(J.hipZ);
  turn(Rh, g(J.lean), g(J.hipYaw), g(J.hipRoll));
  turn(L, g(J.bend), g(J.twist), g(J.chestRoll));
  mul(Rc, Rh, L);
  move(pc, Rh, 0, WAIST - HIP, 0, ph);
  const u = x - pc[0]!, v = y - pc[1]!, n = z - pc[2]!, r = (k: number): number => Rc[k]! * u + Rc[k + 3]! * v + Rc[k + 6]! * n;
  j[a] = lerp(g(a), r(0) - side * (build.girth - 1) * 0.12, w);
  j[a + 1] = lerp(g(a + 1), r(1) + WAIST, w);
  j[a + 2] = lerp(g(a + 2), r(2), w);
}

const knee = new Float64Array(4);

/** Gelenkwerte → Knochenlagen ab `at` in `out`. */
export function solve(j: Float32Array, build: Build, out: Float32Array, at: number, grip: Grip): void {
  const o = (b: number) => at + b * 12, g = (k: number): number => j[k]!;
  const fall = g(J.fall);
  ph[0] = g(J.hipX); ph[1] = HIP + g(J.lift); ph[2] = g(J.hipZ);
  turn(Rh, g(J.lean), g(J.hipYaw), g(J.hipRoll));
  put(out, o(B.hips), Rh, ph, 0, HIP, 0);
  turn(L, g(J.bend), g(J.twist), g(J.chestRoll));
  mul(Rc, Rh, L);
  move(pc, Rh, 0, WAIST - HIP, 0, ph);
  put(out, o(B.chest), Rc, pc, 0, WAIST, 0);
  turn(L, g(J.nod), g(J.turn), g(J.tilt));
  mul(Rk, Rc, L);
  move(pk, Rc, 0, NECK - WAIST, 0, pc);
  put(out, o(B.head), Rk, pk, 0, NECK, 0);

  // Gesicht: Der Kopf ist um den Hals vergrößert, die Drehpunkte rücken mit.
  const f = build.head, up = (y: number) => (y - NECK) * f;
  const part = (b: number, x: number, y: number, dy: number, rz: number, sy: number, sx = 1) => {
    move(p, Rk, x * f, up(y) + dy, 0, pk);
    if (rz) {
      turn(L, 0, 0, rz);
      mul(T, Rk, L);
    }
    put(out, o(b), rz ? T : Rk, p, x * f, NECK + up(y), 0, sx, sy, 1);
  };
  part(B.eyes, 0, FACE.eyeY, 0, 0, Math.max(0.09, g(J.eyes)));
  part(B.browL, FACE.browX, FACE.browY, g(J.brow), g(J.frown), 1);
  part(B.browR, -FACE.browX, FACE.browY, g(J.brow), -g(J.frown), 1);
  const smile = g(J.smile), open = g(J.open);
  // Ein betrübter Mund ist der umgedrehte; er kippt mit, damit er der Rundung nach unten folgt.
  if (smile < 0) {
    turn(L, 0.72, 0, 0);
    mul(R1, Rk, L);
    turn(L, 0, 0, Math.PI);
    mul(T, R1, L);
  } else T.set(Rk);
  move(p, Rk, 0, up(FACE.mouthY), FACE.mouthZ * f, pk);
  put(out, o(B.mouth), T, p, 0, NECK + up(FACE.mouthY), FACE.mouthZ * f, open > 0.12 ? 0.001 : 1, open > 0.12 ? 0.001 : Math.max(0.12, Math.abs(smile)), 1);
  part(B.open, 0, FACE.mouthY, 0, 0, open > 0.12 ? open : 0.001, open > 0.12 ? 0.75 + open * 0.25 : 0.001);
  turn(L, -0.5 * g(J.swing), 0, g(J.sway));
  mul(T, Rk, L);
  move(p, Rk, 0, 0.31 * f, -0.03 * f, pk);
  put(out, o(B.tip), T, p, 0, NECK + 0.31 * f, -0.03 * f);
  turn(L, -Math.max(-0.12, g(J.swing)), 0, g(J.sway) * 0.5);
  mul(T, Rc, L);
  move(p, Rc, 0.06, 0.8 - WAIST, 0.12, pc);
  put(out, o(B.scarf), T, p, 0.06, 0.8, 0.12);

  // Arme
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1, a = i ? J.handRX : J.handLX, sx = side * SHOULDER_X * (0.4 + 0.6 * build.girth);
    move(s, Rc, sx, SHOULDER - WAIST, 0, pc);
    move(h, Rc, g(a) + side * (build.girth - 1) * 0.12, g(a + 1) - WAIST, g(a + 2), pc);
    const out1 = g(i ? J.elbowR : J.elbowL);
    p[0] = p[1] = p[2] = 0;
    move(pole, Rc, side * (0.35 + out1), -0.35, -0.8 + out1 * 0.5, p);
    const k = limb(s, h, UPPER, FORE, pole, 1.06, R1, R2, e);
    // Knick nach hinten heißt: +z des Knochens zeigt nach vorn
    flip(R1);
    flip(R2);
    put(out, o(i ? B.armR : B.armL), R1, s, sx, SHOULDER, 0, 1, k, 1);
    put(out, o(i ? B.foreR : B.foreL), R2, e, sx, SHOULDER - UPPER, 0, 1, k, 1);
    drape(o(i ? B.drapeFR : B.drapeFL), out, sx, 1);
    drape(o(i ? B.drapeBR : B.drapeBL), out, sx, -1);
    (i ? grip.r : grip.l).set(h);
  }
  // Beim Bücken hängt der Überwurf vorn herab und legt sich hinten auf den Rücken, beim Zurücklehnen umgekehrt.
  const vor = Math.atan2(Rc[7]!, Rc[4]!);
  move(p, Rc, 0, 0.8 - WAIST, 0, pc);
  for (const [b, a] of [[B.drapeF, clamp(vor, -0.2, 1.1)], [B.drapeB, clamp(vor, -1.1, 0.2)]] as const) {
    turn(L, -a, 0, 0);
    mul(T, Rc, L);
    put(out, o(b), T, p, 0, 0.8, 0);
  }
  // Beine
  let mean = 0;
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1, a = i ? J.footRX : J.footLX, pitch = g(a + 3), yaw = side * g(J.toes);
    move(s, Rh, side * 0.075, 0, 0, ph);
    turn(Rf, pitch, yaw, 0);
    // Rollt über den Ballen oder steht auf der Ferse; der Berührpunkt bleibt liegen.
    const pz = pitch > 0 ? 0.085 : -0.045, c = Math.cos(yaw), d = Math.sin(yaw);
    p[0] = g(a) + d * pz; p[1] = g(a + 1); p[2] = g(a + 2) + c * pz;
    move(h, Rf, 0, ANKLE, -pz, p);
    pole[0] = side * (0.12 + g(J.toes)); pole[1] = 0.1; pole[2] = 1;
    const k = limb(s, h, LEG, LEG, pole, 1.14, R1, R2, e);
    put(out, o(i ? B.thighR : B.thighL), R1, s, side * 0.075, HIP, 0, 1, k, 1);
    put(out, o(i ? B.shinR : B.shinL), R2, e, side * 0.075, HIP - LEG, 0, 1, k, 1);
    put(out, o(i ? B.footR : B.footL), Rf, h, side * 0.075, ANKLE, 0);
    const ang = Math.atan2(e[2]! - s[2]!, s[1]! - e[1]!);
    mean += ang / 2;
    knee[i * 2] = s[1]! - e[1]!;
    knee[i * 2 + 1] = e[2]! - s[2]!;
  }
  // Der Saum hängt beim Gehen fast ruhig, liegt im Sitzen auf und wird nur so weit, wie das vordere Knie es verlangt.
  const slope = mean < 0.35 ? mean * 0.2 : 0.07 + (Math.min(1.45, mean) - 0.35) * 1.12, cs = Math.cos(slope), sn = Math.sin(slope);
  // Wer sich tief bückt, dem steht der Saum hinten hoch.
  turn(L, Math.max(0, g(J.lean) - 0.6) * 1.25 - slope, 0, 0);
  move(p, Rh, 0, 0, 0, ph);
  T.set(L);
  // Je höher das Knie und je schmaler die Figur, desto enger ist dort der Mantel. Es sitzt außen, also wird er auch breiter. Im Sitzen liegt er auf und braucht beides nicht.
  let reach = 0, need = 0;
  for (const i of [0, 2]) {
    const out = Math.abs(knee[i + 1]! * cs - knee[i]! * sn) + 0.08, down = knee[i]! * cs + knee[i + 1]! * sn;
    reach = Math.max(reach, out);
    need = Math.max(need, out / (lerp(0.095, 0.148, clamp(down / 0.2)) * Math.min(1, build.girth)));
  }
  const free = 1 - smooth(0.6, 0.95, mean), wide = Math.max(1, lerp(Math.min(1.5, reach / 0.165), Math.min(2.1, need), free));
  const x2 = Math.max(1 + Math.min(0.5, (wide - 1) * 0.6) * free, (Math.abs(g(J.footLX) - g(J.footRX)) / 2 + 0.02) / 0.17);
  turn(Rf, 0, g(J.hipYaw) * 0.5, g(J.hipRoll) * 0.5);
  const sitzt = g(J.saum);
  for (let k = 0; k < 9; k += 3) { T[k] = T[k]! * Math.min(1.5, x2); T[k + 2] = T[k + 2]! * wide; }
  if (sitzt) {
    // Langer Stoff legt sich in Falten, statt in den Sitz zu stechen: hinten bis auf die Fläche, vorn hinauf auf die Schenkel und mit ihnen zum Knie.
    const { saum, weite } = build;
    L.fill(0);
    L[0] = Math.min(1, 0.21 / weite); L[4] = Math.min(0.8, 0.045 / saum); L[5] = Math.min(0.3, 0.054 / (weite * 0.8)); L[7] = -Math.min(0.35, 0.08 / saum); L[8] = Math.min(0.9, 0.18 / weite);
    for (let k = 0; k < 9; k++) T[k] = lerp(T[k]!, L[k]!, sitzt);
  }
  mul(R1, Rf, T);
  put(out, o(B.skirt), R1, p, 0, HIP, 0);

  if (fall || g(J.rise) || g(J.vor)) tip(out, at, fall, g(J.rise), g(J.vor));
  grip.yaw = g(J.hipYaw) + g(J.twist);
  grip.chest.set(out.subarray(o(B.chest), o(B.chest) + 12));
  grip.head.set(out.subarray(o(B.head), o(B.head) + 12));
  if (fall || g(J.rise) || g(J.vor)) for (const q of [grip.l, grip.r]) {
    const c = Math.cos(fall), d = Math.sin(fall), y = q[1]!, z = q[2]!;
    q[1] = c * y - d * z + g(J.rise);
    q[2] = d * y + c * z + g(J.vor);
  }
}
/** Dreht den Stoff über der Schulter mit dem Arm, aber nicht um ihn herum. Der vordere (1) geht nur nach vorn mit, der hintere (-1) nur nach hinten, sonst zöge ein Arm ihn durch den Leib. */
function drape(at: number, out: Float32Array, x: number, front: 1 | -1): void {
  // Richtung des Oberarms im Rahmen der Brust
  for (let k = 0; k < 3; k++) p[k] = e[k]! - s[k]!;
  const along = (k: number): number => Rc[k]! * p[0]! + Rc[k + 3]! * p[1]! + Rc[k + 6]! * p[2]!, n = Math.hypot(p[0]!, p[1]!, p[2]!) || 1e-6;
  let u = along(0) / n, v = along(1) / n, z = front * Math.max(-0.05, (front * along(2)) / n);
  // Wer sich tief bückt, dem hängt er links und rechts herab, statt den Armen zu folgen.
  const k = smooth(0.7, 1.3, Math.atan2(Rc[7]!, Rc[4]!));
  u = lerp(u, front > 0 ? -Rc[3]! : 0, k); v = lerp(v, front > 0 ? -Rc[4]! : -0.8, k); z = lerp(z, front > 0 ? -Rc[5]! : 0.6, k);
  // Kürzeste Drehung von „hinab“ dorthin. Höher als gut waagerecht rutscht der Stoff am Arm hinunter.
  const side = Math.hypot(u, z) || 1e-6, a = Math.min(1.7, Math.atan2(side, -v)), c = Math.cos(a), d = Math.sin(a), q = 1 - c, kx = -z / side, kz = u / side;
  L[0] = c + kx * kx * q; L[1] = -kz * d; L[2] = kx * kz * q;
  L[3] = kz * d; L[4] = c; L[5] = -kx * d;
  L[6] = kx * kz * q; L[7] = kx * d; L[8] = c + kz * kz * q;
  mul(T, Rc, L);
  put(out, at, T, s, x, SHOULDER, 0);
}
/** Ganze Figur um die Füße kippen (Sturz) heben (Hüpfer) oder vorrücken (Sitz) */
function tip(out: Float32Array, at: number, a: number, rise: number, vor: number): void {
  const c = Math.cos(a), d = Math.sin(a);
  for (let i = at; i < at + STRIDE; i += 12)
    for (let k = 0; k < 4; k++) {
      const y = out[i + 4 + k]!, z = out[i + 8 + k]!;
      out[i + 4 + k] = c * y - d * z + (k === 3 ? rise : 0);
      out[i + 8 + k] = d * y + c * z + (k === 3 ? vor : 0);
    }
}
function flip(r: M): void {
  for (const i of [0, 2, 3, 5, 6, 8]) r[i] = -r[i]!;
}
