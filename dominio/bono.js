// Cálculo puro del bono: lo usa la hoja (Apps Script) y lo prueban los tests (node).
const TODOS = 'Todos';

// Fechas como 'AAAA-MM-DD' para comparar por día sin líos de zona horaria.
// El bono va para arriba y para abajo: «bono» es el total en juego (200 = de −100 a +100) y cada
// falta quita su peso sobre ese total. Lo de referidos es fijo: las faltas no lo tocan.
function calcularResumen(personas, pesos, faltas, desde, hasta, porReferido = {}) {
  const vigentes = faltas.filter((f) => {
    const dia = f.fecha || f.registro;
    return !f.anulada && dia >= desde && dia <= hasta;
  });
  vigentes.forEach((f) => {
    if (!(f.gravedad in pesos)) throw new Error(`La gravedad «${f.gravedad}» no está en la pestaña Pesos.`);
  });

  const centimos = (n) => Math.round(n * 100) / 100 + 0; // + 0: sin «−0» en la hoja
  return personas.map(({ nombre, bono, rol }) => {
    const suyas = vigentes.filter((f) => f.afecta.includes(TODOS) || f.afecta.includes(nombre));
    const descuento = Math.min(1, suyas.reduce((suma, f) => suma + pesos[f.gravedad], 0));
    // shortcut: un referido cuenta si sigue en la lista al calcular, sin fechas de entrada o salida; la historia queda en las copias «Pagado».
    const refirioA = personas.filter((p) => p.refirio === nombre && p.nombre !== nombre).map((p) => p.nombre);
    const porReferidos = refirioA.length * (porReferido[rol] || 0);
    const bonoDelMes = bono === null ? null : centimos(bono * (0.5 - descuento)); // sin monto todavía: solo el descuento
    return {
      nombre,
      bono,
      descuento,
      bonoDelMes,
      porReferidos,
      total: bonoDelMes === null ? null : centimos(bonoDelMes + porReferidos),
      faltas: suyas.map((f) => ({ fecha: f.fecha || f.registro, gravedad: f.gravedad, detalle: f.detalle })),
      refirioA,
    };
  });
}

// Un nombre o un rol mal escrito dejaría un referido sin pagar en silencio: la hoja muestra estos avisos.
function avisosDeReferidos(personas, porReferido) {
  const porNombre = new Map(personas.map((p) => [p.nombre, p]));
  return personas.filter((p) => p.refirio).flatMap((p) => {
    const quien = porNombre.get(p.refirio);
    if (p.refirio === p.nombre) return [`${p.nombre} figura como referido de sí mismo: no se paga.`];
    if (!quien) return [`«${p.refirio}», quien refirió a ${p.nombre}, no está en la lista: no se le paga.`];
    if (!(quien.rol in porReferido)) return [`${quien.nombre} refirió a ${p.nombre}, pero el rol «${quien.rol}» no está en la pestaña Referidos: no se le paga.`];
    return [];
  });
}

// Valida lo que llega de afuera (la página está abierta a quien tenga el enlace) y normaliza.
// El mensaje es para Marcos: la página lo muestra tal cual.
class FaltaInvalida extends Error {}

function registrarFalta(entrada, { personas, gravedades, lugares, hoy, abiertoDesde }) {
  if (!entrada.id) throw new FaltaInvalida('No se pudo preparar la falta: recarga la página.');
  if (!gravedades.includes(entrada.gravedad)) throw new FaltaInvalida('Elige la gravedad.');
  if (!lugares.includes(entrada.lugar)) throw new FaltaInvalida('Elige el lugar.');
  const detalle = String(entrada.detalle || '').trim();
  if (!detalle) throw new FaltaInvalida('Escribe qué pasó.');
  if (detalle.length > 2000) throw new FaltaInvalida('El texto de qué pasó es muy largo: resúmelo.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entrada.fecha || '')) throw new FaltaInvalida('Elige la fecha de la falta.');
  if (entrada.fecha > hoy) throw new FaltaInvalida('La fecha de la falta no puede ser futura.');
  if (entrada.fecha < abiertoDesde) throw new FaltaInvalida('Esa fecha es de un período que ya se pagó.');
  if (!Array.isArray(entrada.afecta) || !entrada.afecta.length) throw new FaltaInvalida('Elige a quién afecta.');
  const ajeno = entrada.afecta.find((p) => !personas.includes(p));
  if (ajeno) throw new FaltaInvalida(`«${ajeno}» no está en la lista de personas.`);
  // En el orden de la lista; «a todos» se guarda con nombres para no tocar a quien entre después.
  const afecta = personas.filter((p) => entrada.afecta.includes(p));
  return {
    id: entrada.id,
    gravedad: entrada.gravedad,
    lugar: entrada.lugar,
    afecta,
    aTodos: afecta.length === personas.length,
    detalle,
    fecha: entrada.fecha,
    segundos: Number.isFinite(entrada.segundos) && entrada.segundos >= 0 ? Math.round(entrada.segundos) : '',
  };
}

// Al cerrar un período: el nuevo empieza al día siguiente y corta el mismo día del mes siguiente
// (fin de mes si el corte era fin de mes, o si ese día no existe).
function siguientePeriodo(hasta) {
  const [a, m, d] = hasta.split('-').map(Number);
  const finDeMes = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).getUTCDate(); // mes de 1 a 12
  const [a2, m2] = m === 12 ? [a + 1, 1] : [a, m + 1];
  const d2 = d === finDeMes(a, m) ? finDeMes(a2, m2) : Math.min(d, finDeMes(a2, m2));
  const dos = (n) => String(n).padStart(2, '0');
  return {
    desde: new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10),
    hasta: `${a2}-${dos(m2)}-${dos(d2)}`,
  };
}

if (typeof module !== 'undefined') {
  module.exports = { calcularResumen, avisosDeReferidos, registrarFalta, siguientePeriodo, FaltaInvalida, TODOS };
}
