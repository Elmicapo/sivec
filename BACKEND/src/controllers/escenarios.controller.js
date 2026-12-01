const db = require('../config/db');
const { responderErrorInterno } = require('../utils/safeError');
const { assertSchemaObjectsAvailable, SchemaNotReadyError } = require('../utils/schemaAvailability');

const crearEscenariosController = ({ database = db } = {}) => ({
    obtenerEscenarios: async (req, res) => {
        try {
            await assertSchemaObjectsAvailable(
                database,
                [{ name: 'v_rep_escenarios_semaforo', type: 'VIEW' }]
            );
            const [escenarios] = await database.query('SELECT * FROM v_rep_escenarios_semaforo');
            res.json({ success: true, data: escenarios });
        } catch (error) {
            if (error instanceof SchemaNotReadyError) {
                return res.status(503).json({
                    success: false,
                    code: error.code,
                    message: 'El catálogo de escenarios aún no está habilitado.'
                });
            }
            return responderErrorInterno(res, 'escenarios.listar', 'Error al obtener escenarios')(error);
        }
    }
});

const { obtenerEscenarios } = crearEscenariosController();



const idValido = id => /^[1-9][0-9]*$/.test(id) && Number(id) <= 2147483647;

const detalleEscenario = async (req, res) => {
    if (!idValido(req.params.id)) return res.status(400).json({ message: 'Escenario inválido.' });
    try {
        const [filas] = await db.query(
            `SELECT id_escenario, nombre, ubicacion, tipo, capacidad_aforo, estado_semaforo, fecha_ultima_actualizacion
               FROM escenario WHERE id_escenario = ? AND activo`, [req.params.id]);
        if (!filas.length) return res.status(404).json({ message: 'Escenario no encontrado.' });
        const [disciplinas] = await db.query(
            `SELECT d.id_disciplina, d.nombre
               FROM disciplina_escenario de JOIN disciplina d ON d.id_disciplina = de.id_disciplina
              WHERE de.id_escenario = ? AND d.estado = 'ACTIVA' ORDER BY d.nombre`, [req.params.id]);
        res.json({ success: true, data: { ...filas[0], disciplinas } });
    } catch (error) {
        return responderErrorInterno(res, 'escenarios.detalle', 'No se pudo consultar el escenario.')(error);
    }
};

const obtenerMapaEscenarios = async (_req, res) => {
    try {
        const [data] = await db.query(
            `SELECT id_escenario, nombre, ubicacion, tipo, estado_semaforo,
                    zona, comuna, barrio, corregimiento, localidad_rural,
                    CASE WHEN latitud BETWEEN -90 AND 90 AND longitud BETWEEN -180 AND 180
                         AND (latitud <> 0 OR longitud <> 0) THEN latitud END AS latitud,
                    CASE WHEN latitud BETWEEN -90 AND 90 AND longitud BETWEEN -180 AND 180
                         AND (latitud <> 0 OR longitud <> 0) THEN longitud END AS longitud
               FROM escenario
              WHERE activo = TRUE ORDER BY nombre, id_escenario`);
        return res.json({ success: true, data });
    } catch (error) {
        return responderErrorInterno(res, 'escenarios.mapa', 'No se pudo cargar el mapa de escenarios.')(error);
    }
};

const administrarEscenarios = async (_req, res) => {
    try {
        const [data] = await db.query(
            'SELECT id_escenario, nombre, ubicacion, tipo, capacidad_aforo, estado_semaforo, activo FROM escenario ORDER BY nombre');
        res.json({ success: true, data });
    } catch (error) {
        return responderErrorInterno(res, 'escenarios.administrar', 'No se pudieron consultar los escenarios.')(error);
    }
};

const guardarEscenario = async (req, res) => {
    const { id } = req.params;
    if (id !== undefined && !idValido(id)) return res.status(400).json({ message: 'Escenario inválido.' });
    const { nombre, ubicacion, tipo, capacidad_aforo: capacidad } = req.body || {};
    const campos = [[nombre, 120], [ubicacion, 200], [tipo, 60]];
    if (campos.some(([valor, max]) => typeof valor !== 'string' || !valor.trim() || valor.trim().length > max)
        || (capacidad != null && (!Number.isSafeInteger(capacidad) || capacidad < 1 || capacidad > 2147483647))) {
        return res.status(400).json({ message: 'Verifica el nombre, ubicación, tipo y aforo del escenario.' });
    }
    const valores = [...campos.map(([valor]) => valor.trim()), capacidad ?? null];
    try {
        if (id === undefined) {
            const [resultado] = await db.query(
                "INSERT INTO escenario (nombre, ubicacion, tipo, capacidad_aforo, estado_semaforo, activo) VALUES (?, ?, ?, ?, 'VERDE', TRUE)",
                valores);
            return res.status(201).json({ success: true, id_escenario: resultado.insertId, message: 'Escenario creado.' });
        }
        const [resultado] = await db.query(
            'UPDATE escenario SET nombre = ?, ubicacion = ?, tipo = ?, capacidad_aforo = ? WHERE id_escenario = ?',
            [...valores, id]);
        if (!resultado.affectedRows) return res.status(404).json({ message: 'Escenario no encontrado.' });
        return res.json({ success: true, message: 'Escenario actualizado.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Ya existe un escenario con ese nombre.' });
        return responderErrorInterno(res, 'escenarios.guardar', 'No se pudo guardar el escenario.')(error);
    }
};

const darDeBajaEscenario = async (req, res) => {
    if (!idValido(req.params.id)) return res.status(400).json({ message: 'Escenario inválido.' });
    const id = req.params.id;
    let conn;
    try {
        conn = await db.getConnection();
        await conn.beginTransaction();
        const [resultado] = await conn.query('UPDATE escenario SET activo = FALSE WHERE id_escenario = ?', [id]);
        if (!resultado.affectedRows) {
            await conn.rollback();
            return res.status(404).json({ message: 'Escenario no encontrado.' });
        }
        await conn.query('UPDATE cronograma SET activo = FALSE WHERE id_escenario = ? AND activo', [id]);
        await conn.commit();
        return res.json({ success: true, message: 'Escenario y sus cronogramas dados de baja.' });
    } catch (error) {
        await conn?.rollback();
        return responderErrorInterno(res, 'escenarios.baja', 'No se pudo dar de baja el escenario.')(error);
    } finally {
        conn?.release();
    }
};

module.exports = {
    obtenerEscenarios, crearEscenariosController, detalleEscenario, obtenerMapaEscenarios, administrarEscenarios, guardarEscenario, darDeBajaEscenario
};
