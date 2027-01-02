/**
 * Raumlicht: ein Verfahren für alle Innenräume.
 *
 * Ein Areal nennt Raumkasten und Lichtquellen (`Site.interior`) und wickelt seine Zeichner ein. Den Rest macht diese Datei:
 * Jede Fläche rechnet im Shader mit den wenigen Quellen ihres Raums. Dazu kommt ein grobes 3D-Feld, das für die nächsten
 * Räume nach und nach aus den Bauteilen entsteht. Es sagt, wo es eng ist und welche Quelle man von dort sieht; daher
 * die dunklen Ecken, Bankunterseiten und Schlagschatten, ohne echte Lichter und ohne Schattendurchgang.
 *
 * Ein Bauteil trägt seinen Raum dort, wo sonst das Stromviertel steht (`Part.q` ab `CODE`). Es bleibt damit im Netz seiner Kachel.
 */
import * as THREE from 'three';
import type { InteriorPlan, LightPlan } from '../regions/contract.ts';
import type { World } from '../sim/world.ts';
import type { Part } from './geo.ts';
import { vorab, Zeilen } from './hochladen.ts';

/** Kleinste Raumnummer in `Part.q`. Gepackt ist das ein Int8, bis 127 bleiben 96 Räume. */
const CODE = 32, ROOMS = 128 - CODE;
const LIGHTS = 20, HEAD = 5, COLS = HEAD + LIGHTS * 3;
/** Zellen je Raum und Räume, die zugleich ein Feld haben */
const NX = 64, NY = 32, NZ = 64, CELLS = NX * NY * NZ, SLOTS = 6;
/** Bis zu dieser Entfernung lohnt ein Feld. */
const REACH = 95;

const table = new Float32Array(COLS * ROOMS * 4), field = new Uint8Array(CELLS * SLOTS * 4);
/** Dasselbe auf der Grafikkarte. Hinüber geht, was `Interiors.zeile` meldet. */
const tafel = new Zeilen('komma', COLS);
tafel.platz(table.length);
const fieldTex = new THREE.Data3DTexture(field, NX, NY, NZ * SLOTS);
fieldTex.format = THREE.RGBAFormat;
fieldTex.minFilter = fieldTex.magFilter = THREE.LinearFilter;
fieldTex.unpackAlignment = 1;
/** Grundriss des Tischs, ein Punkt je Einheit: Raumnummer oder 0. Figuren finden darüber den Raum, in dem sie gerade stehen. */
const MAP = 1024, map = new Uint8Array(MAP * MAP);
const mapTex = new THREE.DataTexture(map, MAP, MAP, THREE.RedFormat, THREE.UnsignedByteType);
fieldTex.needsUpdate = mapTex.needsUpdate = true;
vorab(fieldTex);
export const INTERIOR_U = { uRoomMap: { value: mapTex as THREE.Texture }, uRoom: { value: tafel.textur as THREE.Texture }, uField: { value: fieldTex as THREE.Texture },
  /** Der eine Raum, der fährt: x, z, sin, cos · halbe Breite, halbe Länge, Boden, Decke · Raumnummer oder 0 */
  uCoach: { value: new THREE.Vector4(0, 0, 0, 1) }, uCoachBox: { value: new THREE.Vector4() }, uCoachRoom: { value: 0 },
  /** Wie tief der fahrende Raum im Berg steckt, 0 bis 1 */
  uCoachDark: { value: 0 },
  /** Helligkeit seiner Lampen, 0 bis 1 */
  uCoachLamp: { value: 0 } };
/** Die Lampen der Stadtzüge hängen am Netz: Ist in einem Viertel Stromausfall, sind sie aus. Dann hilft die Laterne. */
export const coachPower = (w: World): number => Math.min(...w.power.level.slice(0, 6));
/** Liegt die Stelle im fahrenden Raum? Auch für Schnee und Rauch, die dort nichts verloren haben. */
export const COACH_GLSL = /* glsl */ `
uniform vec4 uCoach, uCoachBox; uniform float uCoachRoom, uCoachDark;
bool inCoach(vec2 p, float more){ p -= uCoach.xy; return uCoachRoom > 0.5 && abs(p.x*uCoach.w - p.y*uCoach.z) < uCoachBox.x + more && abs(p.x*uCoach.z + p.y*uCoach.w) < uCoachBox.y + more; }
`;

/**
 * Schleifen über die Lampen laufen bis zur festen Grenze und brechen ab. Steht sie erst im Bild fest, rechnet Metal den ganzen Shader langsamer, auch wo kein Raum ist.
 *
 * Zeile eines Raums: 0 Ursprung, Zahl der Lichter · 1 sin, cos, weiterer Raum folgt, Stärke des Felds · 2 kleinste Ecke, Abschnitt im Feld ·
 * 3 größte Ecke, Zellweite · 4 Streulicht, Lampen nach Uhr und Netz. Danach je Licht drei Werte:
 * Fenster: Mitte, halbe Höhe · Farbe, halbe Breite · Richtung, Fläche. Sonst: Mitte, Art · Farbe, Größe² · Helligkeit, Flackern, Takt, 0.
 */
export const INTERIOR_GLSL = /* glsl */ `${COACH_GLSL}
uniform highp sampler2D uRoom; uniform highp sampler3D uField; uniform sampler2D uRoomMap;
/** Raumnummer für Bewegliches, das selbst keine trägt */
float roomCode(vec2 p){ if (inCoach(p, 0.0)) return uCoachRoom; return floor(texelFetch(uRoomMap, ivec2(clamp(floor(p) + ${MAP / 2}.0, 0.0, ${MAP - 1}.0)), 0).r*255.0 + 0.5); }
vec4 roomAt(int r, int i){ return texelFetch(uRoom, ivec2(i, r), 0); }
/** Anteil Innenraum an dieser Stelle; außerhalb des Kastens 0, dort gilt das Licht der Straße */
float roomIn = 0.0, roomLamp = 0.0, roomBulb = 0.0; int roomRow = 0; vec3 roomP = vec3(0.0), roomEye = vec3(0.0), roomGleam = vec3(0.0);
void enterRoom(float code, vec3 wp, vec3 n){
  if (code < ${(CODE - 0.5).toFixed(1)}) return;
  int r = int(code - ${(CODE - 0.5).toFixed(1)}); float best = 1e9;
  for (int k=0;k<${ROOMS};k++) {
    vec4 a = roomAt(r,0), b = roomAt(r,1); mat3 m = mat3(b.y,0.0,b.x, 0.0,1.0,0.0, -b.x,0.0,b.y);
    vec3 p = m*(wp - a.xyz), t = p + m*n*0.1, o = max(max(roomAt(r,2).xyz-t, t-roomAt(r,3).xyz), vec3(0.0)); float d = dot(o,o);
    if (d < best) { best = d; roomRow = r; roomP = p; roomEye = m*(cameraPosition - a.xyz); }
    if (d <= 0.0 || b.z < 0.5) break;
    r++;
  }
  roomIn = 1.0 - smoothstep(0.04, 0.22, sqrt(best));
}
/**
 * Wie viel vom Raum der Nebel verschont: Im Zimmer steht keiner, wer drinnen ist oder dicht davor, sieht es klar. Von der Straße aus verschwindet
 * es am Tag wie das Haus darum, sonst schwebten helle Rechtecke im Weiß. Nachts scheinen die Lampen durch.
 */
float roomClear(){
  vec3 o = max(max(roomAt(roomRow,2).xyz-roomEye, roomEye-roomAt(roomRow,3).xyz), vec3(0.0));
  return 0.85*max(1.0 - smoothstep(2.0, 9.0, length(o)), smoothstep(0.5, 1.0, uNight));
}
/** Licht des Raums auf eine Fläche mit Weltnormale n. Setzt roomLamp (Helligkeit der nächsten Quelle), roomBulb (der nächsten Lampe am Netz) und roomGleam (Glanzlicht). */
vec3 roomLight(vec3 n, float gloss){
  vec4 a = roomAt(roomRow,0), b = roomAt(roomRow,1), lo = roomAt(roomRow,2), hi = roomAt(roomRow,3);
  n = mat3(b.y,0.0,b.x, 0.0,1.0,0.0, -b.x,0.0,b.y)*n;
  vec3 p = roomP, size = hi.xyz-lo.xyz, e = max(min(p-lo.xyz, hi.xyz-p), 0.0), v = normalize(roomEye-p);
  // Ohne Feld dunkeln wenigstens die Kanten des Kastens
  vec3 k = 1.0 - 0.45*exp(-e*2.4)*(1.0-abs(n)); float open = k.x*k.y*k.z; vec3 clear = vec3(1.0);
  if (b.w > 0.0) {
    vec3 q = clamp((p + n*hi.w*1.5 - lo.xyz)/size, 0.0, 1.0); q.z = (lo.w + clamp(q.z, ${(0.5 / NZ).toFixed(5)}, ${(1 - 0.5 / NZ).toFixed(5)}))/${SLOTS}.0;
    vec4 f = textureLod(uField, q, 0.0); open = mix(open, f.a, b.w); clear = mix(clear, f.rgb, b.w);
  }
  vec4 amb = roomAt(roomRow,4); vec3 sum = amb.rgb * (0.82 - 0.18*n.y) * open; float near = 1e9, nearBulb = 1e9; roomBulb = amb.w;
  for (int i=0;i<${LIGHTS};i++) {
    if (i >= int(a.w)) break;
    int c = ${HEAD}+i*3; vec4 l = roomAt(roomRow,c), col = roomAt(roomRow,c+1), x = roomAt(roomRow,c+2);
    if (x.w > 0.0) {
      vec3 s = abs(x.y) > 0.7 ? vec3(1.0,0.0,0.0) : vec3(x.z,0.0,-x.x), t = cross(x.xyz, s), r = p-l.xyz;
      vec3 d = l.xyz + s*clamp(dot(r,s),-col.w,col.w)*0.8 + t*clamp(dot(r,t),-l.w,l.w)*0.8 - p; float dd = dot(d,d); d /= sqrt(dd+1e-4);
      sum += col.rgb * clear.r * x.w * max(-dot(d,x.xyz),0.0) * max(dot(n,d)*0.85+0.15,0.0) / (3.1416*dd + x.w);
    } else {
      vec3 d = l.xyz-p; float dd = dot(d,d), w = 1.0 - x.y*(0.5+0.5*sin(uTime*(6.1+x.z)+x.z*9.0)*sin(uTime*2.7+x.z*5.0));
      if (dd < near) { near = dd; roomLamp = x.x*w; }
      if (l.w < 1.5 && dd < nearBulb) { nearBulb = dd; roomBulb = x.x; }
      d /= sqrt(dd+1e-4); vec3 f = col.rgb * w * (l.w < 1.5 ? clear.g : clear.b) / (dd + col.w);
      sum += f * max(dot(n,d)*0.82+0.18,0.0);
      roomGleam += f * gloss * pow(max(dot(n, normalize(d+v)),0.0), 34.0);
    }
  }
  return sum;
}
/**
 * Kristall im Raum: n Weltnormale der Oberfläche, m der einzelnen Bruchfläche. Der Glanz ist so eng, dass nur aufblitzt, wer eine Quelle
 * genau ins Auge spiegelt; through ist das Licht, das von hinten durchscheint. Eigene Schleife, damit andere Stoffe nichts zahlen.
 */
vec3 roomSpark(vec3 n, vec3 m, out vec3 through){
  vec4 a = roomAt(roomRow,0), b = roomAt(roomRow,1); mat3 r = mat3(b.y,0.0,b.x, 0.0,1.0,0.0, -b.x,0.0,b.y);
  vec3 v = normalize(roomEye-roomP), sum = vec3(0.0); n = r*n; m = r*m; through = vec3(0.0);
  for (int i=0;i<${LIGHTS};i++) {
    if (i >= int(a.w)) break;
    int c = ${HEAD}+i*3; vec4 l = roomAt(roomRow,c), col = roomAt(roomRow,c+1), x = roomAt(roomRow,c+2); if (x.w > 0.0) continue;
    vec3 d = l.xyz-roomP; float dd = dot(d,d); d /= sqrt(dd+1e-4); vec3 f = col.rgb/(dd + col.w);
    through += f*max(-dot(n,d),0.0);
    // Ein Blitz ist fast weiß und verliert über die Entfernung zur Lampe weniger als mattes Licht.
    sum += mix(col.rgb, vec3(dot(col.rgb, vec3(0.3333))), 0.5) / (1.0 + 0.15*dd) * exp(-1000.0*(1.0 - dot(m, normalize(d+v))));
  }
  return min(sum*18.0, vec3(5.0));
}
`;

type Source = { plan: LightPlan; kind: 0 | 1 | 2; color: THREE.Color; power: number };
type Room = {
  row: number; q: number; plan: InteriorPlan; sin: number; cos: number; at: THREE.Vector3; mid: THREE.Vector3;
  lights: Source[]; surface: number; albedo: THREE.Color; shade: THREE.Color | null; weight: number;
  /** Belegte Zellen; erst da, wenn das erste Bauteil eingetragen ist */
  solid: Uint8Array | null;
  /** Bauteile, die noch einzutragen sind */
  todo: Part[];
  stale: boolean; slot: number; ready: boolean; strength: number; dist: number;
};
/** Art im Shader, Farbe, Stärke, Größe der Quelle in Einheiten */
const DEFAULT = {
  fenster: [0, 0xffffff, 1, 0], lampe: [1, 0xffc98a, 1.1, 0.3], kerze: [2, 0xffa550, 0.42, 0.16], ofen: [2, 0xff8a3c, 0.9, 0.3],
} as const;
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));

/** Was die Fenster von draußen brauchen: Dunkelheit 0 … 1 und Farbe des Himmels, nachts fast schwarz */
export type Outside = { readonly night: number; readonly sky: THREE.Color };

export class Interiors {
  private rooms: Room[] = [];
  private moving: Room | null = null;
  private power: ((w: World) => number) | undefined;
  private war: World | null = null;
  private frame = 0;
  private slots: (Room | null)[] = Array.from({ length: SLOTS }, () => null);
  private job: { room: Room; run: Generator<void> } | null = null;

  /** Meldet zusammenhängende Räume an und liefert ihre Nummer für `Part.q`. Wo ein Teil gerade steht, entscheidet, welcher Raum es beleuchtet. */
  add(plans: readonly InteriorPlan[], quarter: number): number {
    const first = this.rooms.length;
    if (first + plans.length > ROOMS) throw new Error(`Mehr als ${ROOMS} Innenräume`);
    plans.forEach((plan, i) => {
      if (plan.lights.length > LIGHTS) throw new Error(`Höchstens ${LIGHTS} Lichtquellen je Raum: nahe beieinander stehende zusammenfassen`);
      const { box: b, at = [0, 0, 0], ry = 0 } = plan, sx = b.x1 - b.x0, sy = b.y1 - b.y0, sz = b.z1 - b.z0, sin = Math.sin(ry), cos = Math.cos(ry);
      if (!(sx > 0 && sy > 0 && sz > 0)) throw new Error('Raumkasten ohne Inhalt');
      const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, o = new THREE.Vector3(...at);
      const r: Room = {
        row: first + i, q: plan.q ?? quarter, plan, sin, cos, at: o, mid: new THREE.Vector3(o.x + cos * x + sin * z, o.y + (b.y0 + b.y1) / 2, o.z - sin * x + cos * z),
        lights: plan.lights.map((l) => ({ plan: l, kind: DEFAULT[l.kind][0], color: new THREE.Color(l.color ?? DEFAULT[l.kind][1]), power: l.power ?? DEFAULT[l.kind][2] })),
        surface: 2 * (sx * sy + sy * sz + sx * sz), albedo: new THREE.Color(0.4, 0.33, 0.26), shade: plan.shade === undefined ? null : new THREE.Color(plan.shade), weight: 0,
        solid: null, todo: [], stale: false, slot: -1, ready: false, strength: 0, dist: Infinity,
      };
      this.rooms.push(r);
      for (let u = 0, n = Math.ceil(sx) * 2; u <= n; u++) for (let v = 0, k = Math.ceil(sz) * 2; v <= k; v++) {
        const lx = b.x0 + (sx * u) / n, lz = b.z0 + (sz * v) / k, i = (Math.floor(o.z - sin * lx + cos * lz) + MAP / 2) * MAP + Math.floor(o.x + cos * lx + sin * lz) + MAP / 2;
        map[i] = CODE + first;
      }
      mapTex.needsUpdate = true;
      const put = (c: number, ...v: number[]) => table.set(v, (r.row * COLS + c) * 4);
      put(0, ...at, r.lights.length);
      put(1, sin, cos, i < plans.length - 1 ? 1 : 0, 0);
      put(2, b.x0, b.y0, b.z0, 0);
      put(3, b.x1, b.y1, b.z1, Math.cbrt((sx * sy * sz) / CELLS));
      r.lights.forEach(({ plan: l, kind }, k) => {
        const c = HEAD + k * 3;
        if (l.kind === 'fenster') {
          const [w, h] = l.size, a = l.ry ?? 0;
          put(c, ...l.at, h / 2);
          put(c + 1, 0, 0, 0, w / 2);
          put(c + 2, ...(l.above ? [0, -1, 0] : [Math.sin(a), 0, Math.cos(a)]), w * h);
        } else {
          put(c, ...l.at, kind);
          put(c + 1, 0, 0, 0, DEFAULT[l.kind][3]);
          put(c + 2, 0, kind === 2 ? 0.16 : 0, (k * 1.7) % 3, 0);
        }
      });
      this.zeile(r);
    });
    return CODE + first;
  }
  /** Dieser Raum fährt mit dem Wagen `frame`, solange man darin sitzt; null: keiner. Sein Kasten liegt mittig im Wagen. */
  carry(it: { readonly q: number; readonly frame: THREE.Matrix4; readonly dark: number; readonly power: ((w: World) => number) | undefined } | null): void {
    const { uCoach, uCoachBox, uCoachRoom, uCoachDark } = INTERIOR_U, r = it && this.rooms[it.q - CODE]!;
    // Wer aussteigt, gibt den Abschnitt des Felds wieder frei.
    if (this.moving && this.moving !== r) this.moving.mid.set(0, 1e6, 0);
    this.moving = r;
    this.power = it?.power;
    uCoachRoom.value = it?.q ?? 0;
    uCoachDark.value = it?.dark ?? 0;
    if (!it || !r) return;
    const e = it.frame.elements, ry = Math.atan2(e[8]!, e[10]!), sin = Math.sin(ry), cos = Math.cos(ry), { box: b } = r.plan;
    table.set([e[12]!, e[13]!, e[14]!], r.row * COLS * 4);
    table.set([sin, cos], (r.row * COLS + 1) * 4);
    this.zeile(r);
    r.mid.set(e[12]!, e[13]! + (b.y0 + b.y1) / 2, e[14]!);
    uCoach.value.set(e[12]!, e[14]!, sin, cos);
    uCoachBox.value.set(b.x1, b.z1, b.y0 + e[13]!, b.y1 + e[13]!);
  }
  /** Feststehende Bauteile dieser Räume. Nur sie werfen Schatten und bestimmen den Ton des Streulichts. */
  fill(parts: readonly Part[]): void {
    for (const p of parts) if (p.q >= CODE) for (let i = p.q - CODE; ; i++) {
      this.rooms[i]!.todo.push(p);
      if (!table[(i * COLS + 1) * 4 + 2]) break;
    }
  }

  /** Nach jedem Schreiben in die Zeile eines Raums rufen, sonst bleibt auf der Grafikkarte die alte stehen. */
  private zeile({ row }: Room): void {
    tafel.setze(row * COLS * 4, table, row * COLS * 4, COLS * 4);
  }
  lade(gl: THREE.WebGLRenderer): void {
    tafel.lade(gl);
  }
  /** Je Bild: Quellen nachführen und höchstens rund `ms` Millisekunden an den Feldern rechnen */
  update(w: World, dt: number, eye: { x: number; y: number; z: number }, out: Outside, ms = 1.2): void {
    if (!this.rooms.length) return;
    const neu = this.war !== w;
    this.war = w;
    this.frame++;
    for (const r of this.rooms) {
      r.dist = Math.hypot(eye.x - r.mid.x, eye.y - r.mid.y, eye.z - r.mid.z);
      // Von weitem sieht man nur ein helles Fenster. Reihum kommt je ein Viertel dran, am Stück, weil nur Streifen hinübergehen.
      const dran = neu || r.dist < REACH || Math.floor((r.row * 4) / this.rooms.length) === this.frame % 4, vorher = r.strength;
      if (dran) this.shine(r, w, out);
      r.strength = clamp(r.strength + (r.ready ? dt : -dt) / 0.8);
      table[(r.row * COLS + 1) * 4 + 3] = r.strength * r.strength * (3 - 2 * r.strength);
      if (dran || r.strength !== vorher) this.zeile(r);
    }
    const want = this.assign();
    // Wovon sich der Blick entfernt hat, das rechnet niemand mehr zu Ende. Kommt er zurück, beginnt es von vorn.
    if (this.job && !want.includes(this.job.room)) this.job = null;
    const end = performance.now() + ms;
    do {
      this.job ??= this.next(want);
      if (!this.job) break;
      if (this.job.run.next().done) this.job = null;
    } while (performance.now() < end);
  }
  private shine(r: Room, w: World, out: Outside): void {
    // Im Tunnel fällt nichts durchs Fenster, dafür brennen die Lampen.
    const mine = r === this.moving, grid = mine ? this.power?.(w) ?? 1 : w.power.level[r.q] ?? 1, amb = [0, 0, 0], dark = mine ? INTERIOR_U.uCoachDark.value : 0;
    if (mine) INTERIOR_U.uCoachLamp.value = Math.max(out.night, dark) * grid;
    r.lights.forEach(({ plan: l, kind, color, power }, k) => {
      const c = (r.row * COLS + HEAD + k * 3) * 4, own = l.on?.(w);
      const level = kind === 0 ? (own ?? 1) * (1 - dark) : kind === 1 ? Math.max(own ?? out.night, dark) * grid : own ?? (l.kind === 'ofen' ? 1 : Math.max(out.night, 1 - grid));
      for (const [i, v] of (kind ? [color.r, color.g, color.b] : [color.r * out.sky.r, color.g * out.sky.g, color.b * out.sky.b]).entries()) {
        const f = (table[c + 4 + i] = v * level * power);
        // Lichtstrom durch Raumfläche: was die Wände im Mittel abbekommen
        amb[i]! += f * (kind ? 4 * Math.PI : table[c + 11]!);
      }
      if (kind) table[c + 8] = level;
    });
    const a = (r.row * COLS + 4) * 4, { albedo: q, shade } = r;
    // … und so oft zurückwerfen, wie ihre Farbe es zulässt
    if (shade) table.set([shade.r, shade.g, shade.b], a);
    else [q.r, q.g, q.b].forEach((v, i) => (table[a + i] = ((amb[i]! / r.surface) * v) / (1 - v * 0.8) + 0.012));
    // Für Lämpchen in einem Raum ganz ohne Lampe
    table[a + 3] = out.night * grid;
  }

  /** Verteilt die Abschnitte des Felds an die nächsten Räume und liefert diese. */
  private assign(): readonly Room[] {
    const key = (r: Room) => r.dist * (r.slot < 0 ? 1.25 : 1);
    const want = this.rooms.filter((r) => r.dist < REACH * (r.slot < 0 ? 1 : 1.1) && (r.solid || r.todo.length)).sort((a, b) => key(a) - key(b)).slice(0, SLOTS);
    this.slots.forEach((r, i) => {
      if (!r || want.includes(r)) return;
      r.ready = false;
      // Erst ausblenden, dann den Platz hergeben
      if (r.strength > 0 || this.job?.room === r) return;
      r.slot = -1;
      this.slots[i] = null;
    });
    for (const r of want) if (r.slot < 0) {
      const i = this.slots.indexOf(null);
      if (i < 0) break;
      this.slots[i] = r;
      r.slot = i;
      r.stale = true;
      table[(r.row * COLS + 2) * 4 + 3] = i;
      this.zeile(r);
    } else if (!r.ready) r.stale = true;
    return want;
  }
  private next(want: readonly Room[]): { room: Room; run: Generator<void> } | null {
    let best: Room | null = null;
    for (const r of want) if (r.slot >= 0 && (r.todo.length || r.stale) && (!best || r.dist < best.dist)) best = r;
    return best && { room: best, run: this.bake(best) };
  }
  /** Rechnet das Feld eines Raums neu, in kleinen Häppchen */
  private *bake(r: Room): Generator<void> {
    const solid = (r.solid ??= new Uint8Array(CELLS));
    while (r.todo.length) {
      for (const p of r.todo.splice(0, 40)) stamp(r, p, solid);
      yield;
    }
    const { box: b } = r.plan, sx = (b.x1 - b.x0) / NX, sy = (b.y1 - b.y0) / NY, sz = (b.z1 - b.z0) / NZ;
    // Enge: Belegung in allen drei Richtungen gemittelt. Außerhalb des Kastens gilt als Wand.
    let wide = Float32Array.from(solid), other = new Float32Array(CELLS);
    for (const [step, n, size] of [[1, NX, sx], [NX, NY, sy], [NX * NY, NZ, sz]] as const) {
      const k = Math.max(1, Math.round(0.34 / size));
      for (let l = 0; l < CELLS / n; l++) {
        const o = step === 1 ? l * NX : step === NX ? Math.floor(l / NX) * NX * NY + (l % NX) : l, at = (i: number) => (i < 0 || i >= n ? 1 : wide[o + i * step]!);
        let s = 0;
        for (let i = -k; i <= k; i++) s += at(i);
        for (let i = 0; i < n; i++) {
          other[o + i * step] = s / (2 * k + 1);
          s += at(i + k + 1) - at(i - k);
        }
        if (l % 256 === 255) yield;
      }
      [wide, other] = [other, wide];
    }
    // Sicht auf die Quellen, je Art gemittelt, über der Grundfläche in halber Auflösung
    const HX = NX / 2, HZ = NZ / 2, seen = new Float32Array(HX * NY * HZ * 3);
    const from = r.lights.map(({ plan: l, kind, power }) => {
      const [w, h] = l.kind === 'fenster' ? l.size : [0, 0], a = l.kind === 'fenster' && !l.above ? l.ry ?? 0 : 0;
      return { kind, weight: power * (w ? w * h * 0.3 : 1), x: l.at[0], y: l.at[1], z: l.at[2], half: w * 0.35, cos: Math.cos(a), sin: Math.sin(a) };
    });
    for (let z = 0; z < HZ; z++) for (let y = 0; y < NY; y++) {
      for (let x = 0; x < HX; x++) {
        const px = b.x0 + (x * 2 + 1) * sx, py = b.y0 + (y + 0.5) * sy, pz = b.z0 + (z * 2 + 1) * sz, sum = [0, 0, 0], all = [0, 0, 0], o = (z * NY + y) * HX + x;
        for (const s of from) {
          // Breites Fenster: die Stelle, die diesem Punkt am nächsten liegt
          const u = clamp((px - s.x) * s.cos - (pz - s.z) * s.sin, -s.half, s.half), dx = s.x + s.cos * u - px, dy = s.y - py, dz = s.z - s.sin * u - pz;
          const n = Math.ceil(Math.max(Math.abs(dx) / sx, Math.abs(dy) / sy, Math.abs(dz) / sz)), k = s.weight / (dx * dx + dy * dy + dz * dz + 0.2);
          let t = 1;
          // Die ersten und letzten Zellen zählen nicht: Dort sitzen die Fläche selbst und der Halter der Lampe.
          for (let i = 2; i < n - 1 && t > 0.05; i++) {
            const f = i / n, cx = Math.floor((px + dx * f - b.x0) / sx), cy = Math.floor((py + dy * f - b.y0) / sy), cz = Math.floor((pz + dz * f - b.z0) / sz);
            if (cx >= 0 && cy >= 0 && cz >= 0 && cx < NX && cy < NY && cz < NZ && solid[(cz * NY + cy) * NX + cx]) t *= 0.45;
          }
          sum[s.kind]! += k * t;
          all[s.kind]! += k;
        }
        for (let c = 0; c < 3; c++) seen[o * 3 + c] = all[c] ? sum[c]! / all[c]! : 1;
      }
      yield;
    }
    const base = r.slot * CELLS;
    for (let z = 0; z < NZ; z++) {
      const fz = clamp(z / 2 - 0.25, 0, HZ - 1), z0 = Math.floor(fz), z1 = Math.min(HZ - 1, z0 + 1), tz = fz - z0;
      for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        const fx = clamp(x / 2 - 0.25, 0, HX - 1), x0 = Math.floor(fx), x1 = Math.min(HX - 1, x0 + 1), tx = fx - x0, i = (z * NY + y) * NX + x, o = (base + i) * 4;
        const row0 = (z0 * NY + y) * HX, row1 = (z1 * NY + y) * HX;
        for (let c = 0; c < 3; c++) field[o + c] = 255 * ((seen[(row0 + x0) * 3 + c]! * (1 - tx) + seen[(row0 + x1) * 3 + c]! * tx) * (1 - tz) + (seen[(row1 + x0) * 3 + c]! * (1 - tx) + seen[(row1 + x1) * 3 + c]! * tx) * tz);
        // Vor einer glatten Wand liegt der Wert um 0,3, in einer Raumkante um 0,5, in einer Ecke darüber.
        const t = clamp((wide[i]! - 0.16) / 0.52);
        field[o + 3] = 255 * (1 - 0.8 * t * t * (3 - 2 * t));
      }
      if (z % 4 === 3) yield;
    }
    fieldTex.needsUpdate = true;
    r.stale = false;
    r.ready = true;
  }
}

/** Trägt die Oberfläche eines Bauteils in die Zellen ein und mischt seine Farbe zum Ton des Raums. */
function stamp(r: Room, p: Part, solid: Uint8Array): void {
  // Leuchtendes wirft keinen Schatten, Dünnes keinen, den man sähe.
  if (Math.abs(p.glow) > 1 || p.size < 0.025) return;
  const a = p.shape.getAttribute('position').array, e = p.at.elements, { box: b } = r.plan;
  const kx = NX / (b.x1 - b.x0), ky = NY / (b.y1 - b.y0), kz = NZ / (b.z1 - b.z0), v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  let fresh = 0;
  for (let i = 0; i < a.length; i += 9) {
    for (let c = 0; c < 9; c += 3) {
      const x = a[i + c]!, y = a[i + c + 1]!, z = a[i + c + 2]!;
      const wx = e[0]! * x + e[4]! * y + e[8]! * z + e[12]! - r.at.x, wy = e[1]! * x + e[5]! * y + e[9]! * z + e[13]! - r.at.y, wz = e[2]! * x + e[6]! * y + e[10]! * z + e[14]! - r.at.z;
      v[c] = (r.cos * wx - r.sin * wz - b.x0) * kx;
      v[c + 1] = (wy - b.y0) * ky;
      v[c + 2] = (r.sin * wx + r.cos * wz - b.z0) * kz;
    }
    const far = (j: number, k: number) => Math.max(Math.abs(v[j]! - v[k]!), Math.abs(v[j + 1]! - v[k + 1]!), Math.abs(v[j + 2]! - v[k + 2]!));
    const n = Math.min(300, Math.max(1, Math.ceil(Math.max(far(0, 3), far(3, 6), far(0, 6)) / 0.8)));
    for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) {
      const f = s / n, g = t / n, h = 1 - f - g, x = Math.floor(v[0]! * h + v[3]! * f + v[6]! * g), y = Math.floor(v[1]! * h + v[4]! * f + v[7]! * g), z = Math.floor(v[2]! * h + v[5]! * f + v[8]! * g);
      if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) continue;
      const o = (z * NY + y) * NX + x;
      if (!solid[o]) fresh++;
      solid[o] = 1;
    }
  }
  if (!fresh) return;
  r.weight += fresh;
  r.albedo.lerp(new THREE.Color(p.r, p.g, p.b), fresh / r.weight);
}
