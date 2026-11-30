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
            const [data] = await database.query('SELECT * FROM v_historico_veedurias');
            res.json({ success: true, data });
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

const informeGeneral = async (_req, res) => {
    try {
        const [[disciplinas], [escenarios], [entrenadores], [inscritos]] = await Promise.all([
            db.query(`SELECT d.id_disciplina, d.nombre, d.categoria, d.cupo_maximo,
                             COUNT(i.id_inscripcion) AS inscripciones
                        FROM disciplina d LEFT JOIN inscripcion i ON i.id_disciplina = d.id_disciplina AND i.estado = 'ACTIVA'
                       WHERE d.estado = 'ACTIVA'
                       GROUP BY d.id_disciplina, d.nombre, d.categoria, d.cupo_maximo
                       ORDER BY inscripciones DESC, d.nombre`),
            db.query('SELECT id_escenario, nombre, estado_semaforo FROM escenario WHERE activo ORDER BY estado_semaforo, nombre'),
            db.query('SELECT id_persona, nombre_completo, deportes FROM v_rep_entrenadores ORDER BY nombre_completo'),
            db.query(`SELECT d.id_disciplina, d.nombre AS disciplina, p.id_persona, p.nombre_completo
                        FROM inscripcion i JOIN disciplina d ON d.id_disciplina = i.id_disciplina
                        JOIN persona p ON p.id_persona = i.id_deportista
                       WHERE i.estado = 'ACTIVA' ORDER BY d.nombre, p.nombre_completo`)
        ]);
        return res.json({ success: true, data: { disciplinas, escenarios, entrenadores, inscritos } });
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