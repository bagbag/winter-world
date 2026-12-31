/**
 * Werkstoffe aus dem Shader: Farbe, Relief und Glanz aus Lage und Normale, ohne Texturen.
 *
 * Für Modelle: `g.stuff = 'mauer'` gilt für alle folgenden Teile, `{ stuff: 'holz' }` für eines.
 * Gemustert wird im Raum des Netzes. Muster haften deshalb auch an fahrenden Dingen, und benachbarte Teile
 * eines Gebäudes laufen ohne Naht durch. Jedes Muster blendet aus, bevor es kleiner als etwa zwei Bildpunkte wird.
 */
export type Stuff = 'lack' | 'holz' | 'bretter' | 'latten' | 'putz' | 'mauer' | 'ziegel' | 'schiefer' | 'metall' | 'stein' | 'quader' | 'bruchstein' | 'stoff' | 'schnee' | 'kristall' | 'wolle' | 'flausch' | 'birne' | 'nadel';
/**
 * `holz` belegt zwei Nummern: 1 liegend, 2 stehend; Geo wählt nach der längsten Kante.
 * `kristall` ist durchscheinend und in kleine Bruchflächen geteilt, jede spiegelt für sich. Funkeln macht erst das Raumlicht.
 * `wolle` sind Locken im Raum, ohne Naht auch auf Kugeln: für große Tiere und Bommeln, eine Locke misst eine halbe Einheit. `flausch` ist dasselbe für kleine Tiere, ein Viertel so groß.
 * `birne` ist ein elektrisches Lämpchen ohne eigene Quelle: ohne Muster, sein `glow` folgt im Raum der nächsten Lampe, nie einer Flamme.
 * `nadel` ist bereiftes Nadelwerk, ohne Muster: Feuer lässt es grün leuchten statt beige.
 */
export const STUFF: Record<Stuff, number> = { lack: 0, holz: 1, putz: 3, mauer: 4, ziegel: 5, schiefer: 6, metall: 7, stein: 8, quader: 9, bruchstein: 10, stoff: 11, schnee: 12, bretter: 13, latten: 14, kristall: 15, wolle: 16, flausch: 17, birne: 18, nadel: 19 };

/** Gemusterte Lage `vSp`, Normale `vSn` (Netzraum); ändert `diffuseColor`, setzt `gloss`, `relief` (Höhe in Einheiten) `rim` (Bildpunkte bis zum nächsten Sprung des Musters)
 * und bei Kristall `spark` (Weltnormale der Bruchfläche, Stärke des Funkelns). */
export const FRAG_STUFF = /* glsl */ `
  float gloss = 0.0, relief = 0.0, rim = 1e3; vec4 spark = vec4(0.0);
#ifdef LEICHT
  // Ein Muster für alle: Platten mit Fuge, je Platte ein eigener Ton. Ohne Rauschen und Relief, was keine Platten hat, bleibt glatt.
  if (vAux.w > 0.5 && vAux.w < ${STUFF.birne}.0 - 0.5) {
    int st = int(vAux.w + 0.5); vec3 sn = normalize(vSn); bool level = abs(sn.y) > 0.86; float v = level ? vSp.z : vSp.y, u = level || abs(sn.z) > abs(sn.x) ? vSp.x : vSp.z;
    if (!level && abs(sn.y) > 0.05) v /= max(sqrt(1.0-sn.y*sn.y), 0.2);
    gloss = st == ${STUFF.metall} ? 0.40 : st == ${STUFF.schiefer} ? 0.2 : st == ${STUFF.kristall} ? 0.35 : st == ${STUFF.ziegel} || st < 3 || st == ${STUFF.bretter} || st == ${STUFF.latten} ? 0.08 : 0.0;
    // Breite, Höhe, Ton je Platte, Dunkel der Fuge. Breite 0: durchgehende Bahnen
    vec4 pl = st == ${STUFF.mauer} ? vec4(0.44,0.165,0.34,0.22) : st == ${STUFF.ziegel} ? vec4(0.24,0.27,0.36,0.30) : st == ${STUFF.schiefer} ? vec4(0.32,0.22,0.36,0.24) : st == ${STUFF.quader} ? vec4(0.92,0.46,0.15,0.34)
      : st == ${STUFF.bruchstein} ? vec4(0.52,0.36,0.42,0.36) : st == ${STUFF.bretter} || st == ${STUFF.latten} ? vec4(0.0,0.30,0.24,0.5) : vec4(0.0);
    if (pl.y > 0.0) {
      if (st == ${STUFF.latten}) v = u;
      float reihe = floor(v/pl.y); vec2 q = vec2(pl.x > 0.0 ? u/pl.x + 0.5*mod(reihe,2.0) : 0.5, v/pl.y), rand = abs(fract(q)-0.5);
      diffuseColor.rgb *= (1.0 + (h21(floor(q))-0.5)*pl.z*seen(pl.y*2.0, vDist))*(1.0 - pl.w*smoothstep(0.40, 0.48, max(pl.x > 0.0 ? rand.x : 0.0, rand.y))*seen(pl.y, vDist));
    }
  }
#else
  if (uRich > 0.5 && vAux.w > 0.5 && vAux.w < ${STUFF.birne}.0 - 0.5) {
    int st = int(vAux.w + 0.5); vec3 c = diffuseColor.rgb, sn = normalize(vSn);
    // Auf Rundungen dreht sich die Normale je Bildpunkt. Dort zählt die nächste Achse, sonst zerrisse das Muster zu Rauschen.
    vec3 bend = fwidth(vSn); bool level = abs(sn.y) > 0.86, curved = bend.x+bend.y+bend.z > 1e-4;
    #ifdef IM_BERG
    // Die Röhre biegt sich so schwach, dass die Schwelle mitten durch eine Wand liefe.
    if (IM_BERG) curved = true;
    #endif
    vec2 turn = vec2(abs(sn.y)-0.86, abs(sn.z)-abs(sn.x)), away = abs(turn)/max(fwidth(turn), vec2(1e-6));
    if (curved) rim = level ? away.x : min(away.x, away.y);
    vec2 along = level ? vec2(1.0,0.0) : curved ? (turn.y > 0.0 ? vec2(1.0,0.0) : vec2(0.0,1.0)) : normalize(vec2(sn.z,-sn.x)+1e-5);
    // u läuft waagerecht über die Fläche, v an ihr hinauf; auf Dachschrägen also in Dachlänge gemessen
    float rise = curved ? 1.0 : 1.0/max(sqrt(1.0-sn.y*sn.y), 0.2), u = dot(vSp.xz, along), v = level ? vSp.z : vSp.y*rise;
    if (st == 1 || st == 2 || st == 13 || st == 14) {
      vec2 p = st == 1 || st == 13 ? vec2(u,v) : vec2(v,u);
      bool plank = st > 2; float bw = plank ? 0.30 : 0.62, b = floor(p.y/bw), id = h21(vec2(b, 7.0));
      // Fasern und Fugen sind quer zum Brett schmal. Schräg gesehen deckt ein Bildpunkt dort mehr ab, als die Entfernung sagt; sonst zerfielen sie in dunkle Striche.
      vec3 across = st == 2 || st == 14 ? vec3(along.x, 0.0, along.y) : level ? vec3(0.0,0.0,1.0) : vec3(0.0,rise,0.0);
      float far = max(vDist, length(vec2(dot(dFdx(vSp),across), dot(dFdy(vSp),across)))/uPx);
      float near = seen(0.11, far), g = vnoise(vec2(p.x*0.9 + id*37.0, p.y*17.0 + 1.6*vnoise(vec2(p.x*0.7+id*9.0, p.y*2.0))));
      c *= (plank ? 1.0 + (id-0.5)*0.24*seen(0.6, far) : 1.0) * (1.0 + (g-0.5)*0.42*near);
      relief = g*0.004*near;
      if (plank) { float e = abs(fract(p.y/bw)-0.5), s = seen(0.12, far), slot = smoothstep(0.42,0.49,e); c *= 1.0-0.5*slot*s; relief -= slot*0.022*seen(0.055, far); }
      // Ganzes Holz hat keine Fuge, die den Wechsel der Maserung verdeckt.
      else rim = min(rim, (0.5-abs(fract(p.y/bw)-0.5))/max(fwidth(p.y/bw), 1e-6));
      gloss = 0.08;
    } else if (st == 3) {
      float big = vnoise(vec2(u,v)*0.55), mid = vnoise(vec2(u,v)*3.1+7.0), near = seen(0.13, vDist);
      float fine = vnoise(vec2(u,v)*15.0);
      c *= 0.93 + 0.10*big + 0.05*mid; c = mix(c, c*vec3(0.94,0.95,1.0), smoothstep(0.55,0.9,big));
      c *= 1.0 + (fine-0.5)*0.13*near;
      relief = mid*0.010*seen(0.5, vDist) + fine*0.007*near;
    } else if (st == 4) {
      // Im Tunnel zieht die Wand einen guten Meter neben dem Fahrgast vorbei, dort sind die Ziegel kleiner.
      float klein = 1.0;
      #ifdef IM_BERG
      if (IM_BERG) klein = 1.9;
      #endif
      u *= klein; v *= klein;
      float r = floor(v/0.165); vec2 q = vec2(u/0.44 + 0.5*mod(r,2.0), v/0.165), f = abs(fract(q)-0.5);
      float s = seen(0.15/klein, vDist), id = h21(floor(q)), joint = max(smoothstep(0.445,0.475,f.x), smoothstep(0.36,0.43,f.y));
      c *= 1.0 + (id-0.5)*0.34*seen(0.32/klein, vDist) + (vnoise(vec2(u,v)*0.6)-0.5)*0.12;
      c = mix(c, vec3(0.42,0.375,0.33), joint*0.5*s);
      relief = (-joint*0.020 + id*0.006)*s/klein;
    } else if (st == 5 || st == 6) {
      // Biberschwanz mit rundem, Schiefer mit geradem Ende; jede Reihe liegt auf der unteren auf
      float rh = st == 5 ? 0.27 : 0.22, w = st == 5 ? 0.24 : 0.32, r = floor(v/rh); vec2 q = vec2(u/w + 0.5*mod(r,2.0), v/rh);
      vec2 f = fract(q); float x = f.x-0.5, lip = st == 5 ? 0.30-0.30*sqrt(max(1.0-4.0*x*x*0.96,0.0)) : 0.04;
      bool under = f.y < lip; float s = seen(0.17, vDist);
      vec2 cell = under ? vec2(floor(q.x+0.5)+0.31, r-1.0) : floor(q);
      float id = h21(cell), h = under ? 0.0 : 1.0-0.75*(f.y-lip);
      c *= 1.0 + (id-0.5)*0.36*seen(0.42, vDist) + (vnoise(vec2(u,v)*0.5)-0.5)*0.14;
      c *= 1.0 - s*(under ? 0.40 : 0.24*smoothstep(0.44,0.5,abs(x)));
      relief = h*0.035*s; gloss = st == 5 ? 0.08 : 0.2;
    } else if (st == 7) {
      gloss = 0.40; c *= 0.93 + 0.14*vnoise(vec2(u*2.0, v*2.0)); relief = vnoise(vec2(u*3.0, v*13.0))*0.003*seen(0.15, vDist);
    } else if (st == 8) {
      float a = vnoise(vec2(u,v)*1.7), b = vnoise(vec2(u,v)*8.0), near = seen(0.2, vDist);
      c *= 0.86 + 0.20*a + (b-0.5)*0.20*near; relief = a*0.03*seen(1.0, vDist) + b*0.013*near;
    } else if (st == 9) {
      float r = floor(v/0.46); vec2 q = vec2(u/0.92 + 0.5*mod(r,2.0), v/0.46), f = abs(fract(q)-0.5);
      float s = seen(0.3, vDist), joint = max(smoothstep(0.472,0.492,f.x), smoothstep(0.445,0.482,f.y)), id = h21(floor(q));
      c *= (0.90 + 0.15*id*seen(0.9, vDist) + 0.08*vnoise(vec2(u,v)*2.2)) * (1.0-0.36*joint*s);
      relief = -joint*0.028*s + vnoise(vec2(u,v)*9.0)*0.008*seen(0.2, vDist);
    } else if (st == 10) {
      vec2 p = vec2(u/0.52,v/0.36), ip = floor(p), fp = p-ip; float d1 = 9.0, d2 = 9.0, id = 0.0;
      for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) { vec2 g = vec2(float(i),float(j)), k = ip+g; vec2 o = g + 0.5 + 0.62*(vec2(h21(k),h21(k+19.7))-0.5) - fp; float d = dot(o,o); if (d < d1) { d2 = d1; d1 = d; id = h21(k+5.1); } else d2 = min(d2,d); }
      float s = seen(0.3, vDist), e = smoothstep(0.02,0.20, sqrt(d2)-sqrt(d1));
      c *= mix(1.0, 0.80+0.42*id, seen(0.6, vDist)) * mix(1.0, 0.55+0.45*e, s);
      relief = e*0.055*s + vnoise(vec2(u,v)*8.0)*0.010*seen(0.2, vDist);
    } else if (st == 11) {
      float s = seen(0.09, vDist); vec2 q = vec2(u,v)*24.0; c *= 0.96 + 0.08*vnoise(vec2(u,v)*2.0) + 0.10*(sin(q.x*6.28)*sin(q.y*6.28))*s;
    } else if (st == ${STUFF.kristall}) {
      // Schiefe Spaltebenen durch den Raum schneiden jede Facette in unregelmäßige Stücke, gleich wie sie liegt.
      vec3 cell = mod(floor(mat3(0.80,0.36,-0.48, -0.51,0.83,0.22, 0.42,-0.31,0.85)*vSp/0.12), 64.0); vec2 k = cell.xy + cell.z*vec2(7.31,3.17);
      vec3 h = vec3(h21(k), h21(k+5.3), h21(k+11.7))-0.5, flach = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
      // Schräg gesehen werden die Stücke schmaler als nach der Entfernung allein. Unter wenigen Bildpunkten flimmerten sie.
      float near = seen(0.12, max(vDist, max(length(dFdx(vSp)), length(dFdy(vSp)))/uPx));
      c *= 1.0 + h.x*0.24*near; gloss = 0.35;
      spark = vec4(normalize(inverseTransformDirection(flach, viewMatrix) + h*0.45), near);
    } else if (st == ${STUFF.wolle} || st == ${STUFF.flausch}) {
      // Zwei verschlungene Wellenflächen: Ihre Nulllinien winden sich als Fäden durch den Raum.
      float eng = st == ${STUFF.flausch} ? 4.0 : 1.0; vec3 o = vSp*eng, p = o*5.2 + 1.1*sin(o.yzx*2.3), q = o.zxy*14.0 + 1.3*sin(p);
      // Schräg gesehen rücken die Fäden enger zusammen, als die Entfernung sagt.
      float weit = max(vDist, max(length(dFdx(vSp)), length(dFdy(vSp)))/uPx), s = seen(0.5/eng, weit), fein = seen(0.17/eng, weit), a = abs(dot(sin(p), cos(p.yzx)))*0.8, b = abs(dot(sin(q), cos(q.yzx)))*0.8;
      float locke = 1.0-min(a,1.0), faden = 1.0-min(b,1.0);
      c *= 1.0 + (locke-0.62)*0.30*s + (faden-0.62)*0.16*fein;
      relief = (locke*0.036*seen(0.34/eng, weit) + faden*0.014*fein)/eng; rim = 1e3;
    } else {
      float a = vnoise(vSp.xz*0.9), b = vnoise(vSp.xz*4.0);
      c *= mix(vec3(0.94,0.97,1.03), vec3(1.02,1.01,0.98), a); relief = a*0.10*seen(1.5, vDist) + b*0.018*seen(0.4, vDist);
      c += sparkle(vec2(u,v), cameraPosition, vDist)*1.2*step(0.2,sn.y);
    }
    diffuseColor.rgb = c;
  }
#endif
`;

/** Relief nach Mikkelsen: Höhe zu Normale über Bildpunktableitungen, ohne Tangenten. Braucht `relief`, `rim` und `normal`. */
export const NORMAL_STUFF = /* glsl */ `
#ifndef LEICHT
  { vec2 dh = vec2(dFdx(relief), dFdy(relief)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    // Alle Ableitungen stehen vor der Abfrage: Überspringt sie der Nachbarpunkt, sind sie dahinter unbestimmt und sprenkeln schwarz.
    // Ein Sprung des Musters ist keine Kante, sonst liefe eine gestrichelte Naht über jede Rundung. Die Ableitung greift bis in den Nachbarpunkt.
    if (dot(dh,dh) > 0.0 && rim > 1.5) { vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
      // Kippt höchstens um rund 50 Grad: Kanten im Muster sollen Licht fangen, nicht blitzen.
      vec3 g = sign(det)*(dh.x*r1 + dh.y*r2)/max(abs(det),1e-9); g *= min(1.0, 1.2/max(length(g),1e-5)); normal = normalize(normal - g); } }
#endif
`;
