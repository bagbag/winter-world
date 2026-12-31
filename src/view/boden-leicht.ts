/**
 * Boden für die Fassung `LEICHT`: dieselben Karten, Farben, Wege, Beläge und Schneeflecken wie in ground.ts und floors.ts, je Bildpunkt aber höchstens
 * eine Handvoll Zugriffe auf `korn` statt gerechneten Rauschens. Es fehlen Relief und feine Muster der Beläge, Halme, Spuren und Glitzer.
 */
import * as THREE from 'three';
import { GOLD, BOARD_TONES } from '../world/table/ground.ts';
import { BOW, COLS, LEAN, ROWS, STITCH } from '../world/table/knit.ts';
import { BOGEN } from '../world/table/naehte.ts';
import { boundsOf } from '../world/table/regions.ts';
import { FUGE, FURNACE, GLUE, HALF_HILL, HEFTRAND, OPEN_BOOK, WIRE_WINDOW } from '../world/table/shapes.ts';
import { EDGE, boxed } from './floors.ts';

const f = (v: number): string => v.toFixed(4);
const vec = (h: number): string => { const c = new THREE.Color(h); return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`; };

/** Braucht aus floors.ts nur die kleinen Helfer für Linien und Kanten. */
export const KOPF_LEICHT = /* glsl */ `
  /** Schollen und Spalten der Schlacke wie in \`slag\`, dazu getauter Boden am Ofen. low steuert den Schnee. */
  vec3 schlacke(vec2 p, float far, float px, float cover, out vec3 glow, out float low){
    glow = vec3(0.0); float d0 = distance(p, vec2(${f(FURNACE.x)},${f(FURNACE.z)})), wet = smoothstep(0.90, 0.68, cover);
    float thaw = d0 > 41.0 ? 0.0 : d0 < 17.0 ? 1.0 : smoothstep(0.0, 0.10, (29.0-d0)*0.05 + (korn(p*0.13, px*0.13).r-0.5)*1.1), heat = smoothstep(82.0, 26.0, d0)*(1.0-thaw); vec3 c = vec3(0.0); low = 0.4 - 2.4*heat;
    if (thaw < 1.0) {
      vec2 warp = korn(p*0.35, px*0.35).rg, q = p*0.23 + (warp-0.5)*0.7, ip = floor(q), fp = q-ip, near = vec2(0.0), next = vec2(0.0), who = ip; float d1 = 9.0, d2 = 9.0;
      for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) { vec2 g = vec2(float(i),float(j)), k = ip+g; float h = h21(k); vec2 v = g + 0.5 + 0.8*(vec2(h, fract(h*57.31))-0.5) - fp; float d = dot(v,v); if (d < d1) { d2 = d1; next = near; d1 = d; near = v; who = k; } else if (d < d2) { d2 = d; next = v; } }
      float gap = dot(0.5*(near+next), normalize(next-near+1e-5))/0.23, id = h21(who+3.3), w = 0.04 + 0.17*warp.x*(0.5+warp.y);
      c = mix(mix(${vec(0x2b2729)}, ${vec(0x5a4a47)}, id*0.8), ${vec(0x7a4634)}, step(0.62, korn(who*0.33+5.0, 0.0).r)*0.6)*(0.8+0.4*warp.y);
      float bev = smoothstep(0.75, 0.10, gap); c *= 1.0-0.45*bev;
      vec2 weit = korn(p*0.11+31.0, px*0.11).rg; c = mix(c, ${vec(0x8d8781)}*0.93, smoothstep(0.50,0.62, weit.x*0.6 + warp.y*0.3 + 0.025)*0.62*(1.0-bev));
      float slit = line(gap, w, px), hot = gap > 2.2 ? 0.0 : heat*smoothstep(0.42,0.68, weit.y*0.8+warp.x*0.2+heat*0.14);
      vec3 fire = mix(vec3(0.75,0.06,0.005), vec3(1.0,0.42,0.06), smoothstep(w, w*0.15, gap));
      c = mix(mix(c, vec3(0.012,0.010,0.010), slit*(1.0-hot)), fire, slit*hot);
      glow = (fire*slit*(0.26+0.62*uNight) + vec3(0.30,0.035,0.004)*exp(-max(gap-w,0.0)*2.3)*(0.12+0.38*uNight))*hot*(0.86 + 0.14*sin(uTime*0.55 + id*40.0));
      c *= 1.0-0.62*wet; glow *= 1.0-wet;
    }
    if (thaw > 0.0) {
      float m = korn(p*0.21+11.0, px*0.21).r*0.7 + korn(p*1.1, px*1.1).r*0.3;
      c = mix(c, mix(${vec(0x43352a)}, ${vec(0x5d6b38)}*(0.75+0.6*smoothstep(0.44,0.75,m)), smoothstep(0.44, 0.52, m)), thaw); glow *= 1.0-thaw; low = mix(low, -1.5, thaw);
    }
    return c;
  }
  /** Bauplan wie in \`draft\`: Bögen mit Linien, Fugen und Klebeband auf Holz, der halbfertige Hügel, die Leimpfütze */
  vec3 bauplan(vec2 p, float px, vec4 fein, out float low){
    low = 0.5; vec2 h = (p-vec2(${f(HALF_HILL.x)},${f(HALF_HILL.z)}))/${f(HALF_HILL.r)};
    if (length(h) < 1.035) {
      float z = h.x + (korn(p*0.30, px*0.30).r-0.5)*0.30, w = max(px/${f(HALF_HILL.r)}, 0.004), plast = clamp((-0.18-z)/w+0.5, 0.0, 1.0); vec2 q = vec2(p.x+p.y, p.x-p.y)*0.7071;
      vec3 c = mix(${vec(0x4a3520)}*0.95, vec3(0.62,0.63,0.62), max(line(every(q.x, 1.5), 0.06, px), line(every(q.y, 1.5), 0.06, px)));
      vec2 k = vec2(p.x*0.93+p.y*0.36, p.y*0.93-p.x*0.36)/vec2(4.2,2.3); k.x += h21(vec2(floor(k.y), 2.0));
      c = mix(c, vec3(0.60,0.585,0.53)*(0.80+0.26*h21(floor(k)))*(1.0-0.45*line(every(fract(k.y)*2.3, 0.24), 0.05, px)), clamp((0.30-z)/w+0.5, 0.0, 1.0));
      low = 0.6*plast; return mix(c*(1.0-0.35*smoothstep(-0.12, -0.18, z)), vec3(0.86,0.86,0.84)*(0.90+0.14*fein.r), plast);
    }
    const vec2 STEP = vec2(${f(BOGEN.x[1] - BOGEN.x[0])},${f(BOGEN.z[1] - BOGEN.z[0])}), FROM = vec2(${f(BOGEN.x[0])},${f(BOGEN.z[0])})-STEP, SIZE = STEP-${f(FUGE)}, MID = SIZE*0.5;
    vec2 cell = max(floor((p-FROM)/STEP), 0.0), at = p-FROM-cell*STEP-${f(FUGE / 2)}, in2 = min(mix(vec2(9.0), at, step(0.5, cell)), SIZE-at);
    float d = min(in2.x, in2.y), paper = clamp(d/max(px,0.02)+0.5, 0.0, 1.0);
    vec3 wood = mix(${vec(0xb0813f)}, ${vec(0xdcb87c)}, korn(vec2(p.x*0.12, p.y*1.6), px*1.6).r)*(1.0-0.35*smoothstep(-0.5,0.0,d)), c = ${vec(0xcbdfe7)}*(0.95+0.07*h21(cell+7.0));
    vec2 t = at, l = vec2(line(every(t.x,1.0),0.018,px)*0.55, line(every(t.y,1.0),0.018,px)*0.55);
    l = max(l, vec2(line(every(t.x,5.0),0.045,px), line(every(t.y,5.0),0.045,px))*0.65); l = max(l, vec2(line(every(t.x,20.0),0.13,px), line(every(t.y,20.0),0.13,px))*0.85);
    c = mix(wood, mix(c, ${vec(0x4d8fb2)}, max(l.x, l.y)*step(0.6, d))*(1.0 - 0.06*(1.0-smoothstep(0.0,0.5,d))), paper);
    vec2 off = abs(at-MID), t1 = vec2(abs(off.x-MID.x), abs(off.y-12.0)), t2 = vec2(abs(off.y-MID.y), abs(off.x-15.0)); float e = max(px,0.02);
    c = mix(c, ${vec(0xe6cf8f)}*0.97, max(clamp((2.3-t1.x)/e+0.5,0.0,1.0)*clamp((0.85-t1.y)/e+0.5,0.0,1.0), clamp((2.3-t2.x)/e+0.5,0.0,1.0)*clamp((0.85-t2.y)/e+0.5,0.0,1.0))*0.88);
    float gd = length((p-vec2(${f(GLUE.x)},${f(GLUE.z)}))/vec2(${f(GLUE.rx)},${f(GLUE.rz)})) + (korn(p*0.16, px*0.16).r-0.5)*0.30, g = clamp((1.0-gd)/(px/12.0+0.003)+0.5, 0.0, 1.0);
    low = mix(low, 0.2, g); return mix(c, vec3(0.88,0.83,0.62)*(0.86+0.16*smoothstep(1.0,0.75,gd)), g);
  }
  /** Strickdecke wie \`knitted\`: Farbe aus der Strickschrift, die Maschen nur als Hell und Dunkel, ohne Zöpfe */
  vec3 gestrickt(vec2 p, vec2 gx, vec2 gy, float far, float px, out float low){
    const vec2 W = vec2(${f(STITCH.w)}, ${f(STITCH.h)}), SIZE = vec2(${f(COLS)}, ${f(ROWS)}), LEAN = vec2(${f(LEAN.x)}, ${f(LEAN.z)}); float s = seen(0.60, far);
    vec2 k = vec2(p.x, dot(p, LEAN) + 23.0${BOW.map(([a, u, v, q]) => ` + ${f(a)}*sin(dot(p, vec2(${f(u)},${f(v)})) + ${f(q)})`).join('')})/W;
    float fx = fract(k.x)-0.5, row = k.y + abs(fx)*0.85*s, a = abs(fx)*4.0-1.0, b = fract(row)*2.0-1.0, lift = (1.0-a*a)*(1.0-0.75*b*b*b*b);
    low = mix(0.5, 1.0-lift*0.8, seen(0.35, far));
    return textureGrad(uKnit, vec2(snap(k.x, px/W.x), snap(row, px/W.y))/SIZE, vec2(gx.x, dot(gx, LEAN))/W/SIZE, vec2(gy.x, dot(gy, LEAN))/W/SIZE).rgb*(1.0 + (lift-0.42)*0.95*s);
  }
  /** Tischtuch, aufgeschlagenes Buch und Weide wie \`linen\`, \`page\`, \`pasture\` */
  vec3 leinen(vec2 p, float px, vec4 fein){
    float in0 = min(${f(boundsOf('buecherkuppen').x1)}-p.x, ${f(boundsOf('buecherkuppen').z1)}-p.y);
    vec3 c = mix(${vec(0xd8c6a2)}*(1.0+(fein.g-0.5)*0.12), ${vec(0x4a6f9e)}, (line(in0-11.0, 0.42, px) + line(in0-12.3, 0.12, px) + line(in0-9.7, 0.12, px))*0.85);
    return c*mix(vec3(1.0), vec3(0.74,0.83,0.93), (line(every(p.x+233.0, 19.0), 2.1, px)+line(every(p.y+142.5, 15.5), 2.1, px))*0.55);
  }
  void seite(inout vec3 tone, inout float low, vec2 p, vec2 at, float px){
    const vec2 HALF_PAGE = vec2(${f(OPEN_BOOK.w / 2)}, ${f(OPEN_BOOK.d / 2)});
    float d = min((1.0-abs(at.x))*HALF_PAGE.x, (1.0-abs(at.y))*HALF_PAGE.y), k = clamp(d/max(px,0.02)+0.5, 0.0, 1.0), seam = abs(at.x)*HALF_PAGE.x;
    tone = mix(tone, ${vec(0xf2e4c2)}*0.98*(1.0 - 0.42*exp(-seam*0.9) - 0.35*line(seam, 0.07, px))*(1.0 - 0.10*(1.0-smoothstep(0.0,1.2,d))), k); low = mix(low, -0.7, k);
  }
  void weide(inout vec3 tone, inout float low, vec2 p, float far, float px, float grob){
    float d = ${HEFTRAND.map(([a, b, c]) => `(dot(p, vec2(${f(a)},${f(b)}))+(${f(c)}))`).reduce((a, b) => `min(${a}, ${b})`)}, k = clamp(d/max(px,0.02)+0.5, 0.0, 1.0);
    tone *= 1.0 - 0.30*smoothstep(-0.7, 0.0, d)*(1.0-k);
    vec3 c = mix(mix(${vec(0xe9efd2)}*0.98, ${vec(0x6f9fc4)}, line(every(p.y+0.3, 1.5), 0.035, px)*0.75), ${vec(0xc8493c)}, line(p.x+203.6, 0.05, px)*0.8);
    c = mix(c, ${vec(0x5f9a46)}, smoothstep(0.38, 0.62, korn(p*0.22+4.0, px*0.22).r*0.7+grob*0.3)*mix(0.30, 0.25+0.6*line(every(p.x*0.85+p.y*0.5, 0.30), 0.055, px), seen(0.30, far)));
    tone = mix(tone, c, k); low = mix(low, 0.1, k);
  }
`;

export const BODEN_LEICHT = /* glsl */ `
  vec2 p = vWp.xz, muv = mapUv(p), gx = dFdx(p), gy = dFdy(p); float nearK = nearShare(p), dist = vDist, foot = dist*uPx, px = max(max(length(gx), length(gy)), foot), far = px/uPx;
  vec4 ink = mix(texture2D(uInk, muv), texture2D(uInkNear, nearUv(p)), nearK), own = mix(texture2D(uTint, muv), texture2D(uTintNear, nearUv(p)), nearK), on = clamp((ink-0.5)/max(fwidth(ink)*0.75, vec4(0.045)) + 0.5, 0.0, 1.0);
  float ao = texture2D(uShade, muv).r, rs = texture2D(uRoadSnow, muv).r, road = on.r, stone = on.g*(1.0-road), gravel = smoothstep(0.36,0.62,ink.b)*(1.0-road)*(1.0-stone);
  bool wool = ${boxed('wollweiden')}, board = ${boxed('klemmenau')}, book = ${boxed('buecherkuppen')}, plan = ${boxed('vorlaeufig')}, ember = ${boxed('glutwinkel')}, gips = ${boxed('gipsgebirge')}, wood = ${boxed('streichholzwald')};
  bool hard = wool || board || book || plan || ember, site = hard || gips || wood, land = site && own.a > 0.02, full = land && own.a > 0.95;
  if (site) stone = 0.0;
  float way = book || ember || gips || wood ? ink.a*(1.0-road) : 0.0;
  // Alles Rauschen dieses Bodens: weit (r wie n1), fein (r wie n2) und drei Größen Wehen mit ihrer Neigung
  vec2 wd = vec2(p.x*0.94+p.y*0.34, p.y*0.94-p.x*0.34); vec4 grob = korn(p*0.35, px*0.35), fein = korn(p*2.3, px*2.3);
  float n1 = grob.r, n2 = fein.r, n3 = fein.g, inside = 0.0, low = 0.5, schnee = 0.0, fuss = 0.0; vec3 tone = own.rgb/max(own.a,0.01), glow = vec3(0.0);
  if (land) {
    float less = 0.83; inside = crisp(own.a, px);
    if (wool) tone = gestrickt(p, gx, gy, far, px, low);
    else if (board) {
      float cover = clamp(0.5+0.25*boardInset(p), 0.0, 1.0), cu = on.g, s = seen(1.5, far), w = max(px*0.25, 0.012); inside = clamp((cover-0.5)/w+0.5, 0.0, 1.0); less = 0.81; low = mix(0.5, 0.62 - 0.35*cu, s); vec3 fern = tone;
      vec3 lack = mix(${vec(BOARD_TONES[0])}, ${vec(BOARD_TONES[1])}, 0.10+0.40*grob.g)*(1.0-0.45*smoothstep(0.28, 0.44, ink.g)*(1.0-cu)) + ${vec(BOARD_TONES[1])}*0.35*smoothstep(0.10,0.22,ink.g)*(1.0-smoothstep(0.22,0.34,ink.g));
      tone = mix(lack, ${vec(GOLD)}*(0.90+0.16*n1)*mix(0.72, 1.0, smoothstep(0.5, 0.66, ink.g)), cu);
      tone = mix(mix(tone, vec3(0.78,0.80,0.74), on.a*(1.0-smoothstep(0.02, 0.2, ink.g))*0.88), vec3(0.012,0.016,0.014), on.a*smoothstep(0.80, 0.90, ink.g));
      tone = mix(tone, vec3(0.52,0.46,0.25), 1.0-smoothstep(0.55, 0.55+w, cover)); tone = mix(fern, tone, s); float sheen = 1.0-(cameraPosition.y-vWp.y)/dist; tone += vec3(0.16,0.23,0.27)*(sheen*sheen*sheen*0.9+0.05)*0.95;
    }
    else if (book) {
      vec2 q = p-vec2(${f(OPEN_BOOK.x)},${f(OPEN_BOOK.z)}); const vec2 r = vec2(${Math.cos(OPEN_BOOK.ry).toFixed(6)},${Math.sin(OPEN_BOOK.ry).toFixed(6)});
      tone = leinen(p, px, fein); seite(tone, low, p, vec2(q.x*r.x-q.y*r.y, q.x*r.y+q.y*r.x)/vec2(${f(OPEN_BOOK.w / 2)},${f(OPEN_BOOK.d / 2)}), px); less = 0.86;
      if (p.x > -209.0 && p.x < -180.0 && p.y < -143.0 && p.y > -174.0) weide(tone, low, p, far, px, n1);
    }
    else if (plan) { tone = bauplan(p, px, fein, low); less = 0.88; }
    else if (ember) { tone = schlacke(p, far, px, own.a, glow, low); less = 0.86; }
    else if (gips) {
      tone = mix(${vec(0xf3efe7)}, tone, smoothstep(0.06, 0.24, tone.r-tone.g))*(0.93+0.07*n1+0.05*n2); inside = own.a;
      float d = (length((p-vec2(${f(WIRE_WINDOW.x)},${f(WIRE_WINDOW.z)}))/vec2(${f(WIRE_WINDOW.rx)},${f(WIRE_WINDOW.rz)})) + (korn(p*0.11+2.0, px*0.11).r-0.5)*0.45 - 1.0)*12.0;
      if (d < 1.5) { float hole = clamp(-d/max(px,0.03)+0.5, 0.0, 1.0); vec2 q = vec2(p.x+p.y, p.x-p.y)*0.7071;
        tone = mix(tone*(1.0-0.28*smoothstep(0.55,0.0,d)*(1.0-hole)), mix(vec3(0.045,0.043,0.047)*(1.0-0.5*smoothstep(-0.9,0.0,d)), vec3(0.50,0.51,0.51), max(line(every(q.x, 2.2),0.075,px), line(every(q.y, 2.2),0.075,px))), hole); inside = max(inside, hole); }
    }
    else { float n = n1*0.55 + n2*0.30 + 0.075; inside = smoothstep(-0.10, 0.16, own.a - 0.10 - n*0.85); tone *= 0.80 + 0.42*n; }
    if (way > 0.2) {
      float n = n2*0.6+n3*0.4, e = way + (n-0.5)*0.20*smoothstep(0.55,0.95,wn.y), k = clamp((e-0.5)/max(px*0.8, 0.03)+0.5, 0.0, 1.0);
      tone = mix(tone*(1.0-0.22*smoothstep(0.32,0.5,e)), own.rgb/max(own.a,0.01)*(0.84+0.30*n)*(1.0-0.22*(1.0-smoothstep(0.5,0.68,e))), k); inside = max(inside, k); glow *= 1.0-smoothstep(0.2,0.5,e); low = mix(low, 0.45, k);
    }
    if (book) { tone *= 1.0 - 0.42*smoothstep(0.02, 0.50, ink.g)*(1.0-on.g); vec3 c = ${vec(0x2458a6)}*(0.85+0.45*n1); tone = mix(tone, mix(c, c*1.7+0.02, 1.0-smoothstep(0.60, 0.72, ink.g)), on.g); }
    if (hard && low > -0.8) {
      // Flecken wie in \`settled\`, aus den großen Wellen allein
      if (wool || book || ember) { float in0 = wool ? min(min(p.y-${f(EDGE.wool.z0)}, ${f(EDGE.wool.x1)}-p.x), (p.y-p.x+${f(EDGE.wool.corner)})*0.707) : ember ? min(p.x-(${f(EDGE.ember.x0)}), ${f(EDGE.ember.z1)}-p.y) : min(${f(EDGE.book.x1)}-p.x, ${f(EDGE.book.z1)}-p.y); less += 0.45*smoothstep(12.0, 2.0, in0); }
      vec2 q = vec2(p.x*0.80+p.y*0.60, p.y*0.80-p.x*0.60);
      float d = korn(q*0.030+3.0, px*0.030).r*0.55 + korn(vec2(q.y,-q.x)*0.085+11.0, px*0.085).r*0.30 + 0.015 - wn.z*0.30 + (low-0.5)*0.12 - (less - uCover*0.36) + n1*0.12;
      schnee = smoothstep(0.0, 0.045, d); fuss = smoothstep(-0.020, 0.0, d)*(1.0-schnee); schnee *= smoothstep(0.62, 0.98, own.a);
    }
  }
  // Verwehungen: dieselben Wellen wie in ground.ts. Was kleiner als ein Bildpunkt wäre, mittelt die Textur weg.
  vec2 bend = vec2(0.0, (n1-0.5)*1.6); vec4 w1 = korn(wd*vec2(0.026,0.060), px*0.060), w2 = korn(wd*vec2(0.085,0.21)+bend*0.3, px*0.21), w3 = korn(wd*vec2(0.30,0.85)+bend, px*0.85);
  vec2 slope = w1.ba*vec2(0.026,0.060)*2.3 + w2.ba*vec2(0.085,0.21)*0.85 + w3.ba*vec2(0.30,0.85)*0.17; slope = vec2(slope.x*0.94-slope.y*0.34, slope.x*0.34+slope.y*0.94) + fein.ba*0.03;
  float crest = w1.r*0.42 + w2.r*0.34 + w3.r*0.24, bare = smoothstep(0.78-uCover*0.02, 0.93, n1*0.62 + (0.45-uCover)*0.42 + 0.38*n3)*smoothstep(0.70,0.88,wn.y);
  vec3 snowC = mix(vec3(0.70,0.785,0.93), vec3(0.96,0.95,0.93), smoothstep(0.22,0.78,crest))*0.995, base = mix(snowC, mix(vec3(0.27,0.24,0.14), vec3(0.42,0.35,0.21), n2), bare*0.8);
  // Fels: Kachel aus fels.ts. Schnee hält sich auf dem, was daran nach oben zeigt.
  float steep = 0.0; vec3 felsHang = vec3(0.0);
  if (wn.y < 0.86 && !full && !wood) {
    vec2 fels = felsAt(vWp, wn, max(foot, px*0.5), felsHang);
    float bald = 0.53 - wn.y + 0.31 - n1*0.43 - n2*0.19 + fels.x - uCover*0.05 - 0.16*smoothstep(0.78,0.86,wn.y), soft = 0.02 + min(foot*0.8, 0.10); steep = smoothstep(-soft, soft, bald);
    base = mix(base, fels.y*mix(vec3(1.02,0.97,0.95), vec3(1.12,0.93,0.78), smoothstep(0.45,0.75,w2.g)*0.6)*(1.0 - 0.45*(1.0-smoothstep(0.0,0.16,bald))), steep);
  }
  if (land) {
    if (hard) base *= 1.0 - (ember ? 0.12 : 0.38)*smoothstep(0.28, 0.50, own.a)*(1.0-inside);
    tone = mix(tone*(1.0-0.15*fuss), snowC, schnee*0.96);
    if (wool) {
      float ice = on.a*(1.0-road), bank = smoothstep(0.05,0.30,ink.a)*(1.0-ice)*(1.0-road);
      tone = mix(mix(tone, snowC, bank), mix(mix(vec3(0.34,0.56,0.64), vec3(0.62,0.78,0.82), smoothstep(0.3,0.75,n1*0.6+n2*0.4)), snowC, smoothstep(0.98,0.70,ink.a)*0.75), ice); schnee = max(schnee*(1.0-ice), bank); inside = max(inside, ice);
    }
    base = mix(base, tone, inside); totalEmissiveRadiance += glow*inside*(1.0-schnee)*(1.0-road)*(1.0-gravel);
  } else base = mix(base, tone*(0.92+0.16*n2), own.a*(1.0-0.10*uCover*smoothstep(0.45,0.8,n2)));
  base = mix(base, mix(vec3(0.40,0.37,0.34), vec3(0.58,0.55,0.51), n3)*0.9, gravel*(0.82-0.55*uCover*smoothstep(0.3,0.7,n2)));
  if (stone > 0.0) {
    vec2 q = p*vec2(1.9,2.6); q.x += 0.5*mod(floor(q.y),2.0); vec2 qf = abs(fract(q)-0.5); float joint = smoothstep(0.38,0.47,max(qf.x,qf.y))*seen(0.38, far);
    vec3 stoneC = mix(vec3(0.36,0.34,0.345), vec3(0.58,0.54,0.50), mix(0.5,h21(floor(q)),seen(0.7,dist)))*(1.0-joint*0.5);
    base = mix(base, mix(stoneC, snowC, smoothstep(0.50,0.78, uCover*0.95 + (n2-0.5)*0.9 + (n3-0.5)*0.30 + joint*0.14)*0.88), stone);
  }
  float onRoad = max(smoothstep(0.10,0.62, rs + ((road > 0.0 ? korn(p*1.1, px*1.1).r : 0.5)*0.6 + n3*0.4-0.5)*0.16*step(0.02,rs))*0.96, (1.0-smoothstep(0.52,0.86,ink.r + (n2-0.5)*0.34))*smoothstep(0.1,0.5,uCover)*0.72);
  base = mix(base, mix(mix(vec3(0.125,0.128,0.142)*(0.92+0.16*n1)*(0.70 + 0.12*n3 + 0.48*korn(p*13.0, px*13.0).r), vec3(0.80,0.78,0.72), on.a*0.9), snowC*mix(vec3(0.80,0.79,0.78),vec3(0.97),smoothstep(0.2,0.7,rs)), onRoad), road);
  base *= 1.0 - 0.28*smoothstep(0.36,0.47,ink.r)*(1.0-smoothstep(0.50,0.56,ink.r))*smoothstep(0.3,0.6,ink.g)*seen(0.3,dist)*(site ? 0.0 : 1.0);
  float powder = (1.0-steep)*(1.0-bare)*max((1.0-road)*(1.0-stone*0.75), road*onRoad*0.5)*(1.0-gravel*0.6)*smoothstep(0.35,0.7,wn.y)*(land ? mix(1.0, schnee, inside) : 1.0);
  wn = normalize(wn - vec3(slope.x, 0.0, slope.y)*powder*wn.y - felsHang*0.7*steep*(land ? 1.0-inside : 1.0));
  diffuseColor.rgb = base * mix(vec3(0.44,0.49,0.60), vec3(1.0), ao);
`;
