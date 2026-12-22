// Usuario de ejemplo para ver y probar el recorrido en una computadora: mueve manos sintéticas con las posturas aprobadas. No sustituye la prueba en el visor.
import { MOVIMIENTO } from '../js/senas.js';
import * as T from '../lib/three.module.min.js';
export function simular(app, q = new URLSearchParams()) {
  const izq = q.get('mano') === 'izquierda', lado = izq ? 'left' : 'right', S = { letra: null, u: 0, error: null, destino: null, cabeza: [0, +(q.get('altura') || 1.55), 0], temblor: .0012, auto: true }; app.simEstado = S;
  const w = new T.Matrix4(), m = new T.Matrix4(), p = new T.Vector3(), c = new T.Quaternion(), s = new T.Vector3(), base = l => { const L = app.P.letras[l], d = new T.Vector3(...L.d).normalize(), n = new T.Vector3(...L.n); n.addScaledVector(d, -n.dot(d)).normalize(); return new T.Matrix4().makeBasis(new T.Vector3().crossVectors(d, n), d, n); };
  let act = null, pos = new T.Vector3(.2, -.62, -.3), tt = 0; const pin = k => (Math.random() - .5) * 2 * S.temblor;
  const mano = (forma, lugar, B, dt) => { // de la vista de frente al mundo: medio giro
    const J = app.P.letras[forma].j; pos.lerp(lugar, Math.min(1, dt * 9)); const q = J.map(b => { m.compose(p.set(b[0] - .004, b[1] - .012, b[2] + .012), c.fromArray(b, 3), s.set(1, 1, 1)); m.premultiply(B); m.premultiply(w.makeRotationY(Math.PI)); m.decompose(p, c, s); let r = [p.x, p.y, p.z, c.x, c.y, c.z, c.w]; if (izq) r = [-r[0], r[1], r[2], r[3], -r[4], -r[5], r[6]]; return r; });
    act = act ? act.map((a, i) => { const k = Math.min(1, dt * 14), cc = new T.Quaternion().fromArray(a, 3).slerp(new T.Quaternion().fromArray(q[i], 3), k); return [...[0, 1, 2].map(j => a[j] + (q[i][j] - a[j]) * k), cc.x, cc.y, cc.z, cc.w]; }) : q; const o = new T.Vector3(...S.cabeza).add(new T.Vector3(izq ? -pos.x : pos.x, pos.y, pos.z)); return act.map(a => [a[0] + o.x + pin(), a[1] + o.y + pin(), a[2] + o.z + pin(), a[3], a[4], a[5], a[6]]); };
  app.sim = (t, dt) => {
    let forma = 'B', lugar = new T.Vector3(.22, -.66, -.28), B = base('B'); const pr = app.practica, boton = app.b.find(b => b.o.visible && b.listo > 0), l = S.letra;
    if (S.auto) { const tarj = app.letraActual; S.letra = pr ? tarj : null; }
    if (pr && l && app.P.letras[l]) { forma = S.error || l; lugar = new T.Vector3(.18, -.16, -.4); B = base(l); if (MOVIMIENTO.includes(l) && !S.error) { tt = (tt + dt) % 3.4; const f = Math.min(1, Math.max(0, (tt - 1) / 1.6)) * 30.99, M = app.P.mov[l][f | 0]; B = new T.Matrix4().makeRotationFromQuaternion(c.clone().fromArray(M, 3)); lugar.add(new T.Vector3(-M[0], M[1], 0)); } }
    else if (S.auto && boton && !pr && !S.sinTocar) { // baja a tocar el botón con el índice
      forma = 'L'; const g = boton.o.getWorldPosition(new T.Vector3()).sub(new T.Vector3(...S.cabeza)), n = new T.Vector3(0, 0, 1).applyQuaternion(boton.o.getWorldQuaternion(new T.Quaternion())); S.tb = (S.tb || 0) + dt; const h = .09 - .11 * Math.min(1, Math.max(0, S.tb - .7) / .35); g.addScaledVector(n, h); B = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, -.35, .94).normalize(), new T.Vector3(1, 0, 0).cross(new T.Vector3(0, -.35, .94).normalize())); const J = app.P.letras.L.j[9], tip = new T.Vector3(J[0] - .004, J[1] - .012, J[2] + .012).applyMatrix4(B).applyMatrix4(w.makeRotationY(Math.PI)); lugar = izq ? new T.Vector3(-(g.x) - tip.x, g.y - tip.y, g.z - tip.z) : g.sub(tip); if (S.tb > 1.6) S.tb = 0;
    } else S.tb = 0;
    app.cam.position.set(...S.cabeza); app.cam.lookAt(S.cabeza[0], S.cabeza[1] - .2, S.cabeza[2] - 1); if (app.cam.fov !== 84) { app.cam.fov = 84; app.cam.updateProjectionMatrix(); } return { cabeza: S.cabeza, manos: { [lado]: mano(forma, lugar, B, dt) } };
  }; app.empezar(q.get('modo') || 'aprender');
}
