const { test } = require('node:test');
const assert = require('node:assert/strict');
const { responderVeeduria } = require('./exportacion');

function respuesta() {
    return {
        codigo: 200,
        headers: {},
        status(code) { this.codigo = code; return this; },
        set(nombre, valor) { this.headers[nombre] = valor; },
        json(data) { this.cuerpo = data; },
        send(data) { this.cuerpo = data; }
    };
}

const filas = [
    { id_reporte: 1, escenario: '  =ÁREA("norte")', estado_propuesto: 'ROJO', fecha_reporte: '2026-12-01', reportante: 'Privado' },
    { id_reporte: 2, escenario: 'Cancha sur', estado_propuesto: 'VERDE', fecha_reporte: '2026-12-01' }
];

test('consulta y CSV comparten la búsqueda, el CSV escapa fórmulas y omite datos privados', () => {
    const lista = respuesta();
    const csv = respuesta();
    responderVeeduria({ query: { q: 'area' } }, lista, filas, 'pendientes');
    responderVeeduria({ query: { q: 'area' }, formatoExportacion: 'csv' }, csv, filas, 'pendientes');
    assert.deepEqual(lista.cuerpo.data.map(f => f.id_reporte), [1]);
    assert.match(csv.cuerpo, /"1";"'  =ÁREA\(""norte""\)"/u);
    assert.equal(Buffer.from(csv.cuerpo).subarray(0, 3).toString('hex'), 'efbbbf');
    assert.match(csv.cuerpo, /N.º de reporte";"Escenario/);
    assert.doesNotMatch(csv.cuerpo, /Privado|Cancha sur/);
    assert.match(csv.headers['Content-Disposition'], /sivec-veeduria-pendientes-\d{4}-\d\d-\d\d\.csv/);
});

test('exportación vacía y filtros inválidos devuelven errores explícitos', () => {
    const vacia = respuesta();
    const invalida = respuesta();
    responderVeeduria({ query: { q: 'otro' }, formatoExportacion: 'csv' }, vacia, filas, 'pendientes');
    responderVeeduria({ query: { q: ['area', 'cancha'] } }, invalida, filas, 'pendientes');
    assert.equal(vacia.codigo, 404);
    assert.equal(invalida.codigo, 400);
});

test('el filtro territorial coincide en lista y CSV, incluso sin coordenadas', () => {
    const registros = filas.map((fila, indice) => ({ ...fila, zona: indice === 0 ? 'RURAL' : 'URBANA' }));
    const lista = respuesta();
    const csv = respuesta();
    const invalida = respuesta();
    responderVeeduria({ query: { zona: 'RURAL' } }, lista, registros, 'pendientes');
    responderVeeduria({ query: { zona: 'RURAL' }, formatoExportacion: 'csv' }, csv, registros, 'pendientes');
    responderVeeduria({ query: { zona: ['RURAL'] } }, invalida, registros, 'pendientes');
    assert.deepEqual(lista.cuerpo.data.map(fila => fila.id_reporte), [1]);
    assert.match(csv.cuerpo, /RURAL/);
    assert.doesNotMatch(csv.cuerpo, /Cancha sur/);
    assert.equal(invalida.codigo, 400);
});

test('Excel conserva los filtros y presenta los reportes como celdas editables', async () => {
    const { Workbook } = require('exceljs');
    const res = respuesta();
    await responderVeeduria({ query: { q: 'area' }, formatoExportacion: 'xlsx' }, res, filas, 'pendientes');

    assert.match(res.headers['Content-Disposition'], /sivec-veeduria-pendientes-\d{4}-\d\d-\d\d\.xlsx/);
    const libro = new Workbook();
    await libro.xlsx.load(res.cuerpo);
    const hoja = libro.getWorksheet('Por revisar');
    assert.equal(hoja.rowCount, 6);
    assert.equal(hoja.getCell('A6').value, 1);
    assert.equal(hoja.getCell('B6').value, filas[0].escenario);
    assert.equal(hoja.getCell('F6').value.toISOString(), '2026-12-01T00:00:00.000Z');
    assert.equal(hoja.getCell('A5').fill.fgColor.argb, 'FF173F35');
    assert.equal(hoja.views[0].ySplit, 5);
    assert.ok(hoja.autoFilter);
});
