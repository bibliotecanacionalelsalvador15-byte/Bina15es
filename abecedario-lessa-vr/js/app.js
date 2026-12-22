// Recorrido completo: lobby, tutorial, niveles, desafíos y reto final. Todo con las manos.
import * as T from '../lib/three.module.min.js';
import { LETRAS, NIVELES, PALABRAS, TEXTO, MOVIMIENTO, DIFICILES, GRUPOS, BASE, archivo, enSenas } from './senas.js';
import { aVista, medir, rasgos, DEDOS, NOMBRES } from './mano.js';
import { Reconocedor, Trazo } from './reconocer.js';
import { Mano3D, Manos, Guia } from './manos.js';
import { Tablero, Boton, Rueda, Sonido, texto, C } from './ui.js';
import { mundo } from './mundo.js';
import { E, guardar, grabaciones, propias, guardarPropias } from './guardar.js';

const MANTENER = .8, INTENTOS = 4, AYUDA = 4;
class Salir extends Error { }
const $ = i => document.getElementById(i), V = (...a) => new T.Vector3(...a);

export class App {
  async preparar(lienzo) {
    const r = this.r = new T.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.xr.setFoveation(.6);
    this.esc = new T.Scene(); this.esc.fog = new T.Fog('#e9dfe0', 30, 95); this.cam = new T.PerspectiveCamera(62, 1, .03, 200); this.cam.position.set(0, 1.55, .2);
    this.mundo = mundo(); this.esc.add(this.mundo.o); this.son = new Sonido();
    const [P] = await Promise.all([fetch('datos/posturas.json').then(x => x.json()), document.fonts.load("700 40px 'Baloo 2'")]); this.P = P;
    const [iz, de, gu] = await Promise.all([Mano3D.crear('modelos/left.glb', '#ee8fae', '#c68d67'), Mano3D.crear('modelos/right.glb', '#ee8fae', '#c68d67'), Mano3D.crear('modelos/right.glb', '#24408e', '#d6a07a')]);
    this.m3 = { left: iz, right: de }; for (const m of [iz, de]) { m.ponerManga(P.puno); m.o.visible = false; this.esc.add(m.o); } gu.ponerManga(P.puno);
    this.sitio = new T.Group(); this.esc.add(this.sitio); this.guia = new Guia(gu, P); this.sitio.add(this.guia.o);
    this.tab = new Tablero(.74, .33); this.tira = new Tablero(.74, .105); this.sitio.add(this.tab.malla, this.tira.malla);
    this.b = [new Boton(), new Boton()]; this.sitio.add(this.b[0].o, this.b[1].o); this.rueda = new Rueda(); this.sitio.add(this.rueda.o); this.borra = new Boton(.09, .09); this.sitio.add(this.borra.o);
    this.fotos = {}; await Promise.all(LETRAS.map(l => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = `img/${archivo(l)}.webp`; this.fotos[l] = i; })));
    this.R = new Reconocedor(P, await grabaciones()); this.lector = new Manos(); this.t = 0; this.esperas = []; this.manos = {}; this.vistas = {}; this.mano = 'right'; this.dedos = []; this.colocar(V(0, 1.55, .2), V(0, 0, -1), true); this.portada();
    addEventListener('resize', () => this.medida()); this.medida(); r.setAnimationLoop((t, f) => this.cuadro(t / 1000, f));
  }
  medida() { if (this.r.xr.isPresenting) return; this.r.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.fov = innerWidth < innerHeight ? 80 : 62; this.cam.updateProjectionMatrix(); }
  portada() { this.tab.malla.visible = this.tira.malla.visible = this.rueda.o.visible = false; this.guia.ver(false); this.b.forEach(b => b.poner('')); this.borra.poner(''); }

  async entrar(modo = 'aprender') {
    this.son.iniciar(); const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['hand-tracking', 'local-floor'] }); this.ses = s; await this.r.xr.setSession(s);
    try { if (s.supportedFrameRates?.includes(90)) await s.updateTargetFrameRate(90); } catch { }
    s.addEventListener('end', () => { this.ses = null; this.cortar(); this.portada(); this.medida(); this.alSalir?.(); }); this.r.xr.getReferenceSpace()?.addEventListener?.('reset', () => { this.fijado = false; }); this.empezar(modo);
  }
  empezar(modo) { this.fijado = false; this.vivo = true; this.correr(modo); }
  cortar() { this.vivo = false; const e = this.esperas; this.esperas = []; e.forEach(x => x.no(new Salir('fin'))); }
  async correr(modo) {
    while (this.vivo) try { if (modo === 'grabar') { await this.grabar(); return this.ses?.end(); } await this.lobby(); } catch (e) { if (!(e instanceof Salir)) { console.error(e); this.error = e; } if (!this.vivo) return; }
  }

  // --- espera ligada a los cuadros: prueba() devuelve algo distinto de undefined para terminar
  hasta(prueba) { return new Promise((si, no) => this.esperas.push({ prueba, si, no })); }
  pausa(s) { const f = this.t + s; return this.hasta(() => this.t >= f ? true : undefined); }
  botones(a, b) { [a, b].forEach((x, i) => { const k = this.b[i]; if (!x) return k.o.visible && k.poner(''); if (k.rot !== x[0] || !k.o.visible) k.poner(x[0], x[2] ?? i === 0, x[1]); else k.fn = x[1]; }); const dos = a && b; this.b[0].o.position.x = dos ? -.1 : 0; this.b[1].o.position.x = dos ? .1 : 0; }
  elegir(a, b) { return new Promise((si, no) => { let r; this.botones(a && [a, () => r = 0], b && [b, () => r = 1]); this.hasta(() => r).then(si, no); }); }

  // --- cuadro a cuadro
  colocar(p, dir, ya) {
    const a = Math.atan2(-dir.x, -dir.z); this.meta = { x: p.x, y: Math.max(.75, p.y), z: p.z, a }; if (ya || !this.sitio.userData.ok) { this.sitio.position.set(p.x, this.meta.y, p.z); this.sitio.rotation.y = a; this.sitio.userData.ok = 1; }
    this.tab.malla.position.set(0, .085, -.95); this.tira.malla.position.set(0, .32, -.95); this.b[0].o.position.y = this.b[1].o.position.y = -.37; this.b[0].o.position.z = this.b[1].o.position.z = -.45; this.b.forEach(b => b.o.rotation.x = -.72);
    this.rueda.o.position.set(0, -.15, -.8); this.borra.o.position.set(.3, -.06, -.55); this.borra.o.rotation.y = -.45;
  }
  cuadro(t, frame) {
    const dt = Math.min(.05, Math.max(.001, t - (this.ta ?? t))); this.ta = t; this.t += dt; let cab = null, dir = null; const ref = this.r.xr.getReferenceSpace();
    if (this.sim) { const s = this.sim(this.t, dt); cab = V(...s.cabeza); dir = V(0, 0, -1); this.manos = s.manos; }
    else if (frame && ref) { const p = frame.getViewerPose(ref); if (p) { const o = p.transform; cab = V(o.position.x, o.position.y, o.position.z); dir = V(0, 0, -1).applyQuaternion(new T.Quaternion(o.orientation.x, o.orientation.y, o.orientation.z, o.orientation.w)); } this.manos = this.lector.leer(frame, ref, this.ses); }
    if (cab) this.usuario(cab, dir, dt); this.mundo.paso(this.t, dt); this.guia.paso(dt, this.mano === 'left');
    const bl = this.firmando && !this.grabando; this.b.forEach(b => b.paso(dt, this.dedos, bl || this.capturando, this.son)); this.borra.paso(dt, this.dedos, false, this.son); this.rueda.paso(dt, this.dedos, this.son);
    for (const e of [...this.esperas]) { if (!this.esperas.includes(e)) continue; let r; try { r = e.prueba(dt); } catch (x) { this.esperas = this.esperas.filter(q => q !== e); e.no(x); continue; } if (r !== undefined) { this.esperas = this.esperas.filter(q => q !== e); e.si(r); } }
    this.r.render(this.esc, this.cam);
  }
  usuario(c, dir, dt) {
    const h = V(dir.x, 0, dir.z); if (h.lengthSq() < .05) h.copy(this.fr || V(0, 0, -1)); h.normalize(); this.fr = (this.fr || h.clone()).lerp(h, Math.min(1, dt * 3)).normalize(); this.cab = c;
    if (!this.fijado) { this.asenta = (this.asenta || 0) + dt; if (this.asenta > .35 && c.y > .3) { this.fijado = true; this.asenta = 0; this.colocar(c, h, true); } }
    else { // si se sienta, se para o se mueve, el espacio lo sigue con calma
      const lejos = Math.hypot(c.x - this.meta.x, c.z - this.meta.z) > .45 || Math.abs(c.y - this.meta.y) > .16 || h.angleTo(V(-Math.sin(this.meta.a), 0, -Math.cos(this.meta.a))) > 1.25; this.desv = lejos ? (this.desv || 0) + dt : 0; if (this.desv > 1.3 && !this.firmando) { this.colocar(c, this.fr); this.desv = 0; }
      const k = Math.min(1, dt * 3), s = this.sitio; s.position.x += (this.meta.x - s.position.x) * k; s.position.y += (this.meta.y - s.position.y) * k; s.position.z += (this.meta.z - s.position.z) * k; let da = this.meta.a - s.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); s.rotation.y += da * k;
    }
    this.sitio.updateMatrixWorld(true); this.dedos = []; let mejor = null; this.vistas = {}; const zona = {};
    for (const l of ['left', 'right']) {
      const q = this.manos[l], m = this.m3[l]; m.o.visible = !!q; if (!q) continue; m.huesos(q); const v = aVista(q, [this.fr.x, 0, this.fr.z], l === 'left'); this.vistas[l] = v; const me = medir(v); this.dedos.push({ lado: l, p: V(...q[9]), recto: me.dedo.i.pip < 58 });
      const w = q[0], alto = w[1] - (c.y - .5), fr = (w[0] - c.x) * this.fr.x + (w[2] - c.z) * this.fr.z; if (alto > 0 && fr > .1 && fr < .75) zona[l] = alto; if (zona[l] !== undefined && (mejor === null || zona[l] > zona[mejor])) mejor = l;
    }
    if (mejor && mejor !== this.mano && !this.capturando) { const otra = zona[this.mano]; this.cambio = otra === undefined || zona[mejor] > otra + .12 ? (this.cambio || 0) + dt : 0; if (this.cambio > .35) { this.mano = mejor; this.cambio = 0; this.alCambiar?.(); } } else this.cambio = 0;
    this.enZona = zona[this.mano] !== undefined; this.tZona = this.enZona ? .3 : (this.tZona || 0) - dt; const cerca = this.dedos.some(d => d.recto && this.b.some(b => b.o.visible && b.o.getWorldPosition(V()).distanceTo(d.p) < .15)); this.firmando = this.practica && this.tZona > 0 && (!cerca || this.sosten > 0); const s = this.mano === 'left' ? 1 : -1; this.gx = (this.gx ?? s * .2) + (s * .2 - (this.gx ?? s * .2)) * Math.min(1, dt * 4); this.guia.o.position.set(this.centrada ? 0 : this.gx, -.185, -.56);
    for (const l of ['left', 'right']) this.m3[l].tenir(this.practica && l === this.mano && this.enZona ? this.col : null, dt);
  }

  // --- tableros
  cartel(tit, sub, extra = {}) { this.tab.malla.visible = true; this.tab.dibuja(JSON.stringify([tit, sub, extra]), (g, W, H) => { const p = extra.barra !== undefined; texto(g, tit, W / 2, H * (p ? .28 : .36), W * .9, H * (p ? .24 : .42), p ? 92 : 112, C.tinta); texto(g, sub, W / 2, H * (p ? .54 : .7), W * .88, H * (p ? .2 : .32), p ? 50 : 60, C.suave, 'center', 600); if (p) { g.fillStyle = C.cielo; g.beginPath(); g.roundRect(W * .14, H * .76, W * .72, 34, 17); g.fill(); g.fillStyle = C.verde; g.beginPath(); g.roundRect(W * .14, H * .76, Math.max(34, W * .72 * extra.barra), 34, 17); if (extra.barra > 0) g.fill(); } }); }
  // tarjeta de una letra: izquierda la letra y su imagen, derecha una sola indicación
  tarjeta(o) {
    const n = Math.round((o.avance || 0) * 24); this.tab.malla.visible = true; this.tab.dibuja(JSON.stringify([o.letra, o.foto, o.arriba, o.txt, o.color, n]), (g, W, H) => {
      const cx = H * .52; g.fillStyle = C.cielo; g.beginPath(); g.roundRect(H * .07, H * .07, H * .86 + (o.foto ? H * .1 : 0), H * .86, 40); g.fill();
      if (o.foto) { const i = this.fotos[o.letra]; g.save(); g.beginPath(); g.roundRect(H * .07, H * .07, H * .96, H * .86, 40); g.clip(); if (this.mano === 'left') { g.translate(H * 1.2, 0); g.scale(-1, 1); g.drawImage(i, H * .2, H * .13, H * .82, H * .82); } else g.drawImage(i, H * .2, H * .13, H * .82, H * .82); g.restore(); texto(g, o.letra, H * .12, H * .21, H * .4, H * .3, 118, C.tinta, 'left'); }
      else texto(g, o.letra, cx - H * .02, H * .5, H * .8, H * .8, 330, C.tinta);
      const x0 = H * 1.12, w = W - x0 - H * .08, xc = x0 + w / 2; if (o.arriba) texto(g, o.arriba, xc, H * .15, w, H * .14, 44, C.suave, 'center', 600); texto(g, o.txt, xc, H * .49, w, H * .48, 84, o.color || C.tinta);
      g.lineWidth = 26; g.lineCap = 'round'; g.strokeStyle = C.cielo; g.beginPath(); g.moveTo(x0 + 20, H * .87); g.lineTo(x0 + w - 20, H * .87); g.stroke(); if (n) { g.strokeStyle = C.verde; g.beginPath(); g.moveTo(x0 + 20, H * .87); g.lineTo(x0 + 20 + (w - 40) * n / 24, H * .87); g.stroke(); }
    });
  }
  // estados: ok, no (sin verificar o saltada), ya (actual), '' por hacer
  casillas(l, est) { this.tira.malla.visible = !!l; if (!l) return; this.tira.dibuja(JSON.stringify([l, est]), (g, W, H) => { const n = l.length, a = Math.min(H * .94, (W - 40) / n - 12), t = n * (a + 12) - 12; l.forEach((c, i) => { const x = (W - t) / 2 + i * (a + 12), e = est[i]; g.fillStyle = e === 'ok' ? C.verde : e === 'no' ? C.gris : e === 'ya' ? C.anil : C.cielo; g.beginPath(); g.roundRect(x, (H - a) / 2, a, a, 22); g.fill(); texto(g, c, x + a / 2, H / 2, a * .86, a, a * .6, e ? '#fff' : C.tinta); }); }, null); }

  // --- una seña. Devuelve 'ok' | 'sinver' | 'saltar' | 'ayuda'
  async sena(letra, { foto = true, arriba = '', boton2 = null, demora = 0, inicio = 0 } = {}) {
    this.practica = true; this.letraActual = letra; this.col = null; let hold = 0, gracia = 0, tz = inicio, sin = 0, votos = {}, trazo = null, listo = 0, nerv = 0, ant = null, res, avisoT = 0, aviso = '', desde = this.t; const mov = MOVIMIENTO.includes(letra);
    const conf = MOVIMIENTO.includes(letra) && !BASE[letra] ? false : !!this.R.grupo(letra), carta = (txt, color, avance = 0) => this.tarjeta({ letra, foto: foto || this.t < this.verHasta, arriba, txt, color, avance });
    const bot = () => { const s = tz >= INTENTOS * 5; this.botones(boton2 && [boton2[0], () => { boton2[1] ? res = boton2[1] : this.salirLobby = true; }, false], s ? ['Saltar', () => res = 'saltar', false] : foto ? ['Lobby', () => this.salirLobby = true, false] : null); };
    try {
      return await this.hasta(dt => {
        bot(); if (this.salirLobby) { this.salirLobby = false; throw new Salir('lobby'); } if (res) return res; const v = this.vistas[this.mano];
        if (!v || !this.enZona) { hold = 0; this.sosten = 0; listo = 0; trazo = null; votos = {}; this.col = null; sin += dt; carta(!v && !Object.keys(this.vistas).length ? 'Muestra tus manos frente a ti' : foto ? TEXTO[letra] : 'Levanta la mano y haz la seña', C.tinta); return; }
        sin = 0; tz += dt; this.sosten = hold; const e = this.R.evaluar(letra, v), ayuda = this.t - desde > demora || foto;
        // ¿la mano tiembla o salta? entonces el visor no la ve bien
        const p = e.m.pulgar.punta; if (ant) { const d = Math.hypot(p[0] - ant[0], p[1] - ant[1], p[2] - ant[2]); nerv += ((d > .16 ? 1 : 0) - nerv) * Math.min(1, dt * 3); } ant = p;
        if (trazo) {
          const r = trazo.paso(this.t, v); this.col = { t: true, i: true, m: true, r: true, p: true }; if (r.roto) { trazo = null; listo = 0; aviso = `Mantén la forma de la ${BASE[letra] || letra} mientras te mueves`; avisoT = this.t + 2; return; }
          if (r.hecho) { if (conf && !votos.ok) return 'sinver'; return 'ok'; } if (this.t - trazo.ini > 5.5) { tz += 3; trazo.ini = this.t; }
          carta({ J: 'Ahora dibuja la J', LL: 'Ahora deslízala hacia afuera', 'Ñ': 'Ahora gira la muñeca, ida y vuelta', RR: 'Ahora deslízala hacia afuera', Z: 'Ahora dibuja la Z' }[letra], C.verde, r.avance); return;
        }
        this.col = ayuda ? { ...e.ok } : null;
        if (e.bien) {
          gracia = .18; if (conf) { const c = this.R.comparar(letra, v); votos[c.r] = (votos[c.r] || 0) + 1; if (c.r === 'otra') { votos.con = c.letras[0]; } }
          const c = conf ? this.R.comparar(letra, v).r : 'libre', frena = c === 'otra' || c === 'lejos'; if (frena) { hold = Math.max(0, hold - dt); const k = votos.con || ''; carta(c === 'otra' ? `Se parece más a la ${k}. ${TEXTO[letra]}` : 'Casi. Ajusta un poco el pulgar', C.naranja, hold / MANTENER); return; }
          if (!hold) this.son.forma(); hold += dt; if (mov) { if (hold > .3) { trazo = new Trazo(this.R, letra); trazo.ini = this.t; votos.ok = !conf || (votos.bien || 0) > 6; this.son.tic(); } } else if (hold >= MANTENER) { if (!conf) return 'ok'; return (votos.bien || 0) > 20 ? 'ok' : 'sinver'; }
          carta(mov ? 'Bien. Prepárate para moverla' : '¡Así! Mantenla', C.verde, mov ? 0 : hold / MANTENER);
        } else {
          gracia -= dt; if (gracia > 0 && hold > 0) return; hold = Math.max(0, hold - dt * 2); if (!hold) votos = {};
          carta(this.t < avisoT ? aviso : nerv > .35 ? 'No veo bien tu mano. Aléjala un poco y gírala despacio' : ayuda ? e.consejo : 'Recuerda la seña', ayuda ? C.naranja : C.tinta, hold / MANTENER);
        }
      });
    } finally { this.practica = false; this.col = null; }
  }
  porque(l) { const c = this.R.faltan(l); return c.length ? `Se parece, pero sin grabaciones no puedo confirmar la ${l}` : `El visor no distingue bien la ${l}`; }
  async aviso(l, r, foto) {
    if (r === 'ok') { this.son.bien(); this.tarjeta({ letra: l, foto, txt: '¡Muy bien!', color: C.verde, avance: 1 }); this.guia.ver(false); await this.pausa(1.1); }
    else { this.son.neutro(); this.tarjeta({ letra: l, foto, txt: r === 'sinver' ? (foto ? this.porque(l) : `La ${l} queda sin confirmar`) : 'La repasamos después', color: C.suave }); await this.pausa(r === 'sinver' && foto ? 2.8 : 1.3); }
  }

  // --- aprender una letra: demostración, imitación, corrección y aprobación
  async aprender(l, arriba) {
    let r, tz = 0; do {
      const g = this.guia; this.centrada = true; g.letra(l); g.ver(true); g.lado(false); this.botones(); this.tarjeta({ letra: l, foto: true, arriba, txt: 'Mira', color: C.anil }); this.son.tic(); await this.pausa(MOVIMIENTO.includes(l) ? 3 : 1.7);
      g.lado(true); this.tarjeta({ letra: l, foto: true, arriba, txt: 'Así se ve desde tu lado', color: C.anil }); await this.pausa(MOVIMIENTO.includes(l) ? 3 : 1.8); this.centrada = false;
      const t0 = this.t; r = await this.sena(l, { arriba, boton2: ['Ver otra vez', 'ayuda'], inicio: tz }); if (r === 'ayuda') tz += Math.min(8, this.t - t0);
    } while (r === 'ayuda');
    this.botones(); if (E.letra[l] !== 'ok' || r === 'ok') E.letra[l] = r === 'ok' ? 'ok' : r === 'sinver' ? 'sinver' : 'pend'; guardar(); await this.aviso(l, r, true); this.guia.ver(false);
  }
  // Pide una lista de señas sin mostrar el dibujo
  async pedir(lista, arriba, { tira = true, ocultas = false, inicio = 0, alPaso } = {}) {
    const est = lista.map((_, i) => i < inicio ? 'ok' : ''); let limpio = true;
    for (let i = inicio; i < lista.length; i++) {
      const l = lista[i]; est[i] = 'ya'; this.casillas(tira ? lista : lista.map((x, k) => k <= i ? x : '·'), est); let r; this.verHasta = 0; this.guia.ver(false);
      do { r = await this.sena(l, { foto: false, arriba, boton2: ['Ver ayuda', 'ayuda'], demora: 3 }); if (r === 'ayuda') { this.verHasta = this.t + AYUDA; this.guia.letra(l); this.guia.lado(true); this.guia.ver(true); this.hasta(() => this.t > this.verHasta ? true : undefined).then(() => this.guia.ver(false), () => { }); } } while (r === 'ayuda');
      this.guia.ver(false); est[i] = r === 'ok' ? 'ok' : 'no'; if (r !== 'ok') { limpio = false; if (r === 'saltar' && E.letra[l] === 'ok') E.letra[l] = 'pend'; } else E.letra[l] = 'ok'; guardar(); this.casillas(tira ? lista : lista.map((x, k) => k <= i ? x : '·'), est); this.botones();
      if (r === 'ok') { this.son.bien(); this.tarjeta({ letra: l, foto: false, arriba, txt: '¡Bien!', color: C.verde, avance: 1 }); await this.pausa(.65); } else await this.aviso(l, r, false); alPaso?.(i + 1);
    } return limpio;
  }
  async anuncio(t, s, b = null) { this.botones(); this.cartel(t, s); if (b) await this.elegir(b); else await this.pausa(2.4); this.botones(); }

  // --- lobby
  async lobby() {
    this.practica = false; this.salirLobby = false; this.guia.ver(false); this.casillas(null); this.rueda.o.visible = false; this.borra.poner(''); const ok = LETRAS.filter(l => E.letra[l] === 'ok').length, pen = LETRAS.filter(l => E.letra[l] && E.letra[l] !== 'ok').length, nuevo = !Object.keys(E.letra).length && !E.tutorial;
    this.cartel(nuevo ? '¡Te damos la bienvenida!' : E.final ? `¡Lo lograste, ${E.nombre}!` : '¡Hola de nuevo!', nuevo ? 'Aprende el abecedario LESSA con tus manos' : `${ok} de 30 letras${pen ? ` · ${pen} por repasar` : ''}${E.nivel < 6 ? ` · Nivel ${E.nivel + 1}` : ''}`, { barra: ok / 30 });
    const r = await this.elegir(nuevo ? 'Comenzar' : 'Continuar', 'Tutorial'); this.botones(); if (r === 1 || !E.tutorial) { await this.tutorial(); E.tutorial = true; guardar(); if (r === 1) return; } await this.curso();
  }
  async tutorial() { // menos de 30 segundos: cada paso avanza solo aunque no se complete
    const lim = async (f, s) => { const fin = this.t + s; await this.hasta(() => f() || this.t > fin ? true : undefined); };
    this.cartel('Levanta tus manos', 'Míralas frente a ti'); let q = 0; await lim(() => { q = this.enZona ? q + .014 : 0; return q > .9; }, 7); this.son.forma(); await this.pausa(.5);
    this.practica = true; this.letraActual = 'A'; this.guia.letra('A'); this.guia.lado(true); this.guia.ver(true); let n = 0; await lim(() => { const v = this.vistas[this.mano]; if (!v || !this.enZona) { this.col = null; this.tarjeta({ letra: 'A', foto: true, arriba: 'Verde está bien, naranja se ajusta', txt: 'Cierra el puño y separa el pulgar' }); return; } const e = this.R.evaluar('A', v); this.col = e.ok; n = e.bien ? n + 1 / 72 : 0; this.tarjeta({ letra: 'A', foto: true, arriba: 'Verde está bien, naranja se ajusta', txt: e.bien ? '¡Así! Mantenla' : e.consejo, color: e.bien ? C.verde : C.naranja, avance: n / .8 }); return n > .8; }, 11);
    this.practica = false; this.col = null; this.guia.ver(false); this.son.bien(); this.cartel('Baja la mano y toca el botón', 'Empújalo con el índice'); let b = false; this.botones(['Listo', () => b = true]); await lim(() => b, 8); this.botones();
  }

  // --- curso por niveles
  async curso() {
    while (E.nivel < 6) {
      const n = E.nivel, L = NIVELES[n];
      if (E.fase === 'letras') { if (!E.paso) await this.anuncio(`Nivel ${n + 1}`, L.join('   ')); while (E.paso < 5) { const l = L[E.paso]; this.casillas(L, L.map((x, i) => i < E.paso ? (E.letra[x] === 'ok' ? 'ok' : 'no') : i === E.paso ? 'ya' : '')); await this.aprender(l, `Nivel ${n + 1} · Letra ${E.paso + 1} de 5`); E.paso++; guardar(); } this.casillas(null); E.fase = 'memoria'; E.paso = 0; guardar(); }
      if (E.fase === 'memoria') { this.casillas(null); await this.anuncio('Desafío: de memoria', 'Verás la letra. Tú haces la seña.', 'Empezar'); const o = [3, 0, 4, 1, 2].map(i => L[(i + n) % 5]); await this.pedir(o, 'De memoria', { tira: false, inicio: E.paso, alPaso: i => { E.paso = i; guardar(); } }); E.fase = 'orden'; E.paso = 0; guardar(); }
      if (E.fase === 'orden') { this.casillas(null); await this.anuncio('Desafío: en orden', 'Haz las cinco letras del nivel seguidas.', 'Empezar'); await this.pedir(L, 'En orden', { inicio: E.paso, alPaso: i => { E.paso = i; guardar(); } }); E.fase = 'palabra'; E.paso = 0; guardar(); }
      if (E.fase === 'palabra') { this.casillas(null); await this.anuncio(`Deletrea: ${PALABRAS[n]}`, 'Seña por seña', 'Empezar'); await this.pedir(enSenas(PALABRAS[n]), `Deletrea ${PALABRAS[n]}`, { inicio: E.paso, alPaso: i => { E.paso = i; guardar(); } }); }
      E.nivel++; E.fase = 'letras'; E.paso = 0; guardar(); this.son.nivel(); this.mundo.celebrar(); this.cartel(`¡Nivel ${n + 1} completo!`, n < 5 ? `Se abrió el nivel ${n + 2}` : 'Terminaste el abecedario'); await this.pausa(1.2); this.casillas(null); await this.elegir('Seguir', 'Lobby').then(r => { this.botones(); if (r) throw new Salir('lobby'); });
    }
    const pen = LETRAS.filter(l => E.letra[l] !== 'ok' && !(E.letra[l] === 'sinver' && this.R.faltan(l).length)); if (pen.length) { await this.anuncio('Repasemos', `Te quedan ${pen.length}: ${pen.join(', ')}`, 'Empezar'); for (const l of pen) await this.aprender(l, 'Repaso'); }
    await this.retoFinal();
  }
  async retoFinal() {
    let nom = ''; this.casillas(null); this.rueda.o.visible = true; this.practica = false; let fin = false;
    try {
      await this.hasta(() => {
        this.cartel(nom || 'Tu nombre', nom ? 'Toca la última letra para borrarla' : 'Empuja la rueda con el índice'); if (nom && this.borra.rot !== nom.at(-1) + nom.length) { this.borra.poner(nom.at(-1) + nom.length, false, () => { nom = nom.slice(0, -1); if (!nom) this.borra.poner(''); }); this.borra.t.clave = ''; this.borra.t.dibuja('x' + nom, (g, W, H) => texto(g, nom.at(-1), W / 2, H / 2, W, H, H * .8, C.anil), null); }
        this.botones(['Poner letra', () => { if (nom.length < 12) nom += this.rueda.letra; }], nom.length > 1 ? ['Listo', () => fin = true, true] : null); return fin || undefined;
      });
    } finally { this.rueda.o.visible = false; this.borra.poner(''); this.botones(); }
    const s = enSenas(nom); await this.anuncio('Reto final', `Deletrea tu nombre: ${nom}`, 'Empezar'); const limpio = await this.pedir(s, 'Tu nombre'); E.nombre = nom; E.final = true; guardar(); this.son.nivel(); this.mundo.celebrar(); this.guia.ver(false);
    this.cartel(nom, limpio ? '¡Deletreaste tu nombre en LESSA!' : 'Completaste el reto. Las casillas grises no se pudieron confirmar'); await this.pausa(5.5); await this.elegir('Lobby'); this.botones(); this.casillas(null);
  }

  // --- grabar posturas correctas de una persona que sabe LESSA
  async grabar() {
    this.grabando = true; const G = propias(), L = GRUPOS.flat(); let i = 0; this.cartel('Grabar señas', 'Para una persona que sabe LESSA. Son 11 letras.'); await this.elegir('Empezar'); this.botones();
    while (i < L.length) {
      const l = L[i], g = this.R.grupo(l); this.casillas(g, g.map(x => x === l ? 'ya' : (G[x]?.v?.length ? 'ok' : ''))); this.guia.letra(l); this.guia.lado(false); this.guia.ver(false);
      this.tarjeta({ letra: l, foto: true, arriba: `Letra ${i + 1} de ${L.length}`, txt: G[l]?.v?.length ? 'Ya está grabada. Puedes repetirla' : 'Toca Grabar y haz la seña 5 veces' }); const r = await this.elegir(G[l]?.v?.length ? 'Repetir' : 'Grabar', G[l]?.v?.length ? 'Siguiente' : 'Omitir'); this.botones(); if (r) { i++; continue; }
      const v = []; this.capturando = true; try {
        for (let k = 0; k < 5; k++) {
          const f = this.t + (k ? 1.6 : 3); await this.hasta(() => { this.tarjeta({ letra: l, foto: true, arriba: `Toma ${k + 1} de 5`, txt: k ? 'Relaja la mano y vuelve a hacerla' : `Prepárate… ${Math.ceil(f - this.t)}`, color: C.anil }); return this.t >= f || undefined; });
          const c = []; let t0 = 0; await this.hasta(dt => { const q = this.vistas[this.mano]; if (!q || !this.enZona) { this.tarjeta({ letra: l, foto: true, arriba: `Toma ${k + 1} de 5`, txt: 'Muestra la mano frente a ti', color: C.naranja }); c.length = 0; t0 = 0; return; } t0 += dt; c.push(rasgos(g, medir(q))); this.tarjeta({ letra: l, foto: true, arriba: `Toma ${k + 1} de 5`, txt: 'Quieta…', color: C.verde, avance: t0 / .8 }); return t0 > .8 || undefined; });
          v.push(c[0].map((_, j) => +(c.map(x => x[j]).sort((a, b) => a - b)[c.length >> 1]).toFixed(4))); this.son.tic();
        }
      } finally { this.capturando = false; }
      G[l] = { v }; guardarPropias(G); this.R.G = { ...this.R.G, ...G }; const mal = this.R.conflictos(l); this.son.bien(); this.tarjeta({ letra: l, foto: true, txt: mal.length ? `El visor la confunde con ${mal.join(' y ')}. Repítela más marcada` : 'Grabada', color: mal.length ? C.naranja : C.verde, avance: 1 }); await this.pausa(mal.length ? 3.2 : 1.2); if (!mal.length) i++;
    }
    this.casillas(null); this.cartel('Grabación terminada', 'Al salir puedes descargar el archivo para compartirlo'); await this.elegir('Salir'); this.botones(); this.grabando = false;
  }
}
