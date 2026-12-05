const mesaModel = require('../models/mesaModel');

async function listar(req, res) {
  res.status(200).json(await mesaModel.listar());
}

async function detalhar(req, res) {
  if (!/^[1-9]\d{0,8}$/.test(req.params.id)) {
    return res.status(400).json({ erro: 'ID inválido' });
  }

  const mesa = await mesaModel.buscarPorId(Number(req.params.id));
  if (!mesa) {
    return res.status(404).json({ erro: 'Mesa não encontrada' });
  }

  res.status(200).json(mesa);
}

module.exports = { listar, detalhar };