const { Workbook } = require('exceljs');

const VERDE = 'FF173F35';
const BLANCO = 'FFFFFFFF';
const TEXTO = 'FF1F2937';
const FILA_ENCABEZADOS = 5;

const fondo = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

function valorCelda(valor, tipoFecha) {
    if (!tipoFecha || typeof valor !== 'string') return valor;
    const fecha = valor.match(/^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}:\d{2})(\.\d+)?)?$/);
    if (!fecha) return valor;
    const convertida = new Date(`${fecha[1]}T${fecha[2] || '00:00:00'}${fecha[3] || ''}Z`);
    return Number.isNaN(convertida.getTime()) ? valor : convertida;
}

async function generarExcel(titulo, filtros, tablas, generacion) {
    const libro = new Workbook();
    libro.creator = 'SIVEC Apartadó';
    libro.title = titulo;
    libro.created = generacion;
    const fecha = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long' }).format(generacion);

    for (const tabla of tablas) {
        const { nombreHoja = tabla.titulo.slice(0, 31), columnas, filas, proporciones, columnaFecha } = tabla;
        const hoja = libro.addWorksheet(nombreHoja, {
            properties: { tabColor: { argb: VERDE } },
            views: [{ state: 'frozen', ySplit: FILA_ENCABEZADOS, showGridLines: false }]
        });
        columnas.forEach((_, i) => {
            hoja.getColumn(i + 1).width = Math.max(15, (proporciones?.[i] || 20) * 1.5);
        });

        [`SIVEC Apartadó · ${titulo}`, tabla.titulo, `Fecha de generación · ${fecha}`, filtros].forEach((texto, i) => {
            const fila = i + 1;
            hoja.mergeCells(fila, 1, fila, columnas.length);
            const celda = hoja.getCell(fila, 1);
            celda.value = texto;
            celda.font = { name: 'Calibri', size: [16, 13, 11, 11][i], bold: i < 2, color: { argb: i === 0 ? BLANCO : VERDE } };
            if (i === 0) celda.fill = fondo(VERDE);
            celda.alignment = { vertical: 'middle', wrapText: true };
            hoja.getRow(fila).height = [32, 25, 21, 35][i];
        });

        const cabecera = hoja.getRow(FILA_ENCABEZADOS);
        cabecera.values = columnas;
        cabecera.height = 32;
        cabecera.eachCell(celda => {
            celda.font = { name: 'Calibri', color: { argb: BLANCO }, bold: true };
            celda.fill = fondo(VERDE);
            celda.alignment = { vertical: 'middle', wrapText: true };
        });

        for (const [indice, valores] of filas.entries()) {
            const fila = hoja.addRow(valores.map((valor, i) => valorCelda(valor, i === columnaFecha)));
            let lineas = 1;
            columnas.forEach((_, i) => {
                const celda = fila.getCell(i + 1);
                celda.fill = fondo(indice % 2 === 0 ? 'FFF5F7F5' : BLANCO);
                celda.font = { name: 'Calibri', color: { argb: TEXTO } };
                celda.alignment = { vertical: 'middle', wrapText: true };
                if (celda.value instanceof Date) {
                    celda.numFmt = String(valores[i]).includes(' ') ? 'yyyy-mm-dd hh:mm:ss' : 'yyyy-mm-dd';
                } else if (typeof celda.value === 'string') {
                    const ancho = hoja.getColumn(i + 1).width - 3;
                    const estimadas = celda.value.split('\n').reduce((total, texto) => total + Math.max(1, Math.ceil(texto.length / ancho)), 0);
                    lineas = Math.max(lineas, estimadas);
                }
            });
            fila.height = Math.min(409, 6 + lineas * 15);
        }
        if (filas.length) {
            hoja.autoFilter = {
                from: { row: FILA_ENCABEZADOS, column: 1 },
                to: { row: FILA_ENCABEZADOS + filas.length, column: columnas.length }
            };
        } else {
            hoja.mergeCells(6, 1, 6, columnas.length);
            hoja.getCell('A6').value = 'Sin resultados para los filtros aplicados.';
        }
    }
    return Buffer.from(await libro.xlsx.writeBuffer());
}

module.exports = { generarExcel };
