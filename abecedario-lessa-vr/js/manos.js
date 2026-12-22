// Manos 3D suaves: las dos del usuario y la mano guía. Cada dedo se puede teñir de verde o naranja.
import * as T from '../lib/three.module.min.js';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { NOMBRES, aVista } from './mano.js';
const TINTE = { ok: new T.Color('#35b565'), mal: new T.Color('#ff8a1c') }, GR = ['t', 'i', 'm', 'r', 'p'];
const PRE = { thumb: 0, index: 1, middle: 2, ring: 3, pinky: 4 };

export class Mano3D {
  static async crear(url, manga, piel = '#c98f68') { const g = await new GLTFLoader().loadAsync(url); return new Mano3D(g.scene, manga, piel); }
  constructor(esc, manga, piel) {
    this.o = new T.Group(); let m; esc.traverse(o => { if (o.isSkinnedMesh) m = o; }); this.m = m; m.frustumCulled = false; this.o.add(esc);
    this.h = {}; for (const b of m.skeleton.bones) this.h[b.name] = b; const orden = m.skeleton.bones.map(b => b.name), g = m.geometry, n = g.attributes.position.count, w = new Float32Array(n * 4), w5 = new Float32Array(n);
    for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) { const nm = orden[g.attributes.skinIndex.getComponent(v, k)] || '', i = PRE[nm.split('-')[0]], q = g.attributes.skinWeight.getComponent(v, k); if (i === undefined || /metacarpal/.test(nm)) continue; i < 4 ? w[v * 4 + i] += q : w5[v] += q; }
    g.setAttribute('aD', new T.BufferAttribute(w, 4)); g.setAttribute('aE', new T.BufferAttribute(w5, 1));
    this.u = { uC: { value: GR.map(() => TINTE.ok.clone()) }, uA: { value: [0, 0, 0, 0, 0] } }; const mat = new T.MeshStandardMaterial({ color: piel, roughness: .65 });
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; attribute float aE; uniform vec3 uC[5]; uniform float uA[5]; varying vec4 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat a0=aD.x*uA[0],a1=aD.y*uA[1],a2=aD.z*uA[2],a3=aD.w*uA[3],a4=aE*uA[4]; vT=vec4(uC[0]*a0+uC[1]*a1+uC[2]*a2+uC[3]*a3+uC[4]*a4,a0+a1+a2+a3+a4);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vT;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*(1.-min(1.,vT.a))+vT.rgb;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vT.rgb*.3;'); };
    m.material = mat;
    const c = new T.Group(), tela = new T.Mesh(new T.CylinderGeometry(1, 1.12, .07, 40, 1, true), new T.MeshLambertMaterial({ color: manga, side: T.DoubleSide })), ribete = new T.Mesh(new T.TorusGeometry(1, .09, 10, 40), new T.MeshLambertMaterial({ color: '#f3ead6' }));
    tela.scale.set(.0345, 1, .029); tela.position.y = .015; ribete.rotation.x = Math.PI / 2; ribete.scale.set(.0345, .029, .02); ribete.position.y = .05; c.add(tela, ribete); this.manga = c; this.h.wrist.add(c); this.obj = {};
  }
  ponerManga(p) { this.manga.position.fromArray(p); this.manga.quaternion.fromArray(p, 3); }
  // e: {t:true|false, i:…} o null para quitar el color
  tenir(e, dt) { GR.forEach((k, i) => { const v = e ? .82 : 0; this.u.uA.value[i] += (v - this.u.uA.value[i]) * Math.min(1, dt * 10); if (e) this.u.uC.value[i].lerp(e[k] ? TINTE.ok : TINTE.mal, Math.min(1, dt * 14)); }); }
  huesos(lista) { NOMBRES.forEach((n, i) => { const b = this.h[n], q = lista[i]; b.position.set(q[0], q[1], q[2]); b.quaternion.set(q[3], q[4], q[5], q[6]); }); }
}

// Lee las manos del visor en cada cuadro.
export class Manos {
  constructor() { this.tr = new Float32Array(16 * 25); this.d = {}; this.M = new T.Matrix4(); this.P = new T.Vector3(); this.Q = new T.Quaternion(); this.S = new T.Vector3(); }
  leer(frame, ref, sesion) {
    const s = {}; for (const f of sesion.inputSources) {
      if (!f.hand || f.handedness === 'none') continue; const js = NOMBRES.map(n => f.hand.get(n)); if (js.some(j => !j)) continue; let bien = true;
      if (frame.fillPoses) { try { bien = frame.fillPoses(js, ref, this.tr); } catch { bien = false; } } else js.forEach((j, i) => { const p = frame.getJointPose(j, ref); p ? this.tr.set(p.transform.matrix, i * 16) : bien = false; });
      if (!bien || Number.isNaN(this.tr[0])) continue; const q = []; for (let i = 0; i < 25; i++) { this.M.fromArray(this.tr, i * 16).decompose(this.P, this.Q, this.S); q.push([this.P.x, this.P.y, this.P.z, this.Q.x, this.Q.y, this.Q.z, this.Q.w]); }
      s[f.handedness] = q;
    } return s;
  }
}

// Mano guía: muestra una letra desde el frente o desde el lado del usuario y pasa suave de una a otra.
export class Guia {
  constructor(m, P) { this.m = m; this.P = P; this.o = new T.Group(); this.gira = new T.Group(); this.esp = new T.Group(); this.mov = new T.Group(); this.o.add(this.gira); this.gira.add(this.esp); this.esp.add(this.mov); this.mov.add(m.o); m.o.position.set(-.004, -.012, .012); this.act = null; this.a = 0; this.obj = 0; this.t = 0; this.vis = 0; this.o.visible = false; this.q1 = new T.Quaternion(); this.q2 = new T.Quaternion(); }
  letra(l) { this.l = l; this.t = 0; const L = this.P.letras[l]; this.des = this.act || L.j; this.k = this.act ? 0 : 1; const d = new T.Vector3(...L.d).normalize(), n = new T.Vector3(...L.n); n.addScaledVector(d, -n.dot(d)).normalize(); this.qF = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(d, n), d, n)); }
  ver(si) { this.quiere = si; } lado(mio) { this.obj = mio ? Math.PI : 0; }
  paso(dt, izq) {
    this.vis += ((this.quiere ? 1 : 0) - this.vis) * Math.min(1, dt * 9); this.o.visible = this.vis > .03; if (!this.o.visible || !this.l) return; this.o.scale.setScalar(1.12 * this.vis);
    this.a += (this.obj - this.a) * Math.min(1, dt * 4); this.gira.rotation.y = this.a; this.esp.scale.x = izq ? -1 : 1; this.t += dt; const J = this.P.letras[this.l].j;
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / .45); const u = this.k * this.k * (3 - 2 * this.k); this.act = J.map((b, i) => { const a = this.des[i]; this.q1.fromArray(a, 3).slerp(this.q2.fromArray(b, 3), u); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, this.q1.x, this.q1.y, this.q1.z, this.q1.w]; }); } else this.act = J; this.m.huesos(this.act);
    const M = this.P.mov[this.l]; if (M) { const f = Math.min(1, Math.max(0, (this.t % 2.9 - .5) / 1.6)) * 30.999, i = f | 0, k = f - i, a = M[i], b = M[i + 1]; this.mov.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0); this.mov.quaternion.copy(this.q1.fromArray(a, 3).slerp(this.q2.fromArray(b, 3), k)); }
    else { this.mov.position.multiplyScalar(1 - Math.min(1, dt * 10)); this.mov.quaternion.slerp(this.qF, Math.min(1, dt * 10)); }
  }
}
export { aVista };
