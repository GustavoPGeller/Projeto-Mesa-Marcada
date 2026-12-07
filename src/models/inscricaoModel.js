const pool = require('../data/db');

// Retorna { status: 'ok' | 'nao_encontrada' | 'mestre' | 'passada' | 'ja_inscrito' | 'lotada' }
async function inscrever(mesaId, usuarioId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // FOR UPDATE bloqueia esta mesa até o COMMIT: quem chegar junto espera
    const { rows } = await client.query(
      'SELECT mestre_id, vagas, data_hora FROM mesas WHERE id = $1 FOR UPDATE',
      [mesaId]
    );
    const mesa = rows[0];
    if (!mesa) { await client.query('ROLLBACK'); return { status: 'nao_encontrada' }; }
    if (mesa.mestre_id === usuarioId) { await client.query('ROLLBACK'); return { status: 'mestre' }; }
    if (mesa.data_hora < new Date()) { await client.query('ROLLBACK'); return { status: 'passada' }; }

    const ja = await client.query(
      'SELECT 1 FROM inscricoes WHERE mesa_id = $1 AND usuario_id = $2',
      [mesaId, usuarioId]
    );
    if (ja.rowCount > 0) { await client.query('ROLLBACK'); return { status: 'ja_inscrito' }; }

    const { rows: cont } = await client.query(
      'SELECT COUNT(*)::int AS total FROM inscricoes WHERE mesa_id = $1', [mesaId]
    );
    if (cont[0].total >= mesa.vagas) { await client.query('ROLLBACK'); return { status: 'lotada' }; }

    await client.query(
      'INSERT INTO inscricoes (usuario_id, mesa_id) VALUES ($1, $2)',
      [usuarioId, mesaId]
    );
    await client.query('COMMIT');
    return { status: 'ok' };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function cancelar(mesaId, usuarioId) {
  const r = await pool.query(
    'DELETE FROM inscricoes WHERE mesa_id = $1 AND usuario_id = $2',
    [mesaId, usuarioId]
  );
  return r.rowCount > 0;
}

async function listarPorMesa(mesaId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nome, i.criado_em
     FROM inscricoes i JOIN usuarios u ON u.id = i.usuario_id
     WHERE i.mesa_id = $1 ORDER BY i.criado_em`,
    [mesaId]
  );
  return rows;
}

async function idsDoUsuario(usuarioId) {
  const { rows } = await pool.query(
    'SELECT mesa_id FROM inscricoes WHERE usuario_id = $1', [usuarioId]
  );
  return rows.map((r) => r.mesa_id);
}

module.exports = { inscrever, cancelar, listarPorMesa, idsDoUsuario };