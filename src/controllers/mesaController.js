const mesaModel = require('../models/mesaModel');

function validarId(valor) {
  return /^[1-9]\d{0,8}$/.test(valor) ? Number(valor) : null;
}

// devolve { dados } se estiver tudo certo, ou { erro } se algo estiver errado
function validarMesa(corpo) {
  const texto = (v) => (typeof v === 'string' ? v.trim() : '');
  const dados = {
    titulo: texto(corpo?.titulo),
    sistema: texto(corpo?.sistema),
    descricao: texto(corpo?.descricao) || null,
    local: texto(corpo?.local),
    data_hora: corpo?.data_hora,
    vagas: corpo?.vagas
  };

  if (!dados.titulo || dados.titulo.length > 100) return { erro: 'Título obrigatório, até 100 caracteres' };
  if (!dados.sistema || dados.sistema.length > 60) return { erro: 'Sistema obrigatório, até 60 caracteres' };
  if (!dados.local || dados.local.length > 150) return { erro: 'Local obrigatório, até 150 caracteres' };

  // SEU DESAFIO: validar as vagas aqui (inteiro entre 1 e 50)
  if (!Number.isInteger(dados.vagas) || dados.vagas < 1 || dados.vagas > 50) {
    return { erro: 'Informe um número válido de vagas' };
  }

  const data = new Date(dados.data_hora);
  if (typeof dados.data_hora !== 'string' || Number.isNaN(data.getTime()) || data < new Date()) {
    return { erro: 'Informe uma data futura válida' };
  }
  return { dados };
}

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

async function criar(req, res) {
  const { dados, erro } = validarMesa(req.body);
  if (erro) return res.status(400).json({ erro });

  const id = await mesaModel.criar(req.session.usuarioId, dados);
  res.status(201).json(await mesaModel.buscarPorId(id));
}

async function atualizar(req, res) {
  const id = validarId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  const mesa = await mesaModel.buscarPorId(id);
  if (!mesa) return res.status(404).json({ erro: 'Mesa não encontrada' });
  if (mesa.mestre_id !== req.session.usuarioId) {
    return res.status(403).json({ erro: 'Só o mestre pode alterar esta mesa' });
  }

  const { dados, erro } = validarMesa(req.body);
  if (erro) return res.status(400).json({ erro });

  if (dados.vagas < await mesaModel.contarInscritos(id)) {
    return res.status(409).json({ erro: 'Há mais inscritos do que as vagas informadas' });
  }

  await mesaModel.atualizar(id, dados);
  res.status(200).json(await mesaModel.buscarPorId(id));
}

async function excluir(req, res) {
  const id = validarId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  const mesa = await mesaModel.buscarPorId(id);
  if (!mesa) return res.status(404).json({ erro: 'Mesa não encontrada' });
  if (mesa.mestre_id !== req.session.usuarioId) {
    return res.status(403).json({ erro: 'Só o mestre pode excluir esta mesa' });
  }

  await mesaModel.excluir(id);
  res.status(204).end();
}

module.exports = { listar, detalhar, criar, atualizar, excluir };