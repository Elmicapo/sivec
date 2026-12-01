function marcarExportacionCsv(req, _res, next) {
    req.formatoExportacion = 'csv';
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
    return res.send('\uFEFF' + [columnas, ...filas].map(fila => fila.map(celdaCsv).join(',')).join('\r\n'));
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
    if (req.formatoExportacion !== 'csv') return res.json({ success: true, data: datos });

    return enviarCsv(res, `veeduria-${bandeja}`, ['Referencia', 'Escenario', 'Tipo o estado propuesto', 'Estado del trámite', 'Zona', 'Fecha'],
        datos.map(fila => propuesta
            ? [fila.id_solicitud_escenario, fila.nombre_escenario, fila.tipo_escenario, estados[bandeja], fila.zona, fila.fecha_solicitud]
            : [fila.id_reporte, fila.escenario, fila.estado_propuesto, fila.estado_reporte || estados[bandeja], fila.zona, fila.fecha_reporte]));
}

module.exports = { marcarExportacionCsv, leerBusqueda, filtrar, enviarCsv, responderVeeduria };
