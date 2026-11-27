// Adaptador de la hoja de cálculo: es el almacén de Personas, Pesos y Faltas, y escribe el estado del bono.
// Las funciones con _ al final son privadas: la página pública (google.script.run) no puede llamarlas.
const ESTADO = 'Estado del bono';
const PREGUNTA = {
  gravedad: 'Gravedad',
  afecta: '¿A quién afecta?',
  detalle: '¿Qué pasó?',
  fecha: 'Fecha de la falta',
};
const ANULADA = 'Anulada (escribe el motivo)';
const ID = 'Id';
const A_TODOS = '¿A todos?';
const SEGUNDOS = 'Segundos para registrar';
const LUGAR = 'Lugar';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Bono')
    .addItem('Actualizar estado del bono', 'actualizarEstado')
    .addItem('Cerrar período (día de pago)', 'cerrarPeriodo')
    .addToUi();
}

// Activador de edición, creado el 16-nov-2026 al armar la hoja. Las escrituras del script no lo disparan: no hay bucle.
function alEditar(e) {
  const hoja = e.range.getSheet().getName();
  if (['Personas', 'Pesos', 'Referidos', 'Faltas', ESTADO].includes(hoja)) actualizarEstado();
  // shortcut: sigue sincronizando el formulario viejo; quitarlo cuando se cierre ese formulario.
  if (hoja === 'Personas') actualizarPersonas_();
}

// El estado del bono se recalcula solo; si algo de la hoja lo impide, lo dice en A3 en vez de fallar.
function actualizarEstado() {
  const aviso = hojaEstado_().getRange('A3');
  try {
    const { faltaMonto, avisos } = armarResumen_();
    const textos = [faltaMonto ? 'Falta el monto del bono en Personas: por ahora solo se ve el descuento.' : '', ...avisos].filter(Boolean);
    if (textos.length) aviso.setValue(textos.join('\n')).setFontColor('#56616c');
    else aviso.clearContent();
  } catch (e) {
    aviso.setValue('No se pudo calcular: ' + e.message).setFontColor('#b3261e');
    hojaEstado_().getRange('A4:H').clearContent(); // sin cálculo no se muestra una tabla vieja
  }
}

function actualizarPersonas_() {
  const form = FormApp.openById(PropertiesService.getDocumentProperties().getProperty('formId'));
  const casillas = form.getItems(FormApp.ItemType.CHECKBOX).find((i) => i.getTitle() === PREGUNTA.afecta);
  casillas.asCheckboxItem().setChoiceValues([TODOS, ...leerNombres_()]);
}

// Guarda una falta ya validada por el dominio. Si el mismo envío llega dos veces
// (Marcos reintenta tras un corte de red), la segunda no se guarda.
function agregarFalta_(falta) {
  const libro = SpreadsheetApp.getActive();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000); // revisar el Id y agregar la fila tienen que ser un solo paso
  try {
    const hoja = libro.getSheetByName('Faltas');
    const titulos = asegurarColumnas_(hoja, [ID, A_TODOS, SEGUNDOS, LUGAR]);
    const filas = hoja.getLastRow() - 1;
    const ids = filas > 0 ? hoja.getRange(2, titulos.indexOf(ID) + 1, filas).getValues().flat() : [];
    if (ids.includes(falta.id)) return;
    const valor = {
      [PREGUNTA.gravedad]: falta.gravedad,
      [LUGAR]: falta.lugar,
      [PREGUNTA.afecta]: falta.afecta.join(', '),
      [PREGUNTA.detalle]: comoTexto_(falta.detalle),
      [PREGUNTA.fecha]: Utilities.parseDate(falta.fecha, libro.getSpreadsheetTimeZone(), 'yyyy-MM-dd'),
      [ID]: falta.id,
      [A_TODOS]: falta.aTodos ? 'Sí' : 'No',
      [SEGUNDOS]: falta.segundos,
    };
    // La primera columna es la marca temporal, como en las filas del formulario.
    hoja.appendRow(titulos.map((t, i) => (i === 0 ? new Date() : t in valor ? valor[t] : '')));
    actualizarEstado(); // dentro del bloqueo: dos envíos seguidos no dejan un estado viejo
  } finally {
    lock.releaseLock();
  }
}

function asegurarColumnas_(hoja, nombres) {
  const titulos = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
  nombres.filter((n) => !titulos.includes(n)).forEach((n) => {
    titulos.push(n);
    hoja.getRange(1, titulos.length).setValue(n);
  });
  return titulos;
}

// La página es pública: un texto que empieza con = + - @ se volvería fórmula en la hoja.
function comoTexto_(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// El día de pago: guarda una copia congelada de lo que se paga y abre el período siguiente.
function cerrarPeriodo() {
  const ui = SpreadsheetApp.getUi();
  const { desde, hasta } = periodo_();
  const fecha = (d) => dia_(d).split('-').reverse().join('/');
  const ok = ui.alert('Cerrar período',
    `Se paga lo que muestra «${ESTADO}» del ${fecha(desde)} al ${fecha(hasta)}. ` +
    'Después no se podrán registrar faltas de esas fechas. ¿Cerrar?', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;

  const libro = SpreadsheetApp.getActive();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000); // que ninguna falta entre a medio cierre
  try {
    const nombre = `Pagado ${fecha(desde)} a ${fecha(hasta)}`.replace(/\//g, '-');
    if (libro.getSheetByName(nombre)) throw new Error('Ese período ya se cerró.');
    // Si algo impide calcular, o falta algún monto, no se cierra: no se paga con datos incompletos.
    if (armarResumen_().faltaMonto) throw new Error('Falta el monto del bono de alguien en Personas: no se puede cerrar el período.');
    hojaEstado_().copyTo(libro).setName(nombre).protect().setWarningOnly(true);
    const siguiente = siguientePeriodo(dia_(hasta));
    const tz = libro.getSpreadsheetTimeZone();
    hojaEstado_().getRange('B1:B2').setValues([
      [Utilities.parseDate(siguiente.desde, tz, 'yyyy-MM-dd')],
      [Utilities.parseDate(siguiente.hasta, tz, 'yyyy-MM-dd')],
    ]);
    actualizarEstado();
  } finally {
    lock.releaseLock();
  }
}

// La pestaña se llamó «Resumen» hasta el 16-nov-2026; la primera vez que se usa, se renombra.
function hojaEstado_() {
  const libro = SpreadsheetApp.getActive();
  return libro.getSheetByName(ESTADO) || libro.getSheetByName('Resumen').setName(ESTADO);
}

function periodo_() {
  const [[desde], [hasta]] = hojaEstado_().getRange('B1:B2').getValues();
  if (!(desde instanceof Date) || !(hasta instanceof Date)) throw new Error('Escribe una fecha en Desde y en Hasta.');
  return { desde, hasta };
}

function dia_(fecha) {
  return Utilities.formatDate(fecha, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
}

function armarResumen_() {
  const { desde, hasta } = periodo_();
  const resumen = hojaEstado_();
  const personas = leerPersonas_();
  const porReferido = leerPorReferido_();
  const filas = calcularResumen(personas, leerPesos_(), leerFaltas_(dia_), dia_(desde), dia_(hasta), porReferido);
  resumen.getRange('A4:H').clearContent();
  resumen.getRange('A4:H4').setValues([['Nombre', 'Se juega (±$)', 'Descuento', 'Bono del mes ($)', 'Por referidos ($)', 'Total ($)', 'Faltas', 'Refirió a']])
    .setFontWeight('bold');
  if (!filas.length) return { faltaMonto: false, avisos: [] };
  const legible = (f) => `${f.fecha.split('-').reverse().join('/')} · ${f.gravedad} · ${f.detalle}`;
  resumen.getRange(5, 1, filas.length, 8).setValues(filas.map((f) => [
    f.nombre, f.bono === null ? '' : f.bono / 2, f.descuento, f.bonoDelMes ?? '', f.porReferidos, f.total ?? '',
    f.faltas.map(legible).join('\n'), f.refirioA.join(', '),
  ]));
  resumen.getRange(5, 2, filas.length, 1).setNumberFormat('"±"#,##0.00');
  resumen.getRange(5, 3, filas.length, 1).setNumberFormat('0.00%');
  resumen.getRange(5, 4, filas.length, 3).setNumberFormat('+#,##0.00;-#,##0.00;0.00');
  return { faltaMonto: filas.some((f) => f.bonoDelMes === null), avisos: avisosDeReferidos(personas, porReferido) };
}

// Solo nombres: el bono se valida al armar el resumen, no mientras se escribe la lista.
function leerNombres_() {
  const nombres = SpreadsheetApp.getActive().getSheetByName('Personas').getRange('A2:A').getValues()
    .map(([n]) => String(n).trim()).filter(Boolean);
  // La hoja guarda a quién afecta separado por comas: un nombre con coma no se podría leer.
  const conComa = nombres.find((n) => n.includes(','));
  if (conComa) throw new Error(`El nombre «${conComa}» tiene una coma: quítala en la pestaña Personas.`);
  return nombres;
}

// Columnas: A nombre, B bono (total en juego), C rol, D quién la refirió.
function leerPersonas_() {
  const hoja = SpreadsheetApp.getActive().getSheetByName('Personas');
  if (!hoja.getRange('D1').getValue()) { // una sola vez: el bono pasó a ser el total en juego y llegó la columna de referidos (27-nov-2026)
    hoja.getRange('B1').setValue('Bono: total en juego ($)');
    hoja.getRange('D1').setValue('Lo refirió').setFontWeight('bold');
  }
  const filas = hoja.getDataRange().getValues().slice(1);
  return filas.filter(([nombre]) => String(nombre).trim()).map(([nombre, bono, rol, refirio]) => {
    if (bono !== '' && typeof bono !== 'number') throw new Error(`El bono de «${nombre}» en la pestaña Personas no es un número.`);
    return { nombre: String(nombre).trim(), bono: bono === '' ? null : bono, rol: String(rol ?? '').trim(), refirio: String(refirio ?? '').trim() };
  });
}

// Cuánto cobra al mes quien refiere, según su rol.
function leerPorReferido_() {
  const filas = pestana_('Referidos', [['Rol de quien refiere', 'Al mes por cada referido ($)'], ['Montacarguistas', 20], ['Camisa negra', 100]])
    .getDataRange().getValues().slice(1).filter(([rol]) => String(rol).trim());
  return Object.fromEntries(filas.map(([rol, monto]) => {
    if (typeof monto !== 'number') throw new Error(`El pago por referido de «${rol}» en la pestaña Referidos no es un número.`);
    return [String(rol).trim(), monto];
  }));
}

// Las pestañas nuevas se crean con sus valores iniciales la primera vez que se usan; después se editan a mano.
function pestana_(nombre, inicial) {
  const libro = SpreadsheetApp.getActive();
  const hoja = libro.getSheetByName(nombre);
  if (hoja) return hoja;
  const nueva = libro.insertSheet(nombre);
  nueva.getRange(1, 1, inicial.length, inicial[0].length).setValues(inicial);
  nueva.getRange(1, 1, 1, inicial[0].length).setFontWeight('bold');
  return nueva;
}

function leerLugares_() {
  return pestana_('Lugares', [[LUGAR], ['A'], ['B'], ['C'], ['D'], ['E']])
    .getRange('A2:A').getValues().map(([l]) => String(l).trim()).filter(Boolean);
}

function leerPesos_() {
  const filas = SpreadsheetApp.getActive().getSheetByName('Pesos').getDataRange().getValues().slice(1);
  return Object.fromEntries(filas.filter(([g]) => g).map(([g, peso]) => [g, peso]));
}

function leerFaltas_(dia_) {
  const [titulos, ...filas] = SpreadsheetApp.getActive().getSheetByName('Faltas').getDataRange().getValues();
  const col = (titulo) => {
    const i = titulos.indexOf(titulo);
    if (i < 0) throw new Error(`No encuentro la columna «${titulo}» en la pestaña Faltas.`);
    return i;
  };
  const c = { gravedad: col(PREGUNTA.gravedad), afecta: col(PREGUNTA.afecta), detalle: col(PREGUNTA.detalle), fecha: col(PREGUNTA.fecha), anulada: col(ANULADA) };
  return filas.filter((f) => f[0] instanceof Date).map((f) => ({
    registro: dia_(f[0]), // la primera columna siempre es la marca temporal
    fecha: f[c.fecha] instanceof Date ? dia_(f[c.fecha]) : '',
    gravedad: f[c.gravedad],
    afecta: String(f[c.afecta]).split(', ').filter(Boolean),
    detalle: f[c.detalle],
    anulada: String(f[c.anulada]).trim(),
  }));
}
