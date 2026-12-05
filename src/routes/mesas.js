const express = require('express');
const mesaController = require('../controllers/mesaController');

const router = express.Router();

router.get('/', mesaController.listar);
router.get('/:id', mesaController.detalhar);

module.exports = router;