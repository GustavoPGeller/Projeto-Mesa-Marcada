const express = require('express');
const authController = require('../controllers/authController');
const requireLogin = require('../middlewares/auth');
const router = express.Router();
const inscricaoController = require('../controllers/inscricaoController');

router.post('/login', authController.login);
router.post('/logout', requireLogin, authController.logout);
router.get('/eu', requireLogin, authController.eu);
router.get('/minhas-inscricoes', requireLogin, inscricaoController.minhas);

module.exports = router;