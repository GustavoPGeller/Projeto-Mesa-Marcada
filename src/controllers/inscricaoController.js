const inscricaoModel = require('../models/inscricaoModel');
const mesaModel = require('../models/mesaModel');

function validarId(valor) {
  return /^[1-9]\d{0,8}$/.test(valor) ? Number(valor) : null;
}

const RESPOSTAS = {
  nao_encontrada: [404, 'Mesa não encontrada'],
  mestre: [403, 'O mestre não se inscreve na própria mesa'],
  passada: [400, 'Esta mesa já aconteceu'],
  ja_inscrito: [409, 'Você já está inscrito nesta mesa'],
  lotada: [409, 'Mesa lotada']
};

async function inscrever(req, res) {
  const mesaId = validarId(req.params.id);
  if (!mesaId) return res.status(400).json({ erro: 'ID inválido' });

  const { status } = await inscricaoModel.inscrever(mesaId, req.session.usuarioId);
  if (status !== 'ok') {
    const [codigo, erro] = RESPOSTAS[status];
    return res.status(codigo).json({ erro });
  }
  res.status(201).json(await mesaModel.buscarPorId(mesaId));
}

async function cancelar(req, res) {
  const mesaId = validarId(req.params.id);
  if (!mesaId) return res.status(400).json({ erro: 'ID inválido' });

  const removeu = await inscricaoModel.cancelar(mesaId, req.session.usuarioId);
  if (!removeu) return res.status(404).json({ erro: 'Inscrição não encontrada' });
  res.status(204).end();
}

async function listar(req, res) {
  const mesaId = validarId(req.params.id);
  if (!mesaId) return res.status(400).json({ erro: 'ID inválido' });

  if (!await mesaModel.buscarPorId(mesaId)) {
    return res.status(404).json({ erro: 'Mesa não encontrada' });
  }
  res.status(200).json(await inscricaoModel.listarPorMesa(mesaId));
}

async function minhas(req, res) {
  res.status(200).json(await inscricaoModel.idsDoUsuario(req.session.usuarioId));
}

module.exports = { inscrever, cancelar, listar, minhas };