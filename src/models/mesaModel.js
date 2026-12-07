const pool = require('../data/db');

const SELECT_MESAS = `
  SELECT m.*, u.nome AS mestre,
         m.vagas - COUNT(i.usuario_id)::int AS vagas_restantes
  FROM mesas m
  JOIN usuarios u ON u.id = m.mestre_id
  LEFT JOIN inscricoes i ON i.mesa_id = m.id
`;

async function listar() {
  const { rows } = await pool.query(
    `${SELECT_MESAS} GROUP BY m.id, u.nome ORDER BY m.data_hora`
  );
  return rows;
}

async function buscarPorId(id) {
  const { rows } = await pool.query(
    `${SELECT_MESAS} WHERE m.id = $1 GROUP BY m.id, u.nome`,
    [id]
  );
  return rows[0];
}

async function criar(mestreId, d) {
  const { rows } = await pool.query(
    `INSERT INTO mesas (titulo, sistema, descricao, data_hora, local, vagas, mestre_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [d.titulo, d.sistema, d.descricao, d.data_hora, d.local, d.vagas, mestreId]
  );
  return rows[0].id;
}

async function atualizar(id, d) {
  await pool.query(
    `UPDATE mesas
     SET titulo = $1, sistema = $2, descricao = $3, data_hora = $4, local = $5, vagas = $6
     WHERE id = $7`,
    [d.titulo, d.sistema, d.descricao, d.data_hora, d.local, d.vagas, id]
  );
}

async function excluir(id) {
  await pool.query('DELETE FROM mesas WHERE id = $1', [id]);
}

async function contarInscritos(id) {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS total FROM inscricoes WHERE mesa_id = $1', [id]
  );
  return rows[0].total;
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir, contarInscritos };