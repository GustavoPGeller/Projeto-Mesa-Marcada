const express = require('express');
const mesaController = require('../controllers/mesaController');
const requireLogin = require('../middlewares/auth');

const router = express.Router();

router.get('/', mesaController.listar);
router.get('/:id', mesaController.detalhar);
router.post('/', requireLogin, mesaController.criar);
router.put('/:id', requireLogin, mesaController.atualizar);
router.delete('/:id', requireLogin, mesaController.excluir);

module.exports = router;