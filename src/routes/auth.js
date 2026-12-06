const express = require('express');
const authController = require('../controllers/authController');
const requireLogin = require('../middlewares/auth');

const router = express.Router();

router.post('/login', authController.login);
router.post('/logout', requireLogin, authController.logout);
router.get('/eu', requireLogin, authController.eu);

module.exports = router;