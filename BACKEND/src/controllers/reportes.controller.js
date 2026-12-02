const { leerBusqueda, filtrar, enviarCsv, enviarInforme, responderVeeduria } = require('../utils/exportacion');
const db = require('../config/db');
const { responderErrorInterno } = require('../utils/safeError');
const { assertSchemaObjectsAvailable, SchemaNotReadyError } = require('../utils/schemaAvailability');

const SCHEMA_ERROR_MESSAGES = {
    entrenadores: 'El reporte de entrenadores aún no está habilitado.',
    deportistas: 'El reporte de deportistas aún no está habilitado.',
    demanda: 'El reporte de demanda aún no está habilitado.',
    historico_veedurias: 'El histórico de veedurías aún no está habilitado.'
};

const crearGuardiaVista = (database, view) => () => assertSchemaObjectsAvailable(
    database,
    [{ name: view, type: 'VIEW' }]
);

const crearReportesController = ({ database = db } = {}) => {
    const vistas = {
        entrenadores: crearGuardiaVista(database, 'v_rep_entrenadores'),
        deportistas: crearGuardiaVista(database, 'v_rep_deportistas_por_disciplina'),
        demanda: crearGuardiaVista(database, 'v_disciplinas_demanda'),
        historico_veedurias: crearGuardiaVista(database, 'v_historico_veedurias')
    };

    const responderErrorEsquema = (res, error, tipo) => {
        if (!(error instanceof SchemaNotReadyError)) return false;
        return res.status(503).json({
            success: false,
            code: error.code,
            message: SCHEMA_ERROR_MESSAGES[tipo]
        });
    };

    // 1. Reporte de Entrenadores Registrados (RF-ADM-01, RF-DEP-02)
    const reporteEntrenadores = async (req, res) => {
        try {
            await vistas.entrenadores();
            const [data] = await database.query('SELECT * FROM v_rep_entrenadores');
            res.json({ success: true, data });
        } catch (error) {
            if (responderErrorEsquema(res, error, 'entrenadores')) return;
            return responderErrorInterno(res, 'reportes.entrenadores', 'Error al obtener reporte de entrenadores')(error);
        }
    };

    // 2. Reporte de Deportistas por Disciplina (RF-ENT-04)
    const reporteDeportistasPorDisciplina = async (req, res) => {
        try {
            await vistas.deportistas();
            const [data] = await database.query('SELECT * FROM v_rep_deportistas_por_disciplina');
            res.json({ success: true, data });
        } catch (error) {
            if (responderErrorEsquema(res, error, 'deportistas')) return;
            return responderErrorInterno(res, 'reportes.deportistas', 'Error al obtener reporte de deportistas')(error);
        }
    };

    // 3. Disciplinas con mayor demanda u ocupación (RF-ADM-04)
    const reporteDisciplinasDemanda = async (req, res) => {
        try {
            await vistas.demanda();
            const [data] = await database.query('SELECT * FROM v_disciplinas_demanda');
            res.json({ success: true, data });
        } catch (error) {
            if (responderErrorEsquema(res, error, 'demanda')) return;
            return responderErrorInterno(res, 'reportes.demanda', 'Error al consultar demanda de disciplinas')(error);
        }
    };

    // 4. Histórico de Veedurías por Escenario (RF-CMJ-04, RF-COM-05)
    const historicoVeedurias = async (req, res) => {
        try {
            await vistas.historico_veedurias();
            const [data] = await database.query(
                `SELECT h.id_escenario, h.escenario, h.id_reporte, h.fecha_reporte,
                        h.reportante, h.estado_propuesto, h.estado_reporte,
                        h.validado_por, h.fecha_validacion, h.observacion_cmj, e.zona
                   FROM v_historico_veedurias h
                   JOIN escenario e ON e.id_escenario = h.id_escenario`);

            return await responderVeeduria(req, res, data, 'historico');
        } catch (error) {
            if (responderErrorEsquema(res, error, 'historico_veedurias')) return;
            return responderErrorInterno(res, 'reportes.historico_veedurias', 'Error al consultar histórico de veedurías')(error);
        }
    };

    return { reporteEntrenadores, reporteDeportistasPorDisciplina, reporteDisciplinasDemanda, historicoVeedurias };
};

const {
    reporteEntrenadores,
    reporteDeportistasPorDisciplina,
    reporteDisciplinasDemanda,
    historicoVeedurias
} = crearReportesController();

function tablasInforme(grupos) {
    const totales = new Map();
    for (const fila of grupos.escenarios) {
        const estado = fila.estado_semaforo;
        totales.set(estado, (totales.get(estado) || 0) + 1);
    }
    const porDisciplina = new Map();
    for (const inscrito of grupos.inscritos) {
        if (!porDisciplina.has(inscrito.id_disciplina)) {
            porDisciplina.set(inscrito.id_disciplina, { nombre: inscrito.disciplina, personas: new Set() });
        }
        porDisciplina.get(inscrito.id_disciplina).personas.add(inscrito.id_persona);
    }
    return {
        disciplinas: {
            titulo: 'Disciplinas, actividad y participación',
            nombreHoja: 'Disciplinas',
            columnas: ['Disciplina', 'Categoría', 'Horarios activos', 'Inscripciones activas', 'Cupo'],
            proporciones: [32, 18, 16, 21, 13],
            filas: grupos.disciplinas.map(d => [d.nombre, d.categoria, d.horarios, d.inscripciones, d.cupo_maximo])
        },
        escenarios: {
            titulo: 'Escenarios por semáforo',
            nombreHoja: 'Escenarios',
            columnas: ['Estado vigente', 'Escenario', 'Total del estado'],
            proporciones: [23, 58, 19],
            filas: grupos.escenarios.map(e => [e.estado_semaforo, e.nombre, totales.get(e.estado_semaforo)])
        },
        entrenadores: {
            titulo: 'Entrenadores activos',
            nombreHoja: 'Entrenadores',
            columnas: ['Entrenador', 'Disciplinas vinculadas'],
            proporciones: [32, 68],
            filas: grupos.entrenadores.map(e => [e.nombre_completo, e.deportes || 'Sin disciplinas'])
        },
        inscritos: {
            titulo: 'Deportistas por disciplina',
            nombreHoja: 'Deportistas',
            columnas: ['Disciplina', 'Deportistas únicos con inscripción activa'],
            proporciones: [67, 33],
            filas: [...porDisciplina.values()].map(({ nombre, personas }) => [nombre, personas.size])
        }
    };
}

const informeGeneral = async (req, res) => {
    const q = leerBusqueda(req, res);
    if (q === null) return;
    const seccion = req.query?.seccion ?? 'todas';
    if (!['todas', 'disciplinas', 'escenarios', 'entrenadores', 'inscritos'].includes(seccion)) {
        return res.status(400).json({ success: false, message: 'La sección del informe no es válida.' });
    }
    try {
        const [[disciplinas], [escenarios], [entrenadores], [inscritos]] = await Promise.all([
            db.query(`SELECT d.id_disciplina, d.nombre, d.categoria, d.cupo_maximo,
                             COUNT(i.id_inscripcion) AS inscripciones,
                             (SELECT COUNT(*) FROM cronograma c WHERE c.id_disciplina = d.id_disciplina AND c.activo) AS horarios
                        FROM disciplina d LEFT JOIN inscripcion i ON i.id_disciplina = d.id_disciplina AND i.estado = 'ACTIVA'
                       WHERE d.estado = 'ACTIVA'
                       GROUP BY d.id_disciplina, d.nombre, d.categoria, d.cupo_maximo
                       ORDER BY inscripciones DESC, d.nombre`),
            db.query('SELECT id_escenario, nombre, estado_semaforo FROM escenario WHERE activo ORDER BY estado_semaforo, nombre'),
            db.query('SELECT id_persona, nombre_completo, deportes FROM v_rep_entrenadores ORDER BY nombre_completo'),
            db.query(`SELECT d.id_disciplina, d.nombre AS disciplina, p.id_persona, p.nombre_completo
                        FROM inscripcion i JOIN disciplina d ON d.id_disciplina = i.id_disciplina
                        JOIN persona p ON p.id_persona = i.id_deportista
                       WHERE i.estado = 'ACTIVA' AND d.estado = 'ACTIVA' ORDER BY d.nombre, p.nombre_completo`)
        ]);
        const grupos = {
            disciplinas: filtrar(disciplinas, q, ['nombre', 'categoria']),
            escenarios: filtrar(escenarios.map(e => ({
                ...e, estado_semaforo: ['VERDE', 'AMARILLO', 'ROJO'].includes(e.estado_semaforo) ? e.estado_semaforo : 'Sin clasificación'
            })), q, ['nombre', 'estado_semaforo']),
            entrenadores: filtrar(entrenadores, q, ['nombre_completo', 'deportes']),
            inscritos: filtrar(inscritos, q, ['disciplina', 'nombre_completo'])
        };
        const tablas = tablasInforme(grupos);
        const seleccion = seccion === 'todas' ? tablas : { [seccion]: tablas[seccion] };
        if (!req.formatoExportacion) {
            const data = seccion === 'todas' ? grupos : { [seccion]: grupos[seccion] };
            return res.json({ success: true, data, tablas: seleccion });
        }
        if (req.formatoExportacion !== 'csv') {
            return await enviarInforme(res, req.formatoExportacion, 'informe-general', 'Informe general del programa',
                `Filtros aplicados · Búsqueda: ${req.query?.q?.trim() || 'Todas'} · Sección: ${tablas[seccion]?.titulo || 'Todas'}`, Object.values(seleccion));
        }
        if (seccion === 'todas') {
            return res.status(400).json({ success: false, message: 'Selecciona una tabla para exportar en CSV.' });
        }
        return enviarCsv(res, `informe-general-${seccion}`, tablas[seccion].columnas, tablas[seccion].filas);
    } catch (error) {
        return responderErrorInterno(res, 'reportes.general', 'No se pudo consultar el informe general.')(error);
    }
};

module.exports = {
    informeGeneral,
    crearReportesController,
    reporteEntrenadores,
    reporteDeportistasPorDisciplina,
    reporteDisciplinasDemanda,
    historicoVeedurias
};