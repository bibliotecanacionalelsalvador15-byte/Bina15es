// Progreso y grabaciones en este visor. Si el navegador no deja guardar, sigue funcionando sin memoria.
const K = 'lessa.progreso.1', KG = 'lessa.grabaciones.1';
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const pon = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const inicial = () => ({ letra: {}, nivel: 0, fase: 'letras', paso: 0, tutorial: false, nombre: '', final: false });
export let E = { ...inicial(), ...lee(K, {}) };
export const guardar = () => pon(K, E);
export const reiniciar = () => { E = inicial(); guardar(); };
export const propias = () => lee(KG, {});
export const guardarPropias = g => pon(KG, g);
export async function grabaciones() { // las del sitio valen para todos; las de este visor tienen prioridad
  let s = {}; try { const r = await fetch('datos/grabaciones.json', { cache: 'no-cache' }); if (r.ok) s = await r.json(); } catch { }
  return { ...s, ...propias() };
}
