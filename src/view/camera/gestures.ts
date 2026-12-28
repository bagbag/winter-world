import { clamp } from '../../core/math.ts';
import type { CameraRig, Fleck } from './rig.ts';

type Finger = { x: number; y: number; bx: number; by: number; turn: boolean; moved: boolean; slack: number; um?: Fleck | null };
type Trail = { x: number; y: number; t: number };
type Drive = 'x' | 'y' | 'yaw' | 'pitch' | 'zoom';

/** So weit darf ein Tipp verrutschen, in Bildpunkten. Kleine Finger wackeln und bleiben lange liegen, deshalb zählt die Dauer nicht. */
const WACKELT = { maus: 6, finger: 18 };
/** Ab hier zählt ein Zweifingerzug als Spreizen, Drehen oder Kippen */
const PINCH = 10, TWIST = 0.13, TILT = 14;
/** Nur so viel des Zugs bestimmt den Schwung */
const TRAIL = 80;

/** Tasten nach ihrer Beschriftung; auf jeder Tastaturbelegung liegt „+“ damit dort, wo es steht. */
const KEYS: Record<string, readonly [Drive, number]> = {
  arrowright: ['x', 1], arrowleft: ['x', -1], arrowdown: ['y', 1], arrowup: ['y', -1],
  d: ['x', 1], a: ['x', -1], s: ['y', 1], w: ['y', -1],
  q: ['yaw', 1], e: ['yaw', -1], pageup: ['pitch', 1], pagedown: ['pitch', -1],
  '+': ['zoom', -1], '-': ['zoom', 1], '_': ['zoom', 1],
};
/** Bewegung zu einer Taste. „=“ gilt nur dort als Plus, wo beides auf derselben Taste liegt; auf deutschen Tastaturen ist es Umschalt+0. */
export function driveOf(e: { key: string; code: string; shiftKey: boolean }): readonly [Drive, number] | null {
  if (e.key === '=') return e.code === 'Equal' && !e.shiftKey ? KEYS['+']! : null;
  return KEYS[e.key.toLowerCase()] ?? null;
}

/** Übersetzt Zeiger, Rad und Tasten für die Kamera. Rückgabe: Abmelden. */
export function listen(el: HTMLElement, rig: CameraRig, onTap: (x: number, y: number) => void): () => void {
  const off = new AbortController(), opt = { signal: off.signal };
  const fingers = new Map<number, Finger>(), keys = new Map<string, readonly [Drive, number]>();
  let trail: Trail[] = [], pair: { d: number; a: number; y: number; twist: number; mode: '' | 'griff' | 'kippen'; um: Fleck | null } | null = null;
  const local = (e: MouseEvent): [number, number] => {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const two = (): [Finger, Finger] => [...fingers.values()].slice(0, 2) as [Finger, Finger];
  const measure = () => {
    const [p, q] = two();
    return { d: Math.hypot(q.x - p.x, q.y - p.y), a: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  const cursor = () => (el.style.cursor = fingers.size ? 'grabbing' : 'grab');
  const regrip = () => {
    pair = null;
    trail = [];
    if (fingers.size === 2) {
      const m = measure();
      pair = { d: m.d, a: m.a, y: m.y, twist: 0, mode: '', um: null };
      for (const f of fingers.values()) f.moved = true;
    }
  };

  el.addEventListener('pointerdown', (e) => {
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Der Zeiger ist schon wieder weg; das Ende kommt trotzdem an.
    }
    const [x, y] = local(e);
    fingers.set(e.pointerId, { x, y, bx: x, by: y, turn: e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey, moved: false, slack: e.pointerType === 'mouse' ? WACKELT.maus : WACKELT.finger });
    rig.grab(true);
    regrip();
    cursor();
  }, opt);
  el.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const [x, y] = local(e), dx = x - f.x, dy = y - f.y;
    if (fingers.size === 1) {
      const begins = !f.moved;
      if (begins && Math.hypot(x - f.bx, y - f.by) < f.slack) return;
      f.moved = true;
      f.x = x;
      f.y = y;
      // Gezogen wird erst ab hier. Der Weg bis hierher würde die Anlage sonst mit einem Ruck versetzen.
      if (begins) {
        if (f.turn) f.um = rig.achse(x, y);
        return;
      }
      if (f.turn || rig.locked) rig.turn(-dx * 0.0055, dy * 0.0045, f.um);
      else {
        rig.pan(dx, dy);
        trail.push({ x, y, t: e.timeStamp });
        while (trail.length > 2 && e.timeStamp - trail[0]!.t > TRAIL) trail.shift();
      }
      return;
    }
    if (!pair) return;
    const was = measure();
    f.x = x;
    f.y = y;
    const m = measure(), twist = Math.atan2(Math.sin(m.a - was.a), Math.cos(m.a - was.a));
    pair.twist += twist;
    if (!pair.mode) {
      if (Math.abs(m.d - pair.d) > PINCH || Math.abs(pair.twist) > TWIST) {
        pair.mode = 'griff';
        pair.um = rig.achse(m.x, m.y);
      }
      else if (Math.abs(m.y - pair.y) > TILT) pair.mode = 'kippen';
      else return;
    }
    if (pair.mode === 'kippen') return rig.turn(0, (m.y - was.y) * 0.005);
    if (m.d > 12 && was.d > 12) rig.zoom(was.d / m.d, m.x, m.y);
    // Beim Spreizen zittert der Winkel; gedreht wird erst nach einem deutlichen Zug.
    if (Math.abs(pair.twist) > TWIST) rig.turn(twist, 0, pair.um);
    if (!rig.locked) rig.pan(m.x - was.x, m.y - was.y);
  }, opt);
  const end = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (!fingers.size) {
      rig.grab(false);
      const a = trail[0], b = trail.at(-1);
      if (e.type === 'pointerup') {
        // Gemeint ist die Stelle, auf die der Finger kam.
        if (!f.moved) onTap(f.bx, f.by);
        // Wer vor dem Loslassen anhält, will keinen Schwung.
        else if (a && b && b.t - a.t > 8 && e.timeStamp - b.t < 50) rig.fling(((b.x - a.x) / (b.t - a.t)) * 1000, ((b.y - a.y) / (b.t - a.t)) * 1000);
      }
    }
    regrip();
    cursor();
  };
  el.addEventListener('pointerup', end, opt);
  el.addEventListener('pointercancel', end, opt);
  el.addEventListener('lostpointercapture', end, opt);
  el.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    // Auf dem Trackpad kommt das Spreizen als Rad mit Strg an.
    rig.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * (e.ctrlKey ? 0.009 : 0.0022)), ...local(e));
  }, { passive: false, ...opt });

  const drive = () => {
    const d = rig.drive;
    d.x = d.y = d.yaw = d.pitch = d.zoom = 0;
    for (const [k, v] of keys.values()) d[k] = clamp(d[k] + v, -1, 1);
  };
  window.addEventListener('keydown', (e) => {
    // Tasten gehören der Kamera nur, solange kein Bedienelement den Fokus hat.
    if ((e.target !== document.body && e.target !== document.documentElement && e.target !== el) || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const to = driveOf(e);
    if (!to) return;
    e.preventDefault();
    if (!e.repeat) rig.onInput();
    // Gemerkt wird die Taste selbst: Beim Loslassen kann die Umschalttaste schon oben sein.
    keys.set(e.code, to);
    drive();
  }, opt);
  window.addEventListener('keyup', (e) => {
    if (keys.delete(e.code)) drive();
  }, opt);
  window.addEventListener('blur', () => {
    keys.clear();
    drive();
  }, opt);
  cursor();
  return () => {
    off.abort();
    keys.clear();
    drive();
    rig.grab(false);
  };
}
