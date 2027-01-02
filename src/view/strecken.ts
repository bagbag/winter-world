import * as THREE from 'three';
import type { Strecke } from './fein.ts';

/** Mehrere Stücke eines Netzes. Was aneinandergrenzt, wird eins. Lücken mitzuzeichnen lohnt nicht: Bei 300 Ecken sparte es über der Stadt 15 von 303 Stücken, mehr zeigt Kleinkram, der fehlen soll. */
export class Strecken {
  starts = new Int32Array(8);
  counts = new Int32Array(8);
  n = 0;
  private ende = -1;
  /** `bytes`: Breite einer Nummer in der Liste der Dreiecke */
  readonly bytes: number;
  constructor(bytes: number) {
    this.bytes = bytes;
  }
  leere(): void {
    this.n = 0;
    this.ende = -1;
  }
  /** Stücke kommen am besten in der Reihenfolge, in der sie im Netz liegen. */
  nimmt({ ab, bis }: Strecke): void {
    if (bis <= ab) return;
    const k = this.n - 1, lücke = ab - this.ende;
    // Ein Stück beginnt manchmal ein Dreieck früher, siehe `nimm` in zellen.ts.
    if (k >= 0 && (lücke === 0 || lücke === -3)) this.counts[k]! += bis - this.ende;
    else {
      if (this.n === this.starts.length) {
        const [s, c] = [this.starts, this.counts];
        this.starts = new Int32Array(this.n * 2);
        this.counts = new Int32Array(this.n * 2);
        this.starts.set(s);
        this.counts.set(c);
      }
      this.starts[this.n] = ab * this.bytes;
      this.counts[this.n++] = bis - ab;
    }
    this.ende = bis;
  }
}

const LAGE = new THREE.DataTexture(new Float32Array(new THREE.Matrix4().elements), 4, 1, THREE.RGBAFormat, THREE.FloatType);
/** Nur Nullen: Jedes Stück hat die eine Lage. Mehr als 4096 Stücke hat kein Netz. */
const NUMMERN = new THREE.DataTexture(new Uint32Array(64 * 64), 64, 64, THREE.RedIntegerFormat, THREE.UnsignedIntType);
LAGE.needsUpdate = NUMMERN.needsUpdate = true;

/**
 * Netz, von dem ein Aufruf mehrere Stücke zeichnet. three kann das nur für `BatchedMesh` und fragt allein nach diesen Feldern.
 * Jedes Stück steht, wo das Netz steht. Materialien, die auch echte Sammelnetze zeichnen, lesen das aus den beiden kleinen Texturen; die der Kacheln sparen sich das mit `ohneLagen`.
 */
export class Streckennetz extends THREE.Mesh {
  readonly isBatchedMesh = true;
  /** Zwischen den Bildern steht hier ein einzelnes Dreieck: Damit nimmt `Engine` den Shader in Betrieb. */
  _multiDrawStarts = new Int32Array(1);
  _multiDrawCounts = new Int32Array([3]);
  _multiDrawCount = 1;
  readonly _matricesTexture = LAGE;
  readonly _indirectTexture = NUMMERN;
  readonly _colorsTexture = null;
  /** War es schon einmal im Bild oder im Schatten? Dann liegt es ganz auf der Grafikkarte und darf in einen `Streckenzug`. */
  oben = false;
  zeige({ starts, counts, n }: Pick<Strecken, 'starts' | 'counts' | 'n'>): void {
    this._multiDrawStarts = starts;
    this._multiDrawCounts = counts;
    this._multiDrawCount = n;
  }
  /** Was das Bild und was der Schatten davon braucht */
  teile(bild: Strecken, schatten: Strecken): void {
    this.onBeforeRender = () => this.zeige(bild);
    this.onBeforeShadow = () => this.zeige(schatten);
    this.onAfterRender = this.onAfterShadow = (gl) => {
      this.zeige(EIN);
      this.oben ||= mehrfach(gl) !== null;
    };
  }
}
const EIN = { starts: new Int32Array(1), counts: new Int32Array([3]), n: 1 };
export type Wagen = { readonly mesh: Streckennetz; readonly bild: Strecken; readonly schatten: Strecken };
/**
 * Zeichnet viele Streckennetze desselben Materials hintereinander, als wären sie eines. three prüft und stellt für jedes einzelne Netz rund hundert Dinge neu ein, die hier alle gleich sind:
 * Material, Lage, Licht, Schatten. Verschieden sind nur die Ecken. Darum stellt three einmal für dieses leere Netz alles ein, und danach folgen nur noch die Ecken der übrigen.
 * Wie die Ecken eines Netzes zum Shader kommen, legt weiter three fest: Beim ersten Mal zeichnet es selbst, danach gilt, was es dafür angelegt hat (`WebGLVertexArrayObject`).
 * Die Reihenfolge bleibt die der Liste. Ein Netz darf erst mit, wenn es `oben` ist.
 */
export class Streckenzug extends Streckennetz {
  imBild: readonly Wagen[] = [];
  imSchatten: readonly Wagen[] = [];
  private readonly ecken = new WeakMap<WebGLProgram, WeakMap<Streckennetz, WebGLVertexArrayObject>>();
  /** Läuft gerade ein gewöhnlicher Durchgang? `Engine` nimmt beim Aufwärmen `onBeforeRender` weg und will nur das eine Dreieck. */
  private dran = false;
  private viele: WEBGL_multi_draw | null = null;

  /** `wie`: Form, die dieselben Werte je Ecke hat wie alle übrigen */
  constructor(wie: THREE.BufferGeometry, material: THREE.Material) {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(wie.attributes)) g.setAttribute(name, new THREE.BufferAttribute(new (a.array.constructor as Float32ArrayConstructor)(3 * a.itemSize), a.itemSize, a.normalized));
    super(g.setIndex([0, 1, 2]), material);
    this.receiveShadow = true;
    this.onBeforeRender = this.onBeforeShadow = () => void (this.dran = true);
    this.onAfterRender = (gl, szene, kamera, _, m) => this.fahre(gl, this.imBild, 'bild', szene, kamera, m);
    this.onAfterShadow = (gl, _, __, licht, ___, m) => this.fahre(gl, this.imSchatten, 'schatten', null, licht, m);
  }
  private fahre(gl: THREE.WebGLRenderer, liste: readonly Wagen[], welche: 'bild' | 'schatten', szene: THREE.Scene | null, kamera: THREE.Camera, material: THREE.Material): void {
    if (!this.dran) return;
    this.dran = false;
    const c = gl.getContext() as WebGL2RenderingContext, viele = (this.viele ??= mehrfach(gl)!), programm = c.getParameter(c.CURRENT_PROGRAM) as WebGLProgram | null;
    // Die Grafik ist weg, das Ereignis dazu steht noch aus.
    if (!programm) return;
    let bekannt = this.ecken.get(programm);
    if (!bekannt) this.ecken.set(programm, (bekannt = new WeakMap()));
    // three merkt sich, welche Ecken es zuletzt gewählt hat. Genau die müssen gelten, sobald es wieder an der Reihe ist.
    let zuletzt = c.getParameter(c.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject;
    for (const wagen of liste) {
      const netz = wagen.mesh, strecken = wagen[welche], ecken = bekannt.get(netz);
      if (ecken) {
        const { starts, counts, n, bytes } = strecken;
        let summe = 0;
        for (let i = 0; i < n; i++) summe += counts[i]!;
        c.bindVertexArray(ecken);
        viele.multiDrawElementsWEBGL(c.TRIANGLES, counts, 0, bytes === 4 ? c.UNSIGNED_INT : c.UNSIGNED_SHORT, starts, 0, n);
        gl.info.update(summe, c.TRIANGLES, 1);
        continue;
      }
      c.bindVertexArray(zuletzt);
      // Die Lage setzt three erst in seinem Durchgang. `renderBufferDirect` nähme die alte des Netzes, und alle Wagen danach erbten sie.
      netz.modelViewMatrix.copy(this.modelViewMatrix);
      netz.normalMatrix.copy(this.normalMatrix);
      netz.zeige(strecken);
      // Die Typen von three verlangen eine Szene, der Schatten hat auch dort keine.
      gl.renderBufferDirect(kamera, szene as THREE.Scene, netz.geometry, material, netz, null as never);
      netz.zeige(EIN);
      bekannt.set(netz, (zuletzt = c.getParameter(c.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject));
    }
    c.bindVertexArray(zuletzt);
  }
}
/** Mehrere Strecken mit einem Aufruf. Fehlt das im Browser, zeichnet three jedes Netz einzeln. */
export const mehrfach = (gl: THREE.WebGLRenderer): WEBGL_multi_draw | null => gl.getContext().getExtension('WEBGL_multi_draw') as WEBGL_multi_draw | null;
/** Nimmt aus einem Shader von three heraus, dass jedes Stück eine eigene Lage hat. */
export const ohneLagen = (vertexShader: string): string => {
  const neu = vertexShader.replace('#include <batching_pars_vertex>', '').replace('#include <batching_vertex>', '#ifdef USE_BATCHING\nmat4 batchingMatrix = mat4(1.0);\n#endif');
  if (!/batchingMatrix = mat4/.test(neu) || neu.includes('batching_pars_vertex')) throw new Error('Shader von three hat sich geändert, siehe strecken.ts');
  return neu;
};
/** Tiefe eines Streckennetzes für die Schattenkarten */
export function streckenTiefe(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => void (s.vertexShader = ohneLagen(s.vertexShader));
  m.customProgramCacheKey = () => 'strecken';
  return m;
}
