const bcrypt = require('bcrypt');
const usuarioModel = require('../models/usuarioModel');

async function login(req, res, next) {
  const { email, senha } = req.body ?? {};
  if (typeof email !== 'string' || typeof senha !== 'string' || !email || !senha) {
    return res.status(400).json({ erro: 'Informe e-mail e senha' });
  }

  const usuario = await usuarioModel.buscarPorEmail(email.trim().toLowerCase());
  const confere = usuario && await bcrypt.compare(senha, usuario.senha_hash);
  if (!confere) {
    return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
  }

  req.session.regenerate((err) => { // novo ID de sessão no login
    if (err) return next(err);
    req.session.usuarioId = usuario.id;
    req.session.usuarioNome = usuario.nome;
    res.status(200).json({ id: usuario.id, nome: usuario.nome });
  });
}

function logout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.status(204).end();
  });
}

function eu(req, res) {
  res.status(200).json({ id: req.session.usuarioId, nome: req.session.usuarioNome });
}

module.exports = { login, logout, eu };