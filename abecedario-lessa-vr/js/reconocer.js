// Reconocedor: revisa dedo por dedo, pulgar, orientación y trazo. Nunca aprueba lo que no puede comprobar.
import { REGLA, GRUPOS, BASE, MOVIMIENTO, LETRAS } from './senas.js';
import { DEDOS, medir, medidasPulgar, vector, rasgos, distancia, angulo, sub, largo, uni, cruz, dot } from './mano.js';

const NOM = { i: 'el índice', m: 'el medio', r: 'el anular', p: 'el meñique' };
const entre = (x, a, b) => (x < a ? a - x : x > b ? x - b : 0);

function dedo(tipo, d, k) { // devuelve [error 0..1+, consejo]
  const n = NOM[k];
  switch (tipo) {
    case 'r': return [Math.max(entre(d.total, -99, 75), entre(d.pip, 0, 42)) / 45, `Estira ${n}`];
    case 'l': return [entre(d.pip + d.dip, 0, 92) / 45, `Estira ${n}`];
    case 'c': return [Math.max(entre(d.total, 115, 400), entre(d.pip, 40, 400)) / 45, `Dobla ${n}`];
    case 'u': return [Math.max(entre(d.total, 62, 172), entre(d.pip, 12, 85)) / 40, d.total < 62 ? `Curva un poco ${n}` : `Abre un poco ${n}`];
    case 'o': return [Math.max(entre(d.total, 80, 215), entre(d.pip, 28, 75), entre(d.mcp, 20, 200)) / 40, d.total < 80 || d.pip < 28 || d.mcp < 20 ? `Curva más ${n}` : `Abre un poco ${n}`];
    case 'd': return [entre(d.total, 85, 230) / 40, d.total < 85 ? `Dobla ${n} hacia el pulgar` : `Abre un poco ${n}`];
    case 'x': return [entre(d.total, 48, 200) / 40, d.total < 48 ? 'Baja el índice hacia el pulgar' : 'Abre un poco el índice'];
    case 'e': return [Math.max(entre(d.pip + d.dip, 85, 400), entre(d.mcp, -99, 42)) / 40, d.pip + d.dip < 85 ? `Dobla la punta de ${n}` : `Sube el nudillo de ${n}`];
    case 'g': return [Math.max(entre(d.pip + d.dip, 58, 145), entre(d.mcp, -99, 40)) / 40, d.pip + d.dip < 58 ? 'Dobla el índice como gancho' : 'Sube el índice y deja solo la punta doblada'];
  }
}
function pulgar(tipo, t, m) {
  const mn = Math.min(t.aIndice, t.aMedio);
  switch (tipo) {
    case 'fuera': return [entre(t.lado, .33, 9) / .3, 'Separa el pulgar'];
    case 'cruzado': return [entre(t.lado, -9, .13) / .3, 'Cruza el pulgar sobre la palma'];
    case 'recogido': return [entre(t.lado, -9, .2) / .3, 'Recoge el pulgar'];
    case 'opuesto': return [Math.max(entre(mn, .55, 9), entre(t.lado, -.2, 9)) / .3, 'Aleja el pulgar de los dedos'];
    case 'tocaMedio': return [entre(t.aMedio, 0, .45) / .3, 'Toca el medio con el pulgar'];
    case 'tocaIndice': return [entre(t.aIndice, 0, .42) / .3, 'Toca el índice con el pulgar'];
    case 'tocaPuntas': return [entre(Math.min(mn, t.aAnular), 0, .5) / .3, 'Junta el pulgar con los dedos'];
    case 'entreMedio': return [entre(t.aFalangeMedio, 0, .55) / .3, 'Apoya el pulgar en el medio'];
    case 'libre': return [Math.max(entre(t.aFalangeMedio, .28, 9), entre(t.frente, .3, 9), entre(mn, .24, 9)) / .3, 'Extiende el pulgar'];
    case 'bajoUno': return [Math.max(entre(t.hueco, -.3, 1.4), entre(t.lado, -9, .13)) / .5, 'Mete el pulgar entre índice y medio'];
    case 'bajoDos': return [Math.max(entre(t.hueco, .9, 2.8), entre(t.lado, -9, .13)) / .5, 'Pasa el pulgar bajo índice y medio'];
    case 'bajoTres': return [Math.max(entre(t.hueco, 1.6, 3.6), entre(t.lado, -9, .13)) / .5, 'Pasa el pulgar bajo los tres dedos'];
    case 'delante': return [Math.max(entre(t.hueco, .4, 2.6), entre(t.lado, -9, .13)) / .5, 'Pon el pulgar por delante del puño'];
  }
}
const OPUESTO = { im: ['índice y medio', 'i', 'm'], mr: ['medio y anular', 'm', 'r'], rp: ['anular y meñique', 'r', 'p'] };

export class Reconocedor {
  constructor(posturas, grabaciones = {}) {
    this.P = posturas; this.G = grabaciones; this.ruta = {};
    for (const l of MOVIMIENTO) this.ruta[l] = this.#ruta(l);
  }
  #ruta(l) { // recorrido del dedo que traza, visto de frente, en tamaños de palma
    const k = l === 'J' ? 24 : 9, c = [.004, .012, -.012], p = sub(this.P.letras[l].j[k], c), L = .1;
    return this.P.mov[l].map(([x, y, z, a, b, d, w]) => { const q = [a, b, d], t = cruz(q, p).map(v => v * 2), u = cruz(q, t); return [0, 1].map(i => (p[i] + w * t[i] + u[i] + [x, y][i]) / L); });
  }

  // v: puntos ya pasados por aVista(). soloForma: ignora pulgar y orientación (durante un trazo).
  evaluar(letra, v, soloForma = false) {
    const R = REGLA[letra], m = medir(v), t = medidasPulgar(m), D = m.dedo, ok = { t: true }, fallos = [];
    DEDOS.forEach((k, i) => { const [e, c] = dedo(R.f[i], D[k], k); ok[k] = e <= 0; if (e > 0) fallos.push({ e, c, k }); });
    if (soloForma) { const malos = DEDOS.filter(k => !ok[k] && fallos.find(f => f.k === k).e > (BASE[letra] === 'I' && k === 'p' ? 1.3 : .5)); return { bien: !malos.length, m }; }
    const [et, ct] = pulgar(R.p, t, m); ok.t = et <= 0; if (et > 0) fallos.push({ e: et * .9, c: ct, k: 't' });
    if (!fallos.length) { // relaciones entre dedos: solo tienen sentido con la forma básica lista
      for (const par of (R.juntos || '').split(' ').filter(Boolean)) { const [n, a, b] = OPUESTO[par], g = angulo(D[a].dir, D[b].dir); if (g > 15) { ok[a] = ok[b] = false; fallos.push({ e: .3, c: `Junta ${n}`, k: a }); } }
      for (const par of (R.separados || '').split(' ').filter(Boolean)) { const [n, a, b] = OPUESTO[par], g = angulo(D[a].dir, D[b].dir), min = letra === 'V' ? 17 : 9; if (g < min || (letra === 'V' && Math.abs(D.i.punta[0] - D.m.punta[0]) < .3)) { ok[a] = ok[b] = false; fallos.push({ e: .3, c: `Separa ${n}`, k: a }); } }
      if (R.cruz && D.i.punta[0] - D.m.punta[0] > .11) { ok.i = ok.m = false; fallos.push({ e: .3, c: 'Cruza el medio con el índice', k: 'm' }); }
      if (R.angulo && angulo(D.i.dir, D.m.dir) < 28) { ok.m = false; fallos.push({ e: .3, c: 'Baja el medio, deja el índice', k: 'm' }); }
    }
    const o = this.#orientacion(letra, m);
    fallos.sort((a, b) => b.e - a.e);
    if (o) (o.e > 1.2 ? fallos.unshift(o) : fallos.push(o));
    return { bien: !fallos.length, ok, consejo: fallos[0]?.c || '', orientacion: !o, m, parecido: Math.max(0, 1 - fallos.reduce((s, f) => s + Math.min(1, f.e + .15), 0) / 5) };
  }
  #orientacion(l, m) {
    const R = REGLA[l], P = this.P.letras[l];
    if (R.a) {
      const g = angulo(m.dedo.i.dirV, R.a), lim = l === 'P' ? 55 : 42; if (g <= lim) return null;
      return { e: (g - lim) / 40, k: 'o', c: l === 'Q' ? 'Apunta el índice hacia abajo' : 'Apunta el índice hacia el otro lado' };
    }
    const gd = angulo(m.d, P.d); if (gd > 48) return { e: (gd - 48) / 30, k: 'o', c: 'Levanta la mano, muñeca abajo' };
    const gn = angulo(m.n, P.n), lim = 52; if (gn <= lim) return null;
    return { e: (gn - lim) / 40, k: 'o', c: P.n[0] > .7 ? 'Gira la palma hacia un lado' : 'Gira la palma hacia el frente' };
  }

  // --- letras que se confunden: solo se aprueban contra grabaciones de una persona que sabe LESSA
  grupo(l) { const b = BASE[l] || l; return GRUPOS.find(g => g.includes(b)); }
  faltan(l) { return (this.grupo(l) || []).filter(x => (this.G[x]?.v?.length || 0) < 3); }
  #cerca(l, x) { return Math.min(...this.G[l].v.map(y => distancia(x, y))); }
  #propio(l) { const v = this.G[l].v; let s = 0; v.forEach((a, i) => { s = Math.max(s, Math.min(...v.filter((_, j) => j !== i).map(b => distancia(a, b)))); }); return Math.max(.035, s); }
  // 'libre' no necesita grabación | 'falta' | 'iguales' el visor no las separa | 'bien' | 'otra' | 'lejos'
  comparar(l, v) {
    const g = this.grupo(l); if (!g) return { r: 'libre' };
    const f = this.faltan(l); if (f.length) return { r: 'falta', letras: f };
    const b = BASE[l] || l, x = rasgos(g, medir(v)), propio = this.#propio(b), d = this.#cerca(b, x);
    for (const o of g) if (o !== b) {
      const sep = Math.min(...this.G[o].v.map(y => this.#cerca(b, y)));
      if (sep < propio * 1.6 + .02) return { r: 'iguales', letras: [o] };
      if (this.#cerca(o, x) - d < sep * (g.includes('M') ? .4 : .22)) return { r: 'otra', letras: [o] };
    }
    return { r: d <= Math.max(.34, propio * 3) ? 'bien' : 'lejos' };
  }
  // Letras del grupo que el visor no logra separar de l con estas grabaciones
  conflictos(l) {
    const g = this.grupo(l), p = this.#propio(l);
    return g.filter(o => o !== l && (this.G[o]?.v?.length || 0) >= 3 && Math.min(...this.G[o].v.map(y => this.#cerca(l, y))) < p * 1.6 + .02);
  }
}

// Igual espaciado a lo largo del trazo, empezando en el origen y con tamaño 1.
export function normalizar(p, n = 28) {
  const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const T = L[L.length - 1]; if (T < 1e-6) return null; const o = []; let j = 0;
  for (let i = 0; i < n; i++) { const s = T * i / (n - 1); while (j < L.length - 2 && L[j + 1] < s) j++; const u = (s - L[j]) / ((L[j + 1] - L[j]) || 1); o.push([p[j][0] + (p[j + 1][0] - p[j][0]) * u, p[j][1] + (p[j + 1][1] - p[j][1]) * u]); }
  const xs = o.map(q => q[0]), ys = o.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), k = Math.hypot(w, h);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  return { p: o.map(q => [(q[0] - cx) / k, (q[1] - cy) / k]), tam: k, w, h, largo: T };
}

// Sigue el trazo de J, LL, Ñ, RR y Z.
export class Trazo {
  constructor(rec, letra) { this.r = rec; this.l = letra; this.b = []; this.ref = normalizar(rec.ruta[letra]); this.malos = 0; this.ult = 0; }
  // t en segundos. Devuelve {hecho, avance 0..1, roto}
  paso(t, v) {
    const e = this.r.evaluar(this.l, v, true), m = e.m; this.tam ??= m.tam; const L = this.tam, k = this.l === 'J' ? 24 : 9;
    this.malos = e.bien ? 0 : this.malos + 1; if (this.malos > 14) return { roto: true, avance: 0 };
    this.b.push({ t, p: [v[k][0] / L, v[k][1] / L], w: [v[0][0] / L, v[0][1] / L], g: Math.atan2(m.n[0], m.n[2]) * 180 / Math.PI });
    while (this.b.length > 2 && t - this.b[0].t > 3.6) this.b.shift();
    if (this.l === 'Ñ') return this.#giro();
    if (this.l === 'LL' || this.l === 'RR') return this.#lateral();
    if (t - this.ult < .07) return { avance: this.av || 0 }; this.ult = t; return this.#dibujo();
  }
  #giro() { // la palma va del frente a un lado y regresa
    let cambios = 0, ext = this.b[0].g, dir = 0;
    for (const q of this.b) { const d = q.g - ext; if (dir === 0 ? Math.abs(d) > 32 : d * dir < -32) { cambios++; dir = Math.sign(d); ext = q.g; } else if (dir === 0 ? false : d * dir > 0) ext = q.g; }
    return { avance: Math.min(1, cambios / 2), hecho: cambios >= 2 && this.b[this.b.length - 1].t - this.b[0].t > .35 };
  }
  #lateral() {
    const n = this.b.length, f = this.b[n - 1], q0 = this.b.find(q => f.t - q.t <= .24), quieta = f.t - this.b[0].t > .4 && Math.hypot(f.w[0] - q0.w[0], f.w[1] - q0.w[1]) < .09; let mejor = 0;
    for (const q of this.b) { if (f.t - q.t > 1.8) continue; const dx = f.w[0] - q.w[0], dy = f.w[1] - q.w[1]; if (dx < 0 && Math.abs(dy) < -dx * .4) mejor = Math.max(mejor, -dx); }
    return { avance: Math.min(1, mejor / .7), hecho: mejor >= .7 && quieta };
  }
  #dibujo() {
    const n = this.b.length, T = this.b[n - 1].t; let mejor = 9, av = 0;
    for (let i = 0; i < n - 8; i += 2) {
      const d = T - this.b[i].t; if (d < .4) break;
      const z = normalizar(this.b.slice(i).map(q => q.p)); if (!z || z.tam < .75) continue;
      let s = 0; for (let j = 0; j < 28; j++) s += Math.hypot(z.p[j][0] - this.ref.p[j][0], z.p[j][1] - this.ref.p[j][1]);
      mejor = Math.min(mejor, s / 28); av = Math.max(av, Math.min(.85, z.tam / 2));
    }
    this.error = mejor; this.av = av; return { avance: mejor < LIM[this.l] ? 1 : av, hecho: mejor < LIM[this.l] };
  }
}
const LIM = { J: .105, Z: .11 };
