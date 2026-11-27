const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularResumen, TODOS } = require('./bono.js');

const PESOS = { Leve: 0.05, Media: 0.5, Grave: 1 };
// «bono» es el total en juego: 200 quiere decir que se juega de −100 a +100.
const PERSONAS = [{ nombre: 'Pedro', bono: 200 }, { nombre: 'Luis', bono: 200 }];
const DESDE = '2026-11-01';
const HASTA = '2026-11-30';

const falta = (afecta, gravedad, extra = {}) => ({
  fecha: '2026-11-20', registro: '2026-11-20', gravedad, afecta, detalle: 'algo', anulada: '', ...extra,
});
const de = (filas, nombre) => filas.find((f) => f.nombre === nombre);
const resumen = (faltas) => calcularResumen(PERSONAS, PESOS, faltas, DESDE, HASTA);

test('sin faltas gana la mitad de arriba de lo que se juega', () => {
  const pedro = de(resumen([]), 'Pedro');
  assert.equal(pedro.bonoDelMes, 100);
  assert.equal(pedro.descuento, 0);
  assert.deepEqual(pedro.faltas, []);
});

test('cada falta quita su peso sobre todo lo que se juega: leve 10, media 100, grave 200', () => {
  assert.equal(de(resumen([falta(['Pedro'], 'Leve')]), 'Pedro').bonoDelMes, 90);
  assert.equal(de(resumen([falta(['Pedro'], 'Media')]), 'Pedro').bonoDelMes, 0);
  assert.equal(de(resumen([falta(['Pedro'], 'Grave')]), 'Pedro').bonoDelMes, -100);
});

test('los descuentos se suman', () => {
  const pedro = de(resumen([falta(['Pedro'], 'Leve'), falta(['Pedro'], 'Media')]), 'Pedro');
  assert.equal(pedro.bonoDelMes, -10);
});

test('nunca baja de lo que se juega, pero las faltas se siguen listando', () => {
  const pedro = de(resumen([falta(['Pedro'], 'Grave'), falta(['Pedro'], 'Leve')]), 'Pedro');
  assert.equal(pedro.bonoDelMes, -100);
  assert.equal(pedro.descuento, 1);
  assert.equal(pedro.faltas.length, 2);
});

test('cada uno se juega su propio monto', () => {
  const [godoy] = calcularResumen([{ nombre: 'Godoy', bono: 240 }], PESOS, [falta(['Godoy'], 'Leve')], DESDE, HASTA);
  assert.equal(godoy.bonoDelMes, 108);
});

test('una falta solo descuenta a quien afecta', () => {
  assert.equal(de(resumen([falta(['Pedro'], 'Leve')]), 'Luis').bonoDelMes, 100);
});

test('«Todos» afecta a todos, una sola vez aunque también se marque un nombre', () => {
  const filas = resumen([falta([TODOS, 'Pedro'], 'Leve')]);
  assert.equal(de(filas, 'Pedro').bonoDelMes, 90);
  assert.equal(de(filas, 'Luis').bonoDelMes, 90);
});

test('una falta fuera del período no cuenta', () => {
  const pedro = de(resumen([falta(['Pedro'], 'Leve', { fecha: '2026-10-31' })]), 'Pedro');
  assert.equal(pedro.bonoDelMes, 100);
});

test('sin fecha de la falta, cuenta el día en que se registró', () => {
  const pedro = de(resumen([falta(['Pedro'], 'Leve', { fecha: '', registro: '2026-12-01' })]), 'Pedro');
  assert.equal(pedro.bonoDelMes, 100);
});

test('una falta anulada no cuenta ni se lista', () => {
  const pedro = de(resumen([falta(['Pedro'], 'Grave', { anulada: 'Marcos se equivocó de persona' })]), 'Pedro');
  assert.equal(pedro.bonoDelMes, 100);
  assert.deepEqual(pedro.faltas, []);
});

test('el monto se redondea a céntimos', () => {
  const [ana] = calcularResumen([{ nombre: 'Ana', bono: 225 }], PESOS, [falta(['Ana'], 'Leve')], DESDE, HASTA);
  assert.equal(ana.bonoDelMes, 101.25);
});

test('quien no se juega nada queda en 0, nunca en −0', () => {
  const [luis] = calcularResumen([{ nombre: 'Luis', bono: 0 }], PESOS, [falta(['Luis'], 'Grave')], DESDE, HASTA);
  assert.equal(luis.bonoDelMes, 0);
  assert.equal(luis.total, 0);
});

test('una gravedad que no está en la tabla de pesos es un error', () => {
  assert.throws(() => resumen([falta(['Pedro'], 'Gravísima')]), /Gravísima/);
});

test('sin monto, el descuento se calcula igual y el bono del mes y el total quedan vacíos', () => {
  const [ana] = calcularResumen([{ nombre: 'Ana', bono: null }], PESOS, [falta(['Ana'], 'Leve')], DESDE, HASTA);
  assert.equal(ana.descuento, 0.05);
  assert.equal(ana.bonoDelMes, null);
  assert.equal(ana.total, null);
});

// Referidos: un pago fijo al mes por cada persona que trajo y sigue en la lista; depende del rol de quien la trajo.
const POR_REFERIDO = { Montacarguistas: 20, 'Camisa negra': 100 };
const EQUIPO = [
  { nombre: 'Carlos', bono: 200, rol: 'Montacarguistas', refirio: '' },
  { nombre: 'Rafael', bono: 400, rol: 'Camisa negra', refirio: '' },
  { nombre: 'Pedro', bono: 200, rol: 'Montacarguistas', refirio: 'Carlos' },
  { nombre: 'Luis', bono: 0, rol: 'Ayudantes', refirio: 'Carlos' },
  { nombre: 'Ana', bono: 200, rol: 'Montacarguistas', refirio: 'Rafael' },
  { nombre: 'Omar', bono: 0, rol: 'Ayudantes', refirio: '' },
  { nombre: 'Yensel', bono: 0, rol: 'Ayudantes', refirio: 'Omar' },
];
const equipo = (faltas = [], personas = EQUIPO) => calcularResumen(personas, PESOS, faltas, DESDE, HASTA, POR_REFERIDO);

test('cobra por cada referido según su propio rol, no el del referido', () => {
  const carlos = de(equipo(), 'Carlos');
  assert.deepEqual(carlos.refirioA, ['Pedro', 'Luis']);
  assert.equal(carlos.porReferidos, 40);
  assert.equal(carlos.total, 140);
  assert.equal(de(equipo(), 'Rafael').porReferidos, 100);
});

test('lo de referidos es fijo: las faltas no lo tocan', () => {
  const carlos = de(equipo([falta(['Carlos'], 'Grave')]), 'Carlos');
  assert.equal(carlos.bonoDelMes, -100);
  assert.equal(carlos.porReferidos, 40);
  assert.equal(carlos.total, -60);
});

test('si el referido ya no está en la lista, no se paga', () => {
  const sinPedro = EQUIPO.filter((p) => p.nombre !== 'Pedro');
  assert.equal(de(equipo([], sinPedro), 'Carlos').porReferidos, 20);
});

test('un rol que no está en la tabla de referidos no cobra por referir', () => {
  const omar = de(equipo(), 'Omar');
  assert.deepEqual(omar.refirioA, ['Yensel']);
  assert.equal(omar.porReferidos, 0);
});

// registrarFalta: valida lo que llega de afuera (página abierta) y lo deja listo para guardar.
const { registrarFalta } = require('./bono.js');
const CONTEXTO = { personas: ['Pedro', 'Luis'], gravedades: Object.keys(PESOS), lugares: ['A', 'B', 'C', 'D', 'E'], hoy: '2026-11-16', abiertoDesde: '2026-11-01' };
const entrada = (extra = {}) => ({
  id: 'abc', gravedad: 'Media', lugar: 'B', afecta: ['Pedro'], detalle: ' Llegó tarde ', fecha: '2026-11-16', segundos: 12, ...extra,
});

test('registrarFalta deja la falta lista para guardar', () => {
  assert.deepEqual(registrarFalta(entrada(), CONTEXTO), {
    id: 'abc', gravedad: 'Media', lugar: 'B', afecta: ['Pedro'], aTodos: false, detalle: 'Llegó tarde', fecha: '2026-11-16', segundos: 12,
  });
});

test('marcar a todos guarda a cada persona de la lista de hoy y queda señalada como «a todos»', () => {
  const falta = registrarFalta(entrada({ afecta: ['Luis', 'Pedro'] }), CONTEXTO);
  assert.deepEqual(falta.afecta, ['Pedro', 'Luis']);
  assert.equal(falta.aTodos, true);
});

test('rechaza a alguien que no está en la lista de personas', () => {
  assert.throws(() => registrarFalta(entrada({ afecta: ['Pedro', 'Mario'] }), CONTEXTO), /«Mario» no está en la lista/);
});

test('rechaza una falta que no afecta a nadie', () => {
  assert.throws(() => registrarFalta(entrada({ afecta: [] }), CONTEXTO), /Elige a quién afecta/);
});

test('la fecha de la falta es obligatoria', () => {
  for (const fecha of ['', undefined, '16/11/2026']) {
    assert.throws(() => registrarFalta(entrada({ fecha }), CONTEXTO), /Elige la fecha de la falta/);
  }
});

test('la fecha de la falta no puede ser futura', () => {
  assert.throws(() => registrarFalta(entrada({ fecha: '2026-11-17' }), CONTEXTO), /no puede ser futura/);
});

test('gravedad y lugar deben ser de los permitidos', () => {
  assert.throws(() => registrarFalta(entrada({ gravedad: '' }), CONTEXTO), /Elige la gravedad/);
  assert.throws(() => registrarFalta(entrada({ lugar: 'Z' }), CONTEXTO), /Elige el lugar/);
  assert.throws(() => registrarFalta(entrada({ lugar: undefined }), CONTEXTO), /Elige el lugar/);
});

test('qué pasó es obligatorio y tiene un largo razonable', () => {
  assert.throws(() => registrarFalta(entrada({ detalle: '   ' }), CONTEXTO), /Escribe qué pasó/);
  assert.throws(() => registrarFalta(entrada({ detalle: 'x'.repeat(2001) }), CONTEXTO), /muy largo/);
});

test('sin identificador no se puede evitar guardar dos veces la misma falta', () => {
  assert.throws(() => registrarFalta(entrada({ id: '' }), CONTEXTO), /recarga la página/);
});

test('los segundos son solo una medida: si llegan mal se guardan vacíos, sin frenar a Marcos', () => {
  assert.equal(registrarFalta(entrada({ segundos: 12.6 }), CONTEXTO).segundos, 13);
  assert.equal(registrarFalta(entrada({ segundos: -3 }), CONTEXTO).segundos, '');
  assert.equal(registrarFalta(entrada({ segundos: 'x' }), CONTEXTO).segundos, '');
});

test('rechaza una falta de un período ya pagado', () => {
  assert.throws(() => registrarFalta(entrada({ fecha: '2026-10-31' }), CONTEXTO), /ya se pagó/);
  assert.equal(registrarFalta(entrada({ fecha: '2026-11-01' }), CONTEXTO).fecha, '2026-11-01');
});

// siguientePeriodo: al cerrar, el período nuevo empieza al día siguiente y dura un mes.
const { siguientePeriodo } = require('./bono.js');

test('después de un mes calendario viene el mes calendario siguiente', () => {
  assert.deepEqual(siguientePeriodo('2026-11-30'), { desde: '2026-12-01', hasta: '2026-12-31' });
  assert.deepEqual(siguientePeriodo('2026-12-31'), { desde: '2027-01-01', hasta: '2027-01-31' });
  assert.deepEqual(siguientePeriodo('2027-01-31'), { desde: '2027-02-01', hasta: '2027-02-28' });
});

test('con un corte a mitad de mes, el siguiente corte es el mismo día del mes siguiente', () => {
  assert.deepEqual(siguientePeriodo('2026-11-25'), { desde: '2026-11-26', hasta: '2026-12-25' });
  assert.deepEqual(siguientePeriodo('2027-01-30'), { desde: '2027-01-31', hasta: '2027-02-28' });
});

// Un nombre o un rol mal escrito dejaría un referido sin pagar sin que nadie lo note: se avisa.
const { avisosDeReferidos } = require('./bono.js');

test('avisa cuando quien refirió no está en la lista, o su rol no cobra por referidos', () => {
  const personas = [
    { nombre: 'Carlos', rol: 'Montacarguistas', refirio: '' },
    { nombre: 'Pedro', rol: 'Montacarguistas', refirio: 'carlos' },
    { nombre: 'Luis', rol: 'Ayudantes', refirio: 'Omar' },
    { nombre: 'Omar', rol: 'Ayudantes', refirio: '' },
    { nombre: 'Ana', rol: 'Montacarguistas', refirio: 'Carlos' },
  ];
  assert.deepEqual(avisosDeReferidos(personas, POR_REFERIDO), [
    '«carlos», quien refirió a Pedro, no está en la lista: no se le paga.',
    'Omar refirió a Luis, pero el rol «Ayudantes» no está en la pestaña Referidos: no se le paga.',
  ]);
});

test('nadie cobra por referirse a sí mismo, y se avisa', () => {
  const personas = [{ nombre: 'Carlos', bono: 200, rol: 'Montacarguistas', refirio: 'Carlos' }];
  const [carlos] = calcularResumen(personas, PESOS, [], DESDE, HASTA, POR_REFERIDO);
  assert.equal(carlos.porReferidos, 0);
  assert.deepEqual(avisosDeReferidos(personas, POR_REFERIDO), ['Carlos figura como referido de sí mismo: no se paga.']);
});
