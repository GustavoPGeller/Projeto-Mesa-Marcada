function requireLogin(req, res, next) {
  if (!req.session.usuarioId) {
    return res.status(401).json({ erro: 'É preciso fazer login' });
  }
  next();
}

module.exports = requireLogin;