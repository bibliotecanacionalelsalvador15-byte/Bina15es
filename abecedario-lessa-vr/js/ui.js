// Tableros de texto, botones que se empujan con el índice, rueda de letras y sonidos.
import * as T from '../lib/three.module.min.js';
export const C = { anil: '#22398a', tinta: '#14204d', suave: '#4b5680', crema: '#fffdf8', rosa: '#ee8fae', verde: '#2f9d55', naranja: '#e07a12', cielo: '#dfe5fb', gris: '#8b93b5' };
const F = "'Baloo 2', 'Trebuchet MS', sans-serif";

export class Tablero { // plano con esquinas redondeadas y un lienzo que solo se redibuja si cambia algo
  constructor(w, h, ppm = 1500, r = .03) {
    this.w = w; this.h = h; this.c = document.createElement('canvas'); this.c.width = Math.round(w * ppm); this.c.height = Math.round(h * ppm); this.g = this.c.getContext('2d'); this.r = r * ppm;
    this.tx = new T.CanvasTexture(this.c); this.tx.colorSpace = T.SRGBColorSpace; this.tx.anisotropy = 8; this.tx.generateMipmaps = true; this.tx.minFilter = T.LinearMipmapLinearFilter;
    this.malla = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: this.tx, transparent: true, toneMapped: false, depthWrite: false })); this.malla.renderOrder = 2; this.clave = '';
  }
  dibuja(clave, fn, fondo = C.crema) {
    if (clave === this.clave) return; this.clave = clave; const g = this.g, W = this.c.width, H = this.c.height; g.clearRect(0, 0, W, H);
    if (fondo) { g.fillStyle = fondo; g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, this.r); g.fill(); }
    g.textBaseline = 'middle'; g.textAlign = 'center'; fn(g, W, H); this.tx.needsUpdate = true;
  }
}
// Texto en varias líneas que se achica para caber. y es el centro.
export function texto(g, t, x, y, an, al, px, color, alinear = 'center', peso = 700) {
  let L; for (; px > 14; px -= 2) { g.font = `${peso} ${px}px ${F}`; L = []; let l = ''; for (const p of t.split(' ')) { const n = l ? l + ' ' + p : p; if (g.measureText(n).width > an && l) { L.push(l); l = p; } else l = n; } L.push(l); if (L.length * px * 1.06 <= al && L.every(q => g.measureText(q).width <= an)) break; }
  g.fillStyle = color; g.textAlign = alinear; L.forEach((l, i) => g.fillText(l, x, y + (i - (L.length - 1) / 2) * px * 1.06 + px * .05));
}

export class Boton {
  constructor(w = .17, h = .075) {
    this.w = w; this.h = h; this.o = new T.Group(); this.alto = .022; this.hundido = 0; this.brillo = 0; this.listo = 0; this.armado = {}; this.activo = false; this.rot = '';
    const s = new T.Shape(), r = .022, x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    this.mat = new T.MeshLambertMaterial({ color: C.anil }); this.tapa = new T.Group(); this.tapa.add(new T.Mesh(new T.ExtrudeGeometry(s, { depth: .014, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 6 }), this.mat));
    this.t = new Tablero(w * .94, h * .84, 2200); this.t.malla.position.z = .0182; this.tapa.add(this.t.malla);
    const b = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false, curveSegments: 6 }), new T.MeshLambertMaterial({ color: '#f3ead6' })); b.scale.set(1.09, 1.18, 1); this.o.add(b, this.tapa); this.o.visible = false; this._v = new T.Vector3();
  }
  poner(rotulo, principal, alPulsar) { this.rot = rotulo; this.fn = alPulsar; this.pri = principal; this.listo = -.55; this.armado = {}; this.o.visible = !!rotulo; if (rotulo) this.t.dibuja(rotulo + principal, (g, W, H) => texto(g, rotulo, W / 2, H / 2, W * .92, H * .56, H * .52, principal ? '#fff' : C.anil), null); }
  // dedos: [{lado, p:Vector3 mundo, recto}]. bloqueado: se está haciendo una seña.
  paso(dt, dedos, bloqueado, son) {
    if (!this.o.visible) return; this.listo += dt; const puede = !bloqueado && this.listo > 0; let hun = 0, cerca = 0;
    for (const d of dedos) {
      const v = this.o.worldToLocal(this._v.copy(d.p)), dentro = Math.abs(v.x) < this.w / 2 + .008 && Math.abs(v.y) < this.h / 2 + .008, z = v.z - .009; // radio de la yema
      if (dentro) cerca = Math.max(cerca, 1 - Math.min(1, Math.max(0, z - this.alto) / .09));
      if (!puede || !d.recto) { this.armado[d.lado] = false; continue; }
      if (!dentro || z > .1) { if (z > this.alto && !(dentro && z < this.alto + .012)) this.armado[d.lado] = dentro ? this.armado[d.lado] : z > .0; if (!dentro) continue; }
      if (z > this.alto + .012) this.armado[d.lado] = true; // debe llegar desde arriba, no de lado ni por debajo
      if (this.armado[d.lado] && z < this.alto && z > -.05) { hun = Math.max(hun, Math.min(1, (this.alto - z) / .017)); if (z < .005) { this.armado = {}; this.listo = -.8; this.flash = 1; son.boton(); const f = this.fn; f && f(); } }
    }
    this.hundido += (hun - this.hundido) * Math.min(1, dt * 25); this.brillo += ((puede ? cerca : 0) - this.brillo) * Math.min(1, dt * 12); this.flash = Math.max(0, (this.flash || 0) - dt * 3);
    this.tapa.position.z = .004 * (1 - this.hundido) + .002 - this.hundido * .012;
    this.mat.color.set(this.pri ? C.anil : C.cielo).lerp(BL, this.brillo * .22 + this.flash * .5); const op = bloqueado ? .35 : 1; this.mat.transparent = op < 1; this.mat.opacity = op; this.t.malla.material.opacity = op;
  }
}
const BL = new T.Color('#ffffff');

export class Rueda { // tambor de letras que se gira empujándolo con el índice
  constructor() {
    this.L = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split(''); this.o = new T.Group(); this.r = .34; this.a = 0; this.vel = 0; this.n = this.L.length; this.paso1 = Math.PI * 2 / this.n; this.tam = new T.Group(); this.o.add(this.tam); this._v = new T.Vector3();
    const cil = new T.Mesh(new T.CylinderGeometry(this.r, this.r, .12, 72, 1, true), new T.MeshLambertMaterial({ color: '#f3ead6' })), ar = c => { const m = new T.Mesh(new T.TorusGeometry(this.r + .001, .006, 10, 72), new T.MeshLambertMaterial({ color: C.anil })); m.rotation.x = Math.PI / 2; m.position.y = c; return m; }; this.tam.add(cil, ar(.06), ar(-.06));
    const an = 128, c = document.createElement('canvas'); c.width = an * 14; c.height = an * 2; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 104px ${F}`; g.fillStyle = C.tinta; this.L.forEach((l, i) => g.fillText(l, an * (i % 14 + .5), an * ((i / 14 | 0) + .55)));
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const m = new T.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false });
    this.L.forEach((l, i) => { const q = new T.PlaneGeometry(.074, .074), u = q.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 14 + u.getX(k)) / 14, 1 - ((i / 14 | 0) + 1 - u.getY(k)) / 2); const f = new T.Mesh(q, m), t = i * this.paso1; f.position.set(Math.sin(t) * (this.r + .002), 0, Math.cos(t) * (this.r + .002)); f.rotation.y = t; f.renderOrder = 1; this.tam.add(f); });
    const marco = new T.Mesh(new T.RingGeometry(.047, .054, 40), new T.MeshBasicMaterial({ color: C.rosa })); marco.position.z = this.r + .006; this.o.add(marco); this.o.visible = false;
  }
  get letra() { return this.L[((Math.round(-this.a / this.paso1) % this.n) + this.n) % this.n]; }
  paso(dt, dedos, son) {
    if (!this.o.visible) return; let toca = null; for (const d of dedos) { const v = this.o.worldToLocal(this._v.copy(d.p)); const rad = Math.hypot(v.x, v.z); if (Math.abs(v.y) < .09 && v.z > 0 && rad < this.r + .022 && rad > this.r - .07) { toca = { x: Math.atan2(v.x, v.z), lado: d.lado }; break; } }
    if (toca && this.ag?.lado === toca.lado) { const dx = toca.x - this.ag.x; this.a += dx; this.vel = this.vel * .6 + dx / Math.max(dt, .004) * .4; } else if (!toca) { this.a += this.vel * dt; this.vel *= Math.exp(-dt * 3.2); const o = Math.round(this.a / this.paso1) * this.paso1; if (Math.abs(this.vel) < .7) { this.vel *= .8; this.a += (o - this.a) * Math.min(1, dt * 9); } }
    this.ag = toca; this.tam.rotation.y = this.a; if (this.letra !== this.ant) { this.ant = this.letra; son.tic(); }
  }
}

export class Sonido {
  iniciar() { try { this.c ??= new (window.AudioContext || window.webkitAudioContext)(); this.c.resume(); } catch { } }
  nota(f, t = 0, d = .25, v = .12, tipo = 'sine') { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(), i = c.currentTime + t; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(v, i + .012); g.gain.exponentialRampToValueAtTime(.0008, i + d); o.connect(g).connect(c.destination); o.start(i); o.stop(i + d + .02); }
  boton() { this.nota(330, 0, .09, .16, 'triangle'); this.nota(494, .05, .12, .12, 'triangle'); }
  tic() { this.nota(880, 0, .04, .05, 'triangle'); }
  forma() { this.nota(523, 0, .12, .07); }
  bien() { [523, 659, 784].forEach((f, i) => this.nota(f, i * .08, .35, .12)); }
  neutro() { this.nota(440, 0, .2, .08); this.nota(392, .14, .3, .08); }
  nivel() { [392, 523, 659, 784, 1047].forEach((f, i) => this.nota(f, i * .1, .6, .12)); }
}
