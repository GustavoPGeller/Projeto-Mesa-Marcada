const bcrypt = require('bcrypt');
const usuarioModel = require('../models/usuarioModel');

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

async function cadastrar(req, res) {
  const nome = texto(req.body?.nome);
  const email = texto(req.body?.email).toLowerCase();
  const senha = req.body?.senha;

  if (!nome || nome.length > 100) {
    return res.status(400).json({ erro: 'Informe um nome de até 100 caracteres' });
  }

  // SEU DESAFIO: validar o e-mail aqui
  if (!email.includes('@') || email.length > 150) {
    return res.status(400).json({erro: 'Informe um e-mail válido!'});
  }

  if (typeof senha !== 'string' || senha.length < 8 || Buffer.byteLength(senha) > 72) {
    return res.status(400).json({ erro: 'A senha deve ter de 8 a 72 caracteres' });
  }

  const senhaHash = await bcrypt.hash(senha, 12);

  try {
    const usuario = await usuarioModel.criar(nome, email, senhaHash);
    res.status(201).json(usuario);
  } catch (err) {
    if (err.code === '23505') { // violação de UNIQUE no PostgreSQL
      return res.status(409).json({ erro: 'E-mail já cadastrado' });
    }
    throw err;
  }
}

module.exports = { cadastrar };