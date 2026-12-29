import * as THREE from 'three';
import type { Source, Strahl } from '../../../view/cabin/types.ts';
import { Geo } from '../../../view/geo.ts';
import { matMoving } from '../../../view/material.ts';
import { schau, type Bühne } from '../../../view/mittendrin/quelle.ts';
import { Sternbild, sterne } from '../../../view/sternbild/index.ts';
import { AUGE, FIGUREN, LEBT, STERNE, amRohr, auge, beginne, bild, blinzle, dabei, geblinzelt, leuchte, mond, puste, wolken, type Figur } from '../../../sim/sternbilder.ts';
import { clamp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { V3 } from '../../model.ts';
import { ORT } from './index.ts';
import { F } from './kit.ts';

/*
 * Durchs Fernrohr schauen: Lupe hält ein riesiges Vergrößerungsglas ans Okular, damit zwei zugleich hindurchsehen. Darin steht der Himmel.
 * Das Glas ist ein kleiner Aufbau in der Kuppel, kein Bild über dem Bild: Tipp, Finger und Tastatur zielen wie überall auf Orte in der Welt.
 */
type Aufbau = { readonly auge: V3; readonly glas: V3; readonly r: number; /** Lupes Platz ab der Kuppelmitte */ readonly lupe: readonly [x: number, z: number]; /** Richtung des Griffs, 0: gerade hinunter */ readonly griff: number };
/** Quer steht Lupe links neben dem Glas, hochkant darunter. */
const QUER: Aufbau = { auge: [-0.12, 2.6, 2.2], glas: [0.12, 2.57, 0.92], r: 0.64, lupe: [-0.93, 0.7], griff: -0.75 };
const HOCHKANT: Aufbau = { auge: [0, 2.62, 2.25], glas: [0, 2.98, 0.75], r: 0.385, lupe: [-0.2, 0.98], griff: 0.32 };
/** So groß steht die Zeichnung im Glas. Der Rand liegt bei 1,16 ihrer Maße. */
const IM_GLAS = 1 / 1.16;
let aufbau = QUER;

/** Was im Glas steht, außer der Zeichnung: Nachthimmel mit Milchstraße und Keksmond, davor vielleicht Wolken, und zuletzt das Große Auge. */
const himmel = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { uZeit: { value: 0 }, uMond: { value: 0.5 }, uMondort: { value: new THREE.Vector2() }, uWolken: { value: 0 }, uPust: { value: 0 }, uSchwenk: { value: 0 }, uAuge: { value: 0 }, uLid: { value: 1 }, uBlick: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform float uZeit,uMond,uWolken,uPust,uSchwenk,uAuge,uLid; uniform vec2 uBlick,uMondort; varying vec2 vP; float h(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.0),f.x),f.y); }
    float in1(float d){ return 1.0-smoothstep(-0.008,0.008,d); }
    vec3 sterne(vec2 p){ vec3 c=mix(vec3(0.010,0.020,0.075),vec3(0.028,0.040,0.150),smoothstep(-1.0,1.0,p.y));
      // Milchstraße, schräg durchs Bild
      float q=p.x*0.62-p.y*0.78; c+=vec3(0.050,0.045,0.105)*exp(-q*q*7.0)*(0.35+0.9*n(p*4.0+3.0));
      for(int i=0;i<2;i++){ float m=7.0+float(i)*8.0; vec2 g=p*m+float(i)*13.7, z=floor(g); float w=h(z); vec2 o=vec2(h(z+1.7),h(z+5.1))*0.7+0.15; float d=length(fract(g)-o);
        c+=mix(vec3(0.55,0.68,1.0),vec3(1.0,0.82,0.6),h(z+9.0))*smoothstep(0.10,0.0,d)*step(0.45,w)*(0.25+0.5*w)*(0.8+0.2*sin(uZeit*1.3+w*60.0)); }
      return c; }
    // Der Mond ist ein Keks. Was ihm zum Vollmond fehlt, hat jemand abgebissen.
    vec3 keks(vec2 p, vec3 c){ vec2 q=(p-uMondort)/0.14; float r=length(q), a=atan(q.y,q.x), voll=1.0-abs(uMond*2.0-1.0), s=uMond<0.5?-1.0:1.0;
      c+=vec3(0.16,0.13,0.07)*exp(-r*r*0.55)*voll;
      vec2 b=q-vec2(s*mix(0.25,2.35,voll),0.0); float ab=length(b)-1.18+0.09*abs(sin(atan(b.y,b.x)*7.0));
      float da=in1((r-1.0-0.035*sin(a*14.0))*0.15)*(1.0-in1(ab*0.15)); vec3 k=mix(vec3(0.92,0.64,0.30),vec3(0.62,0.36,0.13),smoothstep(0.55,1.0,r))*(0.86+0.28*n(q*5.0));
      for(int i=0;i<5;i++){ float t=float(i)*2.4+0.5; k=mix(k,vec3(0.16,0.07,0.03),in1((length(q-vec2(cos(t),sin(t))*(0.25+0.1*float(i)))-0.13)*0.15)); }
      return mix(c,k,da); }
    vec3 auge(vec2 p){ float x2=p.x*p.x, zu=-0.30+0.10*x2, ob=mix(0.56-0.62*x2,zu+0.02,uLid), un=mix(-0.36+0.36*x2,zu,uLid); vec2 q=p-uBlick; float r=length(q), a=atan(q.y,q.x);
      vec3 w=vec3(0.66,0.68,0.72)*(1.0-0.34*smoothstep(0.35,1.0,abs(p.x)));
      float strahl=0.5+0.5*n(vec2(a*9.0+20.0,r*3.0)); vec3 iris=mix(vec3(0.34,0.68,0.92),vec3(0.07,0.27,0.62),smoothstep(0.18,0.43,r))*(0.62+0.62*strahl); iris+=vec3(0.50,0.34,0.08)*smoothstep(0.30,0.20,r);
      w=mix(w,iris,in1(r-0.43)); w*=1.0-0.75*exp(-pow((r-0.435)/0.022,2.0)); w=mix(w,vec3(0.008,0.012,0.03),in1(r-0.235));
      // In der Pupille spiegelt sich die Sternwarte, mit Licht im Spalt.
      vec2 s=q-vec2(0.0,-0.045); float haus=min(max(abs(s.x)-0.075,abs(s.y+0.03)-0.04),max(length(s-vec2(0.0,0.012))-0.082,-s.y+0.012)); w=mix(w,vec3(0.62,0.42,0.13),in1(haus)); w=mix(w,vec3(1.1,0.95,0.6),in1(max(abs(s.x)-0.014,abs(s.y-0.03)-0.055)));
      w+=vec3(1.0)*in1(length(q-vec2(0.13,0.16))-0.062)+vec3(0.45)*in1(length(q+vec2(0.15,0.13))-0.028);
      w*=0.62+0.38*smoothstep(0.0,0.22,ob-p.y);
      // Seine Lider sind Nachthimmel mit goldenem Rand, wie die Lider der Kuppel: So kann es jedem gehören.
      vec3 gold=vec3(0.95,0.66,0.22), haut=mix(vec3(0.045,0.050,0.17),vec3(0.085,0.105,0.32),smoothstep(-0.9,0.9,p.y))+vec3(0.10,0.03,0.09)*exp(-pow(length(p-vec2(0.0,-0.95))/0.42,2.0));
      vec2 g=p*4.6+3.0, z=floor(g); float t=h(z); vec2 o=fract(g)-0.5-(vec2(h(z+1.7),h(z+5.1))-0.5)*0.5; haut+=gold*(exp(-dot(o,o)*150.0)*1.2+exp(-min(abs(o.x),abs(o.y))*60.0-length(o)*9.0)*0.7)*step(0.4,t);
      haut=mix(haut,gold*0.55,exp(-pow((p.y-ob-0.17*(1.0-0.5*uLid))/0.012,2.0))*smoothstep(0.92,0.6,abs(p.x))*0.7);
      float auf=in1(max(p.y-ob,un-p.y)); vec3 c=mix(haut,w,auf);
      // Lidrand und Wimpern, nach außen immer schräger
      c=mix(c,gold,in1(abs(p.y-ob)-0.020)*smoothstep(1.0,0.9,abs(p.x))); c=mix(c,gold*0.7,in1(abs(p.y-un)-0.010)*0.9);
      float hoch=(p.y-ob)*mix(1.0,-1.0,step(0.5,uLid))/0.17, lx=p.x/(1.0+max(hoch,0.0)*0.22), f=abs(fract(lx*7.0)-0.5)/7.0; c=mix(c,gold,in1(f-0.013*(1.0-0.75*hoch))*step(0.0,hoch)*step(hoch,1.0)*step(abs(lx),0.86));
      return c; }
    void main(){ float r=length(vP); vec3 c=vec3(0.0);
      if(uAuge<1.0){ c=sterne(vP+vec2(uSchwenk*3.0,0.0)); if(uSchwenk<=0.0) c=keks(vP,c); }
      if(uWolken>0.0){ float seite=sign(vP.x+0.001); vec2 p=vec2(vP.x-seite*uPust*1.5,vP.y), d=mat2(0.8,0.6,-0.6,0.8)*p; float w=n(p*2.3+vec2(uZeit*0.05,0.0))*0.5+n(d*4.7-vec2(uZeit*0.04,3.0))*0.32+n(p.yx*9.7+2.0)*0.18, rand=smoothstep(0.0,0.35,abs(vP.x)-uPust*1.5+0.4*w*step(0.001,uPust)+step(uPust,0.001));
        c=mix(c,mix(vec3(0.07,0.085,0.15),vec3(0.26,0.29,0.40),smoothstep(0.25,0.75,w)+0.18*vP.y),uWolken*rand*0.97); }
      // Das Rohr schwenkt durchs Dunkle, dann ist das Auge da.
      if(uSchwenk>0.0) c*=1.0-smoothstep(0.45,0.8,uSchwenk);
      if(uAuge>0.0) c=mix(c,auge(vP),uAuge);
      // Glas: zum Rand hin dunkler, oben links ein Schimmer
      c*=1.0-0.75*smoothstep(0.72,1.0,r); c+=vec3(0.10,0.14,0.22)*smoothstep(0.05,0.0,abs(length(vP-vec2(0.10,-0.10))-0.98))*smoothstep(0.2,1.0,dot(vP,vec2(-0.6,0.8)))*0.7;
      gl_FragColor=vec4(c,1.0); }`,
});

/** Wo der Mond niemandem im Weg ist */
const MOND: Readonly<Record<Figur, readonly [x: number, y: number]>> = { katze: [-0.64, 0.5], zug: [-0.08, 0.76], schaf: [-0.66, 0.52] };
/** Auftritt des Großen Auges: Rohr schwenkt, Auge öffnet sich, schaut sich um, blinzelt, zwinkert. Zeiten ab `auge(w)` */
const SCHAU = { schwenk: 1.5, da: 1.7, auf: 2.5, blinzelt: [4.9, 7.4, 7.75] } as const;
const lidschlag = (t: number): number => smooth(0, 0.13, t) * (1 - smooth(0.2, 0.42, t));

/** Glas, Fassung und Griff, dazu die Zeichnung darin. Steht nur, solange jemand am Okular sitzt. */
export class Glas {
  readonly group = new THREE.Group();
  private readonly nacht = himmel();
  private readonly bild = new Sternbild('glas');
  private readonly stiel: THREE.Mesh;
  constructor() {
    const ring = new Geo(), stiel = new Geo();
    ring.snow = stiel.snow = 0;
    // Aus der Nähe und fast bildfüllend: feiner als `Geo.torus`
    for (const [r, dick, z, c] of [[1.035, 0.055, 0, F.messing], [1, 0.024, 0.04, F.messingDunkel]] as const) ring.add(new THREE.TorusGeometry(r, dick, 12, 72).toNonIndexed(), 0, 0, z, 1, 1, 1, c, { stuff: 'metall' });
    stiel.cyl(0.055, 0.07, 0.2, 0, -1.26, 0, F.messing, { stuff: 'metall' }, 14).cyl(0.085, 0.075, 0.75, 0, -1.98, 0, F.rot, { stuff: 'holz' }, 14).ball(0.09, 0, -2, 0, F.messing, { stuff: 'metall' }, 12);
    this.stiel = stiel.mesh(matMoving, false);
    const scheibe = new THREE.Mesh(new THREE.CircleGeometry(1.01, 64), this.nacht);
    this.bild.mesh.position.z = 0.01;
    this.bild.mesh.scale.setScalar(IM_GLAS);
    this.group.add(scheibe, ring.mesh(matMoving, false), this.stiel, this.bild.mesh);
    this.group.visible = false;
  }
  update(w: World, calm: boolean): void {
    this.group.visible = amRohr(w) !== null;
    if (!this.group.visible) return;
    this.group.position.set(...aufbau.glas);
    this.group.scale.setScalar(aufbau.r);
    this.stiel.rotation.z = aufbau.griff;
    const u = this.nacht.uniforms, { figur, an, lebt } = bild(w), a = auge(w), { dicht, seit } = wolken(w), pust = dicht ? 0 : seit;
    u.uZeit!.value = calm ? 0 : w.time;
    u.uMond!.value = mond(w);
    (u.uMondort!.value as THREE.Vector2).set(...MOND[figur]);
    u.uWolken!.value = pust > 1.6 ? 0 : calm ? 1 - smooth(0, 1.2, pust) : 1;
    u.uPust!.value = calm ? 0 : smooth(0, 1.5, pust);
    u.uSchwenk!.value = a < 0 ? 0 : Math.max(1e-3, clamp(a / SCHAU.schwenk) ** 2);
    u.uAuge!.value = smooth(SCHAU.da - 0.3, SCHAU.da, a);
    u.uLid!.value = Math.max(1 - smooth(SCHAU.da + 0.2, SCHAU.auf, a), lidschlag(geblinzelt(w)), ...SCHAU.blinzelt.map((t) => lidschlag(a - t)));
    // Es schaut zu Lupe, dann zur anderen Seite, dann zu dir.
    const zuLupe = calm ? 0 : smooth(2.9, 3.2, a) * (1 - smooth(3.7, 4, a)), weg = calm ? 0 : smooth(3.7, 4, a) * (1 - smooth(4.6, 4.9, a));
    (u.uBlick!.value as THREE.Vector2).set(0.16 * weg - 0.18 * zuLupe, -0.02 - 0.04 * (zuLupe + weg));
    if (a > SCHAU.schwenk || dicht) this.bild.mesh.visible = false;
    else {
      this.bild.zeige(figur, an, lebt, w.time, calm);
      this.bild.mesh.position.x = a < 0 || calm ? 0 : -3 * clamp(a / SCHAU.schwenk) ** 2;
      if (a >= 0 || pust < 1.2) (this.bild.mesh.material.uniforms.uStark!.value as number) = a >= 0 ? 1 - smooth(0.2, 0.7, a) : smooth(0.4, 1.2, pust);
    }
  }
}

/** Blick auf ein einzelnes Bild am Himmel, von der Stadt aus, und zuletzt auf alle drei. Wo sie stehen, sagt `HIMMEL` in view/sky.ts. */
const EINES = { y: 26, z: -40, yaw: 0, pitch: 0.08, dist: 390 } as const, MITTE: Readonly<Record<Figur, number>> = { katze: -66, zug: 0, schaf: 70 };
const ALLE = { x: 1, y: 2, z: -40, yaw: 0, pitch: 0.055, dist: 390 } as const;
/** Weiter weg geht die Kamera hochkant nicht, darum liegt ihr Blickpunkt weiter vorn: Sonst fehlten Schwanz und Nase am Rand. */
const ALLE_HOCH = { ...ALLE, z: 50, pitch: 0.46, dist: 565 } as const;
/** So lange sieht man das neue Bild dort, bevor es am Glas weitergeht. Ein Tipp kürzt ab. */
const SCHAUT = 4.4;
/** Schleier: so lange geht er zu oder auf. Ganz zu bleibt er etwas länger, gesprungen wird nur dahinter. */
const ZU = 0.5, DUNKEL = 0.12, TRÜB = 0.3;
const DA: Readonly<Record<Figur, { readonly fertig: string; readonly oben: string }>> = {
  katze: { fertig: 'Eine Katze! Schau, sie wacht auf.', oben: 'Da steht deine Katze! Gleich geht es weiter.' },
  zug: { fertig: 'Ein Zug! Gleich tutet er.', oben: 'Da steht dein Zug! Gleich geht es weiter.' },
  schaf: { fertig: 'Ein Schaf! Was kitzelt da?', oben: '' },
};

export function amOkularSitzen(b: Bühne): Source {
  /** Seit wann dieses Bild im Glas steht und der Blick zum Himmel dauert: Danach geht der Schleier auf, auch wenn ein Bild lange braucht. */
  let ab: number | null = null, hinauf: number | null = null;
  /** Um so viel kürzer wird der Blick zum Himmel. */
  let kürzer = 0;
  return (w, out) => {
    if (ab === null) {
      beginne(w);
      ab = w.time - 9;
    }
    aufbau = b.hoch() ? HOCHKANT : QUER;
    dabei(w, aufbau.lupe);
    const { figur, an, lebt } = bild(w), dort = { ...EINES, x: MITTE[figur] }, letztes = figur === FIGUREN.at(-1), schluss = LEBT + (letztes ? AUGE : 0);
    const [x, y, z] = ORT, { auge: a, glas, r } = aufbau, fort = lebt > schluss + ZU + DUNKEL;
    out.after = { ...(b.hoch() ? ALLE_HOCH : ALLE), still: true };
    if (fort && letztes) return null;
    if (fort) {
      const oben = w.time - (hinauf ??= w.time);
      // Ein Blick zum Himmel: Da steht, was man gerade getippt hat.
      const { dist, pitch } = dort, rest = SCHAUT - oben - kürzer;
      schau(out, dort.x, dort.y + dist * Math.sin(pitch), dort.z + dist * Math.cos(pitch), dort.x, dort.y, dort.z);
      out.frei = { x: dort.x, y: dort.y, z: dort.z };
      out.look = { side: 0.3, up: 0.15, down: 0.15 };
      out.veil = Math.max(1 - smooth(DUNKEL, DUNKEL + ZU, oben), 1 - smooth(DUNKEL, DUNKEL + ZU, rest));
      if (rest <= 0) {
        beginne(w);
        [ab, hinauf, kürzer] = [w.time, null, 0];
      }
      if (out.veil > TRÜB) return out;
      out.rat = DA[figur].oben;
      out.tipp = () => {
        kürzer = Math.max(kürzer, SCHAUT - oben - ZU - DUNKEL);
        return { ok: true, when: 'sofort' };
      };
      return out;
    }
    schau(out, x + a[0], y + a[1], z + a[2], x + a[0], y + a[1], z);
    out.look = { side: 0.35, up: 0.2, down: 0.2 };
    out.veil = Math.max(smooth(schluss, schluss + ZU, lebt), 1 - smooth(DUNKEL, DUNKEL + ZU, w.time - ab));
    if (lebt >= LEBT + SCHAU.auf && letztes && lebt < schluss) {
      out.rat = 'Das Große Auge! Das bist ja du.';
      out.tipp = () => {
        blinzle(w);
        return { ok: true, when: 'sofort', text: 'Es blinzelt dir zu. Lupe winkt.' };
      };
      out.ziel = { x: x + glas[0], y: y + glas[1], z: z + glas[2] };
    }
    // Hinter dem Schleier zündet niemand aus Versehen einen Stern.
    if (lebt >= 0 || out.veil > TRÜB) return out;
    const orte = sterne(figur).map(([u, v]) => ({ x: x + glas[0] + u * r * IM_GLAS, y: y + glas[1] + v * r * IM_GLAS, z: z + glas[2] }));
    if (wolken(w).dicht) {
      out.rat = 'Lauter Wolken! Tipp, dann pusten wir.';
      out.ziel = { x: x + glas[0], y: y + glas[1], z: z + glas[2] };
      out.tipp = () => {
        puste(w);
        return { ok: true, when: 'sofort', text: 'Pffff! Fort sind sie.' };
      };
      return out;
    }
    out.rat = 'Tipp auf einen hellen Stern.';
    out.ziel = orte[an.indexOf(-1)]!;
    // Jeder Tipp zündet den nächsten dunklen Stern. Daneben gibt es nicht.
    out.tipp = (s) => {
      const p = aufGlas(s, z + glas[2]), offen = orte.map((_, i) => i).filter((i) => an[i]! < 0), weit = (i: number): number => Math.hypot(orte[i]!.x - p[0], orte[i]!.y - p[1]);
      const fertig = leuchte(w, offen.reduce((q, c) => (weit(c) < weit(q) ? c : q)));
      return { ok: true, when: 'sofort', text: fertig ? DA[figur].fertig : SAGT[offen.length === 2 ? SAGT.length - 1 : clamp(STERNE[figur] - offen.length, 0, SAGT.length - 2)]! };
    };
    return out;
  };
}
/** Wo ein Tipp die Ebene des Glases trifft */
function aufGlas({ von, hin }: Strahl, z: number): readonly [number, number] {
  const t = (z - von[2]) / (hin[2] || -1e-6);
  return [von[0] + hin[0] * t, von[1] + hin[1] * t];
}
const SAGT = ['Er leuchtet! Such noch einen.', 'Noch einer! Eine Linie wächst.', 'Was wird das wohl?', 'Da ist schon etwas zu sehen.', 'Nur noch einer!'] as const;
