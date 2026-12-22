// Datos de las 30 letras: niveles, textos y reglas de la mano.
export const LETRAS = 'A B C CH D E F G H I J K L LL M N Ñ O P Q R RR S T U V W X Y Z'.split(' ');
export const NIVELES = [0, 1, 2, 3, 4, 5].map(i => LETRAS.slice(i * 5, i * 5 + 5));
export const PALABRAS = ['CADA', 'CAFÉ', 'CALLE', 'NIÑO', 'TORRE', 'MAÍZ'];
// Letras que se confunden entre sí. Solo se aprueban comparándolas con grabaciones de todo su grupo.
export const GRUPOS = [['M', 'N', 'S', 'T'], ['R', 'U', 'V'], ['H', 'CH'], ['K', 'P']];
export const BASE = { J: 'I', LL: 'L', 'Ñ': 'N', RR: 'R' }; // letras con movimiento que parten de otra postura
export const MOVIMIENTO = ['J', 'LL', 'Ñ', 'RR', 'Z'];
export const DIFICILES = ['M', 'N', 'Ñ', 'S', 'T', 'R', 'RR', 'U', 'V', 'H', 'CH', 'K', 'P'];
export const archivo = l => (l === 'Ñ' ? 'NN' : l);

export const TEXTO = {
  A: 'Cierra el puño y separa el pulgar', B: 'Cuatro dedos rectos, pulgar sobre la palma', C: 'Curva la mano en forma de C',
  CH: 'Índice y medio al frente, pulgar arriba', D: 'Índice arriba, el pulgar toca el medio', E: 'Dobla los dedos, pulgar debajo',
  F: 'Une índice y pulgar, abre los otros tres', G: 'Índice horizontal, pulgar extendido', H: 'Índice y medio horizontales, pulgar recogido',
  I: 'Solo el meñique arriba', J: 'Como la I, dibuja una J con el meñique', K: 'Índice arriba, medio al frente, pulgar entre los dos',
  L: 'Índice arriba y pulgar a un lado', LL: 'Haz la L y deslízala hacia afuera', M: 'Tres dedos cubren el pulgar', N: 'Dos dedos cubren el pulgar',
  'Ñ': 'Haz la N y gira la muñeca, ida y vuelta', O: 'Junta los dedos con el pulgar', P: 'Palma abajo, índice al frente, medio hacia abajo',
  Q: 'Índice y pulgar hacia abajo', R: 'Cruza índice y medio', RR: 'Haz la R y deslízala hacia afuera', S: 'Puño con el pulgar por delante',
  T: 'El pulgar asoma entre índice y medio', U: 'Índice y medio rectos y juntos', V: 'Índice y medio separados', W: 'Tres dedos separados',
  X: 'Índice en forma de gancho', Y: 'Extiende pulgar y meñique', Z: 'Dibuja una Z con el índice'
};
// Estado de cada dedo [índice, medio, anular, meñique]: r recto, c cerrado, u curvo, e doblado como en la E,
// g gancho, o en círculo, d curvo hacia el pulgar, l apunta (recto sin importar el nudillo)
// p: regla del pulgar. a: a dónde apunta el índice en vez de a dónde apunta la mano (x hacia el otro lado del cuerpo, y arriba, z al frente).
export const REGLA = {
  A: { f: 'cccc', p: 'fuera' }, B: { f: 'rrrr', p: 'cruzado', juntos: 'im mr rp' }, C: { f: 'uuuu', p: 'opuesto' },
  CH: { f: 'llcc', p: 'fuera', a: [1, .1, 0], juntos: 'im' }, D: { f: 'rddd', p: 'tocaMedio' }, E: { f: 'eeee', p: 'cruzado' },
  F: { f: 'xrrr', p: 'tocaIndice' }, G: { f: 'lccc', p: 'libre', a: [1, .05, 0] }, H: { f: 'llcc', p: 'recogido', a: [1, .1, 0], juntos: 'im' },
  I: { f: 'cccr', p: 'cruzado' }, K: { f: 'rlcc', p: 'entreMedio', angulo: 1 }, L: { f: 'rccc', p: 'fuera' },
  M: { f: 'cccc', p: 'bajoTres' }, N: { f: 'cccc', p: 'bajoDos' }, O: { f: 'oooo', p: 'tocaPuntas' },
  P: { f: 'llcc', p: 'entreMedio', a: [.8, -.15, .4], angulo: 1 }, Q: { f: 'lccc', p: 'libre', a: [.15, -1, 0] },
  R: { f: 'rrcc', p: 'cruzado', cruz: 1 }, S: { f: 'cccc', p: 'delante' }, T: { f: 'cccc', p: 'bajoUno' },
  U: { f: 'rrcc', p: 'cruzado', juntos: 'im' }, V: { f: 'rrcc', p: 'cruzado', separados: 'im' }, W: { f: 'rrrc', p: 'cruzado', separados: 'im mr' },
  X: { f: 'gccc', p: 'cruzado' }, Y: { f: 'cccr', p: 'fuera' }, Z: { f: 'rccc', p: 'cruzado' }
};
for (const [k, b] of Object.entries(BASE)) REGLA[k] = REGLA[b];

// Convierte un texto en señas: dos L seguidas son LL, dos R son RR y C+H es CH.
export function enSenas(t) {
  const s = t.toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'Ñ').replace(/[^A-ZÑ]/g, '');
  return s.match(/CH|LL|RR|[A-ZÑ]/g) || [];
}
