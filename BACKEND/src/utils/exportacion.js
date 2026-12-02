const { generarExcel } = require('./excelInforme');
const { generarPdf } = require('./pdfInforme');

function marcarExportacion(req, res, next) {
    const formato = req.query?.formato ?? 'csv';
    if (!['csv', 'pdf', 'xlsx'].includes(formato)) {
        return res.status(400).json({ success: false, message: 'El formato debe ser Excel (.xlsx) o PDF.' });
    }
    req.formatoExportacion = formato;
    next();
}

function leerBusqueda(req, res) {
    const q = req.query?.q ?? '';
    if (typeof q !== 'string' || q.length > 120) {
        res.status(400).json({ success: false, message: 'La búsqueda debe tener máximo 120 caracteres.' });
        return null;
    }
    return normalizar(q.trim());
}

function normalizar(texto) {
    return String(texto ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function filtrar(filas, q, campos) {
    return q ? filas.filter(fila => campos.some(campo => normalizar(fila[campo]).includes(q))) : filas;
}

function celdaCsv(valor) {
    let texto = String(valor ?? '');
    if (/^[\s\p{Cf}]*[=+@＝＋－＠-]|^[\t\r\n]/u.test(texto)) texto = "'" + texto;
    return '"' + texto.replaceAll('"', '""') + '"';
}

function enviarCsv(res, modulo, columnas, filas) {
    if (!filas.length) {
        return res.status(404).json({ success: false, message: 'No hay resultados para exportar.' });
    }
    const fecha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="sivec-${modulo}-${fecha}.csv"`);
    res.set('Cache-Control', 'no-store');
    res.set('Access-Control-Expose-Headers', 'Content-Disposition');
    return res.send('\uFEFF' + [columnas, ...filas].map(fila => fila.map(celdaCsv).join(';')).join('\r\n'));
}

async function enviarInforme(res, formato, modulo, titulo, filtros, tablas) {
    if (!tablas.some(tabla => tabla.filas.length)) {
        return res.status(404).json({ success: false, message: 'No hay resultados para exportar.' });
    }
    const generacion = new Date();
    const esExcel = formato === 'xlsx';
    const generar = esExcel ? generarExcel : generarPdf;
    const archivo = await generar(titulo, filtros, tablas, generacion);
    const fecha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(generacion);
    res.set('Content-Type', esExcel
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/pdf');
    res.set('Content-Disposition', `attachment; filename="sivec-${modulo}-${fecha}.${formato}"`);
    res.set('Cache-Control', 'no-store');
    res.set('Access-Control-Expose-Headers', 'Content-Disposition');
    return res.send(archivo);
}

function responderVeeduria(req, res, filas, bandeja) {
    const q = leerBusqueda(req, res);
    if (q === null) return;
    const zona = req.query?.zona ?? '';
    if (!['', 'URBANA', 'RURAL', 'SIN_ZONA'].includes(zona)) {
        return res.status(400).json({ success: false, message: 'La zona seleccionada no es válida.' });
    }
    const enZona = zona ? filas.filter(fila => (fila.zona || 'SIN_ZONA') === zona) : filas;
    const propuesta = bandeja === 'propuestas';
    const campos = propuesta
        ? ['nombre_escenario', 'tipo_escenario', 'id_solicitud_escenario']
        : ['escenario', 'id_reporte', 'estado_propuesto', 'estado_reporte'];
    const estados = { pendientes: 'PENDIENTE', oficializacion: 'VALIDADO', propuestas: 'PENDIENTE' };
    const incluyeEstado = estados[bandeja] && normalizar(estados[bandeja]).includes(q);
    const datos = incluyeEstado ? enZona : filtrar(enZona, q, campos);
    if (!req.formatoExportacion) return res.json({ success: true, data: datos });

    const nombres = {
        historico: 'Histórico de reportes',
        pendientes: 'Reportes pendientes de revisión',
        oficializacion: 'Reportes pendientes de oficialización',
        propuestas: 'Propuestas de nuevos escenarios'
    };
    const columnas = [propuesta ? 'N.º de solicitud' : 'N.º de reporte', 'Escenario',
        propuesta ? 'Tipo de escenario' : 'Estado propuesto', 'Estado del trámite', 'Zona',
        propuesta ? 'Fecha de solicitud' : 'Fecha del reporte'];
    const registros = datos.map(fila => propuesta
        ? [fila.id_solicitud_escenario, fila.nombre_escenario, fila.tipo_escenario, estados[bandeja], fila.zona, fila.fecha_solicitud]
        : [fila.id_reporte, fila.escenario, fila.estado_propuesto, fila.estado_reporte || estados[bandeja], fila.zona, fila.fecha_reporte]);
    const historico = bandeja === 'historico';
    const modulo = historico ? 'historico-reportes' : `veeduria-${bandeja}`;
    const titulo = historico ? nombres.historico : 'Veeduría ciudadana del CMJ';
    const zonas = { URBANA: 'Urbana', RURAL: 'Rural', SIN_ZONA: 'Sin territorio asignado' };
    const filtros = `Filtros aplicados · Búsqueda: ${req.query?.q?.trim() || 'Todas'} · Zona: ${zonas[zona] || 'Todas'}`;
    if (req.formatoExportacion === 'csv') return enviarCsv(res, modulo, columnas, registros);

    return enviarInforme(res, req.formatoExportacion, modulo, titulo, filtros, [{
        titulo: historico ? 'Reportes ciudadanos' : nombres[bandeja],
        nombreHoja: historico ? 'Histórico' : { pendientes: 'Por revisar', oficializacion: 'Por oficializar', propuestas: 'Propuestas' }[bandeja],
        columnas, filas: registros, proporciones: [11, 30, 14, 15, 13, 17], columnaFecha: 5
    }]);
}

module.exports = { marcarExportacion, leerBusqueda, filtrar, enviarCsv, enviarInforme, responderVeeduria };
