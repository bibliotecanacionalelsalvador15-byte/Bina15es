// Geometría de la mano: pasa los 25 puntos del visor a medidas que no dependen del tamaño ni de si es izquierda o derecha.
export const NOMBRES = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  ...['index', 'middle', 'ring', 'pinky'].flatMap(f => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => `${f}-finger-${s}`))];
export const DEDOS = ['i', 'm', 'r', 'p'];
const PROX = { i: 6, m: 11, r: 16, p: 21 };
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const largo = a => Math.hypot(...a), uni = a => { const l = largo(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
export const angulo = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(uni(a), uni(b))))) * 180 / Math.PI;
const mas = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// p: 25 puntos [x,y,z] del espacio real. frente: dirección horizontal de la mirada. Devuelve puntos como los ve alguien de frente;
// la mano izquierda se refleja, así que todo lo demás se piensa con la mano derecha.
export function aVista(p, frente, izquierda) {
  const f = uni([frente[0], 0, frente[2]]), l = [f[2], 0, -f[0]], s = izquierda ? -1 : 1; // l = arriba × frente (izquierda de quien seña)
  return p.map(q => [s * dot(q, l), q[1], dot(q, f)]);
}

export function medir(v) {
  const w = v[0], Y = uni(sub(v[11], w)); let X = sub(v[6], v[21]); X = uni(mas(X, Y, -dot(X, Y))); const Z = cruz(X, Y);
  const L = largo(sub(v[11], w)) || 1e-6, a = q => { const d = sub(q, w); return [dot(d, X) / L, dot(d, Y) / L, dot(d, Z) / L]; };
  const h = v.map(a), dedo = {};
  for (const k of DEDOS) {
    const j = PROX[k], a1 = sub(h[j + 1], h[j]), a2 = sub(h[j + 2], h[j + 1]), a3 = sub(h[j + 3], h[j + 2]);
    let mcp = Math.atan2(a1[2], a1[1]) * 180 / Math.PI; if (mcp < -100) mcp += 360;
    const pip = angulo(a1, a2), dip = angulo(a2, a3);
    dedo[k] = { mcp, pip, dip, total: Math.max(0, mcp) + pip + dip, dir: uni(sub(h[j + 3], h[j])), dirV: uni(sub(v[j + 3], v[j])), punta: h[j + 3], medio: h[j + 1], nudillo: h[j] };
  }
  const T = h[4], ip = angulo(sub(h[3], h[2]), sub(h[4], h[3]));
  return { h, dedo, pulgar: { punta: T, ip }, d: Y, n: Z, tam: L, v };
}
const aSeg = (p, a, b) => { const ab = sub(b, a), t = Math.min(1, Math.max(0, dot(sub(p, a), ab) / (dot(ab, ab) || 1e-9))); return largo(sub(p, mas(a, ab, t))); };

// Medidas del pulgar que usan las reglas y las grabaciones.
export function medidasPulgar(m) {
  const T = m.pulgar.punta, D = m.dedo;
  return {
    lado: T[0] - D.i.nudillo[0], alto: T[1] - D.i.nudillo[1], frente: T[2],
    aIndice: largo(sub(T, D.i.punta)), aMedio: largo(sub(T, D.m.punta)), aAnular: largo(sub(T, D.r.punta)),
    aFalangeMedio: aSeg(T, D.m.nudillo, D.m.medio),
    // posición a lo ancho del puño: 0 = índice, 1 = medio, 2 = anular, 3 = meñique
    hueco: 3 * (D.i.medio[0] - T[0]) / ((D.i.medio[0] - D.p.medio[0]) || 1e-6),
    delante: T[2] - (D.i.medio[2] + D.m.medio[2]) / 2
  };
}
// Vector para comparar contra grabaciones: dedos, pulgar y orientación.
export function vector(m) {
  const o = []; for (const k of DEDOS) { const d = m.dedo[k]; o.push(d.mcp / 60, d.pip / 60, ...m.dedo[k].punta.map(x => x * 1.2)); }
  o.push(...m.pulgar.punta.map(x => x * 2.6), ...m.h[3].map(x => x * 1.3));
  const di = largo(sub(m.dedo.i.punta, m.dedo.m.punta)); o.push(di * 2, (m.dedo.i.punta[0] - m.dedo.m.punta[0]) * 2.5);
  o.push(...m.d.map(x => x * .5), ...m.n.map(x => x * .5)); return o;
}
export const distancia = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / a.length); };

// Para letras parecidas se compara solo lo que las distingue, no toda la mano: así sirve la grabación de otra persona.
export function rasgos(g, m) {
  const D = m.dedo, t = medidasPulgar(m), dif = sub(D.i.punta, D.m.punta);
  if (g.includes('U')) return [dif[0] * 3, angulo(D.i.dir, D.m.dir) / 45, dif[2] * 1.2];
  if (g.includes('H')) return [t.lado * 1.6, t.alto];
  if (g.includes('K')) return [m.dedo.i.dirV[1] * .9, m.d[1] * .6, m.n[1] * .8];
  return [t.hueco / 1.6, t.delante * 1.4, t.aFalangeMedio * 1.2, D.i.pip / 90, D.m.pip / 90, D.r.pip / 90, D.p.pip / 90, D.i.punta[1] - D.m.punta[1]];
}
