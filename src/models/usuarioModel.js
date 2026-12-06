const pool = require('../data/db');

async function criar(nome, email, senhaHash) {
  const { rows } = await pool.query(
    `INSERT INTO usuarios (nome, email, senha_hash)
     VALUES ($1, $2, $3)
     RETURNING id, nome, email`,
    [nome, email, senhaHash]
  );
  return rows[0];
}

async function buscarPorEmail(email) {
  const { rows } = await pool.query(
    'SELECT * FROM usuarios WHERE email = $1', [email]
  );
  return rows[0];
}

module.exports = { criar, buscarPorEmail };