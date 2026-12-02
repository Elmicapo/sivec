const express = require('express');
const router = express.Router();
const {
    informeGeneral,
    reporteEntrenadores,
    reporteDeportistasPorDisciplina,
    reporteDisciplinasDemanda,
    historicoVeedurias
} = require('../controllers/reportes.controller');

const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');

const { marcarExportacion } = require('../utils/exportacion');

router.get('/general/exportar', verificarToken, permitirRoles('ADMINISTRATIVO'), marcarExportacion, informeGeneral);
router.get('/historico-veedurias/exportar', verificarToken, permitirRoles('CMJ', 'ADMINISTRATIVO'), marcarExportacion, historicoVeedurias);

// Rutas protegidas para roles Administrativos, Entrenadores y CMJ
router.get('/general', verificarToken, permitirRoles('ADMINISTRATIVO'), informeGeneral);
router.get('/entrenadores', verificarToken, permitirRoles('ADMINISTRATIVO'), reporteEntrenadores);
router.get('/deportistas-disciplina', verificarToken, permitirRoles('ADMINISTRATIVO'), reporteDeportistasPorDisciplina);
router.get('/demanda-disciplinas', verificarToken, permitirRoles('ADMINISTRATIVO'), reporteDisciplinasDemanda);
router.get('/historico-veedurias', verificarToken, permitirRoles('ADMINISTRATIVO', 'CMJ'), historicoVeedurias);

module.exports = router;