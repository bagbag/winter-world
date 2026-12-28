import * as THREE from 'three';
import { pose, type Path, type XZ } from '../core/path.ts';
import {
  PLATEAU, ROAD_HALF, SIDING_S, SIDING_W, WALK_EDGE, arms, doorNode, hasWalk, nodes,
  poi, railFront, railMain, railTown, river, roads, sidingOffset, walk, zebras,
} from '../world/layout.ts';
import { HEAD_LAND, boxed, floorUniforms } from './floors.ts';
import { Chart } from './maps.ts';
import { GLSL_COMMON, U } from './material.ts';
import { OPEN_BOOK } from '../world/table/shapes.ts';
import { Terrain } from './terrain.ts';

/** Linie als Punktfolge; ein Punkt je Einheit genügt, Knicke rundet das Abstandsfeld */
function trace(p: Path, from = 0, to = p.len, off = 0): XZ[] {
  const o = pose(), n = Math.max(1, Math.ceil(to - from));
  return Array.from({ length: n + 1 }, (_, i): XZ => {
    p.at(from + ((to - from) * i) / n, o, off);
    return [o.x, o.z];
  });
}
const turned = (x: number, z: number, a: number, x0: number, z0: number, w: number, d: number): XZ[] =>
  ([[x0, z0], [x0 + w, z0], [x0 + w, z0 + d], [x0, z0 + d]] as const).map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)]);

/** Bodenbemalung: Straße, Pflaster und Gehweg, Kies und Trampelpfad, helle Striche. */
export function groundChart(): Chart {
  const c = new Chart();
  // Kies: Schotterbett, Höfe, Pfade
  c.band(trace(railMain), 3.4, 'kies').band(trace(railTown), 3.4, 'kies');
  for (const sd of [SIDING_W, SIDING_S]) {
    const o = pose(), l: XZ[] = [];
    for (let s = sd.from; s <= sd.to; s += 0.5) {
      railFront.at(s, o, sidingOffset(sd, s));
      l.push([o.x, o.z]);
    }
    c.band(l, 3.4, 'kies');
  }
  c.rect(-40, 53.6, 56, 6.4, 'kies').rect(-103, 53.6, 41, 3.4, 'kies').rect(96, -4.5, 8, 5, 'kies').ellipse(PLATEAU.x + 0.5, PLATEAU.z + 0.4, 5.4, 4.6, 'kies');
  // Wege von den Türen
  for (const n of [...doorNode.filter((q) => q !== undefined), poi.pinzette!, poi.schneemann!, poi['gärten']!, poi['gärten2']!, poi.waldrand!, poi.seeufer!, poi.eis!])
    for (const l of walk[n]!.links) c.band(l.pts, 1, 'kies');
  // Gehwege, Markt, Bahnhofsplatz
  c.rect(-27.2, -5.2, 30.4, 20.4, 'pflaster', 3).rect(-27, 38.5, 31, 5.4, 'pflaster').rect(-27, -13, 10, 2.2, 'pflaster').rect(54, 3.6, 8, 1.4, 'pflaster');
  for (const r of roads) {
    if (!r.walks) continue;
    const both = hasWalk(r, -1) && hasWalk(r, 1), L = r.path.len;
    c.band(trace(r.path, 0, L, both ? 0 : WALK_EDGE / 2), WALK_EDGE * (both ? 2 : 1), 'pflaster');
    if (!both) c.band(trace(r.path, 0, Math.min(11, L)), WALK_EDGE * 2, 'pflaster').band(trace(r.path, Math.max(0, L - 11), L), WALK_EDGE * 2, 'pflaster');
  }
  for (const [n, a] of Object.entries(arms)) {
    if (n.startsWith('t') || a.length < 2) continue;
    // Eckflächen der Kreuzungen
    c.area(a.flatMap((q) => [-1, 1].map((s): XZ => [q.x - q.dz * WALK_EDGE * s, q.z + q.dx * WALK_EDGE * s])), 'pflaster');
  }
  for (const r of roads) c.band(trace(r.path), ROAD_HALF * 2, 'straße');
  // Kurvenradien aufweiten
  for (const n of Object.keys(arms)) c.area([[nodes[n]![0], nodes[n]![1]], [nodes[n]![0] + 0.01, nodes[n]![1]], [nodes[n]![0], nodes[n]![1] + 0.01]], 'straße', n.startsWith('t') ? 2.6 : 3.1);
  // Zebrastreifen und Mittellinien
  for (const z of zebras) for (let k = -2; k <= 2; k++) c.area(turned(z.x, z.z, Math.atan2(z.dz, z.dx), -0.72, k * 0.9 - 0.24, 1.44, 0.48), 'strich');
  for (const r of roads) if (r.path.len > 20) for (let s = 7.5; s < r.path.len - 7.5; s += 2.6) c.band(trace(r.path, s, Math.min(s + 1.1, r.path.len - 7.5)), 0.18, 'strich');
  return c;
}

/** Fels als Höhe über der Wand: Bänke, Kanten, Korn. on sagt je Größe, ob ein Bildpunkt sie noch auflöst. */
const HEAD_ROCK = /* glsl */ `
  /** Rauschen im Raum: zieht an steilen Wänden keine Streifen wie ein Muster von oben */
  float vnoise3(vec3 p){ float i = floor(p.y), f = p.y-i; f = f*f*(3.0-2.0*f); return mix(vnoise(p.xz+i*17.31), vnoise(p.xz+(i+1.0)*17.31), f); }
  /** Lage in der Schichtung; die Schichten sind verbogen und leicht gekippt */
  float rockBed(vec3 p){ return p.y*0.62 + dot(p.xz, vec2(0.10,0.06)) + (vnoise(p.xz*0.16)-0.5)*3.0 + (vnoise(p.xz*0.55+7.0)-0.5)*0.6; }
  /** Bank: springt vor und bricht mit scharfer Unterkante ab */
  float bench(float t){ float f = fract(t); return smoothstep(0.0,0.12,f)*(1.0-f); }
  float rockRise(vec3 p, vec3 on, float bare){
    // Bänke laufen nur stückweise: Durchgehende Linien sähen aus wie Höhenlinien auf einer Karte. Unter Schnee ist bare 0, dort liegt keine.
    float h = on.x*bare > 0.0 ? bench(rockBed(p))*0.45*on.x*bare*smoothstep(0.50,0.80, vnoise3(p*vec3(0.30,0.55,0.30)+31.0)) : 0.0;
    if (on.x > 0.0) h -= abs(vnoise3(p*vec3(0.75,0.5,0.75)+4.0)-0.5)*1.5*on.x;
    if (on.y > 0.0) h -= abs(vnoise3(p*vec3(2.1,1.5,2.1))-0.5)*0.50*on.y;
    if (on.z > 0.0) h -= (abs(vnoise3(p*7.0)-0.5)*0.15 + vnoise3(p*19.0)*0.03)*on.z;
    return h;
  }
`;

const FRAG_GROUND = /* glsl */ `
  vec2 muv = mapUv(vWp.xz);
  // Beide Karten tragen Abstände zur Kante, keine Deckung. Darum liegt die Kante in beiden an derselben Stelle.
  vec4 ink = texture2D(uInk, muv), inkN = texture2D(uInkNear, nearUv(vWp.xz)); float nearK = nearShare(vWp.xz);
  ink = mix(ink, inkN, nearK);
  float ao = texture2D(uShade, muv).r;
  float dist = vDist, foot = dist*uPx;
  float fine = 1.0 - smoothstep(35.0, 90.0, dist);
  vec4 wide = max(fwidth(ink)*0.75, vec4(0.045));
  vec4 on = clamp((ink-0.5)/wide + 0.5, 0.0, 1.0);
  float road = on.r, stone = on.g*(1.0-road), gravel = smoothstep(0.36,0.62,ink.b)*(1.0-road)*(1.0-stone);
  float mark = on.a*road;
  // Eigene Farbe der Region, vorab mit ihrer Deckung malgenommen
  vec4 own = mix(texture2D(uTint, muv), texture2D(uTintNear, nearUv(vWp.xz)), nearK);
  vec3 gx = dFdx(vWp), gy = dFdy(vWp);
  // Böden mit eigenem Werkstoff. Ihre Deckung ist ein Abstand zur Kante, ab full liegt darunter nichts mehr zum Rechnen.
  bool wool = ${boxed('wollweiden')}, board = ${boxed('klemmenau')}, book = ${boxed('buecherkuppen')}, plan = ${boxed('vorlaeufig')}, ember = ${boxed('glutwinkel')}, gips = ${boxed('gipsgebirge')}, wood = ${boxed('streichholzwald')};
  // Bei diesen fünf ist die Deckung ein Abstand zur Kante, in Wald und Gips mischt sie sich in den Schnee.
  bool hard = wool || board || book || plan || ember, site = hard || gips || wood, land = site && own.a > 0.02, full = land && own.a > 0.95;
  if (site) stone = 0.0;
  // Abseits der Straße heißt Strich: Weg
  float way = book || ember || gips || wood ? ink.a*(1.0-road) : 0.0;
  Floor deck; deck.inside = 0.0; deck.glow = vec3(0.0); Snow lies; lies.k = 0.0; lies.foot = 0.0; lies.lean = vec2(0.0);
  // Schräg gesehen deckt ein Bildpunkt mehr Boden ab, als die Entfernung sagt.
  float px = max(max(length(gx.xz), length(gy.xz)), foot), far = px/uPx;
  if (land) {
    vec2 p = vWp.xz; float less = 0.83;
    if (wool) deck = knitted(p, gx.xz, gy.xz, far, px, own.a);
    else if (board) { deck = circuit(p, own, ink, on, far, px, clamp(0.5+0.25*boardInset(p), 0.0, 1.0)); less = 0.81; }
    else if (book) {
      vec2 q = p-vec2(${OPEN_BOOK.x.toFixed(2)},${OPEN_BOOK.z.toFixed(2)}); const vec2 r = vec2(${Math.cos(OPEN_BOOK.ry).toFixed(6)},${Math.sin(OPEN_BOOK.ry).toFixed(6)});
      vec2 at = vec2(q.x*r.x-q.y*r.y, q.x*r.y+q.y*r.x)/vec2(${(OPEN_BOOK.w / 2).toFixed(2)},${(OPEN_BOOK.d / 2).toFixed(2)});
      // Unter der Seite braucht es kein Leinen.
      if (max(abs(at.x), abs(at.y)) > 0.98) deck = linen(p, gx.xz, gy.xz, far, px, own.a); else { deck.inside = 1.0; deck.low = 0.5; deck.lean = vec2(0.0); deck.tone = vec3(0.888,0.776,0.539); }
      page(deck, p, at, gx.xz, gy.xz, far, px); less = 0.86;
    }
    else if (plan) { deck = draft(p, far, px, own.a); less = 0.88; }
    else if (ember) { deck = slag(p, far, px, own.a); less = 0.86; }
    else if (gips) deck = plaster(p, own, far, px);
    else deck = litter(p, own, far, px);
    if (way > 0.2) footway(deck, p, way, own.rgb/max(own.a,0.01), far, px);
    if (book) ribbon(deck, p, on.g, ink.g, far);
    // Wo es heiß ist, bleibt nichts liegen.
    if (hard && deck.low > -0.8) {
      lies = settled(p, deck.low, less, dist);
      // Dicht hinter der Kante bleibt der Belag frei, sonst verlöre sie sich im Weiß
      lies.k *= smoothstep(0.62, 0.98, own.a);
    }
  }
  // Was hier nicht liegt oder schon ausgeblendet ist, wird auch nicht gerechnet. Zu sehen ist davon nichts.
  bool drifts = !full || lies.k > 0.0 || road > 0.0 || (wool && ink.a > 0.05), mixed = drifts || gravel > 0.0;
  float n1 = mixed ? vnoise(vWp.xz*0.35) : 0.5, n2 = mixed ? vnoise(vWp.xz*2.3) : 0.5;
  float n3 = mixed && (fine > 0.0 || road > 0.0 || stone > 0.0 || gravel > 0.0) ? vnoise(vWp.xz*9.0) : 0.5;
  // Wiese unter Schnee
  // Fels steht an, wo es steil ist. Schnee hält sich auf dem, was am Fels selbst nach oben zeigt, darum ist seine Kante scharf.
  float steep = 0.0; vec3 rock = vec3(0.4), rockN = wn;
  if (wn.y < 0.86 && !full && !wood) {
    vec3 on3 = vec3(seen(2.6,dist), seen(0.8,dist), seen(0.24,dist));
    float e = max(0.012, foot*1.2), hollow = n1*0.45 + vnoise3(vWp*0.9+13.0)*0.35 + n2*0.20;
    float bald = 0.53 - wn.y + (0.5-hollow)*0.95 - uCover*0.05 - 0.16*smoothstep(0.78,0.86,wn.y);
    // Tiefer unter Schnee bringt auch der steilste Buckel keinen Fels mehr hervor.
    if (bald > -0.3) {
      float open = smoothstep(0.0,0.14,bald), h0 = rockRise(vWp, on3, open);
      vec3 a = normalize(cross(wn, vec3(0.31,0.0,0.95))), b = cross(wn, a);
      vec2 g = vec2(rockRise(vWp+a*e, on3, open), rockRise(vWp+b*e, on3, open)) - h0;
      rockN = normalize(wn - (a*g.x + b*g.y)/e*0.8);
      bald += (wn.y-rockN.y)*0.24;
      float soft = 0.02 + min(foot*1.5, 0.10);
      steep = smoothstep(-soft, soft, bald);
      float t = rockBed(vWp), bed = vnoise(vec2(t*0.9,3.0))*0.6 + vnoise(vec2(t*3.1,19.0))*0.4;
      rock = mix(vec3(0.25,0.235,0.24), vec3(0.53,0.505,0.48), smoothstep(0.2,0.8,bed));
      rock = mix(rock, vec3(0.50,0.41,0.34), smoothstep(0.55,0.85,vnoise(vec2(t*0.45+40.0,vWp.x*0.05)))*0.4);
      rock *= 0.86 + 0.28*vnoise3(vWp*3.1) + 0.24*(vnoise3(vWp*13.0)-0.5)*on3.z;
      // Klüfte liegen tief und sind dunkel, unter der Schneekante liegt ihr Schatten
      rock *= mix(0.62, 1.12, smoothstep(-0.75,0.15,h0));
      rock *= 1.0 - 0.45*(1.0-smoothstep(0.0,0.16,bald))*on3.x;
    }
  }
  // Verwehungen: vom Wind quer gezogene Wellen in vier Größen. Jede verschwindet, bevor sie flimmern kann.
  vec2 wd = vec2(vWp.x*0.94+vWp.z*0.34, vWp.z*0.94-vWp.x*0.34); vec2 bend = vec2(0.0, (n1-0.5)*1.6);
  vec3 w1 = vec3(0.6,0.0,0.0), w2 = vec3(0.0), w3 = w2, w4 = w2;
  if (drifts) w1 = vnoised(wd*vec2(0.026,0.060));
  float s2 = drifts ? seen(9.0,dist) : 0.0, s3 = drifts ? seen(2.4,dist) : 0.0, s4 = drifts ? seen(0.55,dist) : 0.0;
  if (s2 > 0.0) w2 = vnoised(wd*vec2(0.085,0.21)+bend*0.3);
  if (s3 > 0.0) w3 = vnoised(wd*vec2(0.30,0.85)+bend);
  if (s4 > 0.0) w4 = vnoised(wd*vec2(1.5,3.6)+bend*2.0);
  vec2 slope = w1.yz*vec2(0.026,0.060)*2.3 + w2.yz*vec2(0.085,0.21)*0.85*s2 + w3.yz*vec2(0.30,0.85)*0.17*s3 + w4.yz*vec2(1.5,3.6)*0.022*s4;
  slope = vec2(slope.x*0.94-slope.y*0.34, slope.x*0.34+slope.y*0.94);
  float crest = w1.x*0.42 + w2.x*0.34*s2 + 0.17*(1.0-s2) + w3.x*0.24*s3 + 0.12*(1.0-s3);
  // Kämme warmweiß, Mulden bläulich: Schnee hat Farbe, auch ohne Schatten
  vec3 snowC = mix(vec3(0.70,0.785,0.93), vec3(0.96,0.95,0.93), smoothstep(0.22,0.78,crest)) * (0.97+0.05*n3*fine);
  vec3 grass = mix(vec3(0.20,0.24,0.13), vec3(0.34,0.31,0.18), n2);
  float bare = smoothstep(0.80-uCover*0.02, 0.93, n1*0.62+n2*0.38 + (0.45-uCover)*0.42)*smoothstep(0.70,0.88,wn.y);
  vec3 base = mix(snowC, grass, bare*0.8);
  base = mix(base, rock, steep);
  // Spuren und Halme im freien Schnee
  vec4 fresh = full || wool || board ? vec4(0.0) : meadow(vWp.xz, far, px)*(1.0-steep);
  base = mix(base*mix(vec3(1.0), vec3(0.72,0.79,0.90), fresh.x), vec3(0.36,0.29,0.17), fresh.w*0.85);
  if (land) {
    // Vor der Kante liegt ihr Schatten im Schnee, auf dem Belag liegt Schnee in runden Flecken.
    if (hard) base *= 1.0 - (ember ? 0.12 : 0.38)*smoothstep(0.28, 0.50, own.a)*(1.0-deck.inside);
    vec3 tone = mix(deck.tone*(1.0-0.30*lies.foot), snowC, lies.k*0.96);
    if (wool) {
      // Zugefrorener Bach zwischen verschneiten Ufern
      float ice = on.a*(1.0-road), bank = smoothstep(0.05,0.30,ink.a)*(1.0-ice)*(1.0-road);
      vec3 iceC = mix(vec3(0.34,0.56,0.64), vec3(0.62,0.78,0.82), smoothstep(0.3,0.75,n1*0.6+n2*0.4));
      iceC = mix(iceC, vec3(0.86,0.92,0.95), smoothstep(0.035,0.0,abs(vnoise(vWp.xz*0.55+n2*0.6)-0.5))*0.6*seen(0.3,dist));
      iceC = mix(iceC, snowC, smoothstep(0.98,0.70,ink.a)*0.75);
      tone = mix(mix(tone, snowC, bank), iceC, ice);
      deck.lean *= 1.0-max(ice,bank); lies.k = max(lies.k*(1.0-ice), bank); lies.lean *= (1.0-ice)*(1.0-bank); deck.inside = max(deck.inside, ice);
    }
    base = mix(base, tone, deck.inside);
    totalEmissiveRadiance += deck.glow*deck.inside*(1.0-lies.k)*(1.0-road)*(1.0-gravel);
  } else base = mix(base, own.rgb/max(own.a,0.01)*(0.92+0.16*n2), own.a*(1.0-0.10*uCover*smoothstep(0.45,0.8,n2)));
  // Kies
  base = mix(base, mix(vec3(0.40,0.37,0.34), vec3(0.58,0.55,0.51), n3)*0.9, gravel*(0.82-0.55*uCover*smoothstep(0.3,0.7,n2)));
  // Pflaster
  vec2 dome = vec2(0.0);
  if (stone > 0.0) {
    vec2 q = vWp.xz*vec2(1.9,2.6); q.x += 0.5*mod(floor(q.y),2.0);
    vec2 qf = abs(fract(q)-0.5); float joint = smoothstep(0.38,0.47,max(qf.x,qf.y))*fine;
    vec3 stoneC = mix(vec3(0.36,0.34,0.345), vec3(0.58,0.54,0.50), mix(0.5,h21(floor(q)),seen(0.7,dist)))*(1.0-joint*0.5);
    dome = (fract(q)-0.5)*vec2(1.9,2.6)*0.16*seen(0.3,dist);
    stoneC = mix(stoneC, snowC, smoothstep(0.50,0.78, uCover*0.95 + (n2-0.5)*0.9 + (n3-0.5)*0.30 + joint*0.14)*0.88);
    base = mix(base, stoneC, stone);
  }
  // Straße: Asphalt mit Splitt, Flicken und gefrorenen Rissen, zum Bordstein hin Schneerand
  float onRoad = 0.0, rs = texture2D(uRoadSnow, muv).r;
  if (road > 0.0) {
    vec2 pc = floor(vWp.xz*vec2(0.21,0.17)+3.0); float patchy = step(0.86,h21(pc))*seen(1.5,dist), split = seen(0.12,dist), cracks = seen(0.25,dist);
    float grit = split > 0.0 ? vnoise(vWp.xz*15.0)*0.6+vnoise(vWp.xz*29.0)*0.4 : 0.5, crackR = cracks > 0.0 ? abs(vnoise(vWp.xz*0.9+n2*0.35)-0.5) : 0.5;
    vec3 roadC = vec3(0.125,0.128,0.142)*(0.92+0.16*n1)*(1.0-0.20*patchy)*(1.0+(grit-0.5)*0.75*split+(n3-0.5)*0.12*fine);
    roadC = mix(roadC, vec3(0.045,0.05,0.06), smoothstep(0.014,0.004,crackR)*0.6*cracks);
    roadC = mix(roadC, vec3(0.80,0.78,0.72), mark*0.9);
    float bank = (1.0-smoothstep(0.52,0.86,ink.r + (n2-0.5)*0.34))*smoothstep(0.1,0.5,uCover);
    onRoad = max(smoothstep(0.10,0.62, rs + (vnoise(vWp.xz*1.1)*0.6+n3*0.4-0.5)*0.16*step(0.02,rs))*0.96, bank*0.72);
    roadC = mix(roadC, snowC*mix(vec3(0.80,0.79,0.78),vec3(0.97),smoothstep(0.2,0.7,rs)), onRoad);
    base = mix(base, roadC, road);
  }
  // Bordstein
  float curb = smoothstep(0.36,0.47,ink.r)*(1.0-smoothstep(0.50,0.56,ink.r))*smoothstep(0.3,0.6,ink.g)*seen(0.3,dist)*(site ? 0.0 : 1.0);
  base *= 1.0 - curb*0.28;
  // Glitzer: feine Kristalle nahe der Kamera, nur auf Schnee, nicht auf Asche, Platine oder Bauplan
  if (own.a < 1.0 || lies.k > 0.0) base += sparkle(vWp.xz, cameraPosition, dist)*(0.35+uRich*1.05)*(1.0-road)*(1.0-stone)*(1.0-steep)*(1.0-bare)*max(1.0-(land ? deck.inside : own.a), lies.k);
  float powder = (1.0-steep)*(1.0-bare)*max((1.0-road)*(1.0-stone*0.75), road*onRoad*0.5)*(1.0-gravel*0.6)*smoothstep(0.35,0.7,wn.y);
  if (land) {
    powder *= mix(1.0, lies.k, deck.inside); steep *= 1.0-deck.inside;
    wn = normalize(wn - uRich*vec3(deck.lean.x*(1.0-0.9*lies.k)-lies.lean.x, 0.0, deck.lean.y*(1.0-0.9*lies.k)-lies.lean.y)*deck.inside*(1.0-road)*(1.0-gravel)*wn.y);
  }
  slope += fresh.yz;
  wn = normalize(wn - uRich*vec3(slope.x, 0.0, slope.y)*powder*wn.y + vec3(dome.x,0.0,dome.y)*stone*(1.0-0.6*uCover));
  wn = normalize(mix(wn, rockN, steep*uRich));
  // Verdeckung kühl statt grau: Im Schatten bleibt der Himmel übrig.
  diffuseColor.rgb = base * mix(vec3(0.44,0.49,0.60), vec3(1.0), ao);
`;

export type Ground = { group: THREE.Group; terrain: Terrain };
/** `cut` ist GLSL, das Gelände an Schnittkanten ausspart (`edgeCut` in table/edges.ts). Die Kanten selbst baut `buildEdges`. */
export function buildGround(cut: string): Ground {
  const group = new THREE.Group();
  const terrain = new Terrain(cut + FRAG_GROUND, `uniform sampler2D uInk, uInkNear, uTint, uTintNear, uShade, uRoadSnow;${HEAD_ROCK}${HEAD_LAND}`, floorUniforms());
  group.add(terrain.group, water());
  return { group, terrain };
}

/** Etwas Großes unter dem Eis: Ort x/z und Richtung, dazu `deep`, sein Leuchten. Setzt `regions/stadt/see`. */
export const whale = { value: new THREE.Vector4(0, 0, 0, 0) };

/** Offenes Wasser im Bach. Das Eis baut `regions/stadt/see`. */
function water(): THREE.Group {
  const group = new THREE.Group();
  const common = {
    vertexShader: 'varying vec3 vWp; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vWp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  };
  const rp: number[] = [], ri: number[] = [];
  const o = pose();
  for (let i = 0; i <= 40; i++) {
    river.at((i / 40) * river.len, o);
    for (const s of [-1, 1]) rp.push(o.x - o.dz * 2.1 * s, -0.46, o.z + o.dx * 2.1 * s);
    if (i) ri.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setIndex(ri);
  group.add(
    new THREE.Mesh(
      rg,
      new THREE.ShaderMaterial({
        uniforms: U, side: THREE.DoubleSide, ...common,
        fragmentShader: `${GLSL_COMMON} varying vec3 vWp;
        void main(){ vec2 p=vWp.xz; vec3 V=normalize(cameraPosition-vWp);
          float n = vnoise(vec2(p.x*2.2, p.y*0.9-uTime*1.5)) , m=vnoise(vec2(p.x*4.0,p.y*2.0-uTime*2.2));
          vec3 c = mix(vec3(0.05,0.14,0.18), vec3(0.15,0.30,0.36), n);
          c += smoothstep(0.72,0.9,n*0.6+m*0.4)*0.35;
          vec3 light = vec3(0.95,0.92,0.86)*uDay + vec3(0.06,0.08,0.13);
          c = c*light + lightAt(p)*(0.10+0.25*step(0.62,m)) + pow(1.0-clamp(V.y,0.0,1.0),3.0)*vec3(0.2,0.25,0.3)*uDay;
          gl_FragColor = vec4(applyMist(c,vWp,cameraPosition),1.0); }`,
      }),
    ),
  );
  return group;
}
export const deep = { value: 0 };
