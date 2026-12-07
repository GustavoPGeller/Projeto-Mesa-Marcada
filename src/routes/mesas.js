const express = require('express');
const mesaController = require('../controllers/mesaController');
const requireLogin = require('../middlewares/auth');
const inscricaoController = require('../controllers/inscricaoController');

const router = express.Router();

router.get('/', mesaController.listar);
router.get('/:id', mesaController.detalhar);
router.post('/', requireLogin, mesaController.criar);
router.put('/:id', requireLogin, mesaController.atualizar);
router.delete('/:id', requireLogin, mesaController.excluir);

router.get('/:id/inscricoes', requireLogin, inscricaoController.listar);
router.post('/:id/inscricoes', requireLogin, inscricaoController.inscrever);
router.delete('/:id/inscricoes', requireLogin, inscricaoController.cancelar);

module.exports = router;