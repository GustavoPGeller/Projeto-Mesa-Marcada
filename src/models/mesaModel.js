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

module.exports = { listar, buscarPorId };