CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha_hash VARCHAR(60) NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE mesas (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(100) NOT NULL,
  sistema VARCHAR(60) NOT NULL,
  descricao TEXT,
  data_hora TIMESTAMPTZ NOT NULL,
  local VARCHAR(150) NOT NULL,
  vagas INTEGER NOT NULL CHECK (vagas > 0),
  mestre_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE inscricoes (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  mesa_id INTEGER NOT NULL REFERENCES mesas(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (usuario_id, mesa_id)
);

-- Dados de exemplo (este usuário não serve para login)
INSERT INTO usuarios (nome, email, senha_hash) VALUES
  ('Mestre Exemplo', 'mestre@exemplo.test',
   '$2b$10$VSWmXeVUcMeh1sBp9UQiIeDmUinUiT6h3uVDkcSNu0ARpol9mSgHe');

INSERT INTO mesas (titulo, sistema, descricao, data_hora, local, vagas, mestre_id) VALUES
  ('A Casa no Fim da Rua', 'Ordem Paranormal', 'Aventura de uma noite',
   '2026-12-19 19:00-03', 'Online', 4, 1);