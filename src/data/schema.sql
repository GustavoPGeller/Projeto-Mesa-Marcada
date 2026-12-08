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

-- Dados de exemplo
-- Senhas: admin@admin.com = admin123 | jogador1@ e jogador2@ = jogador123
INSERT INTO usuarios (nome, email, senha_hash) VALUES
  ('Admin', 'admin@admin.com', '$2b$12$QtYyva11DAMSR87xM6QwWOY2CrbHycYRZeexmpYhDqJIxk/WW2hxW'),
  ('Jogador 1', 'jogador1@jogador.com', '$2b$12$nXz720EGpWXL4AVpxEZETurZXHHE2onyGpyMZLGQWWFO5Jb9ssLz6'),
  ('Jogador 2', 'jogador2@jogador.com', '$2b$12$RQxCB3sPQE22PrmasR8wJOgmKAVozB//Tq5e/bsLz46KEPXTpoBIG');

INSERT INTO mesas (titulo, sistema, descricao, data_hora, local, vagas, mestre_id) VALUES
  ('Carga Mortal', 'Ordem Paranormal', 'Recupere um artefato misterioso no porto de Santos', '2026-12-19 19:00-03', 'Online', 4, 1),
  ('Os Espinhos da Aurora Escarlate', 'Ordem Paranormal', 'Investigue diversos desaparecimentos em Aurora, a cidade das flores', '2026-12-20 19:00-03', 'Online', 3, 1),
  ('Nas Profundezas', 'D&D', 'O grupo se encontra em um lugar estranho com criaturas jamais vistas antes!', '2026-12-21 19:00-03', 'Online', 1, 1);

-- Jogador 1 na Mesa 2 (para demonstrar o cancelamento);
-- Jogador 2 na Mesa 3, que tem 1 vaga (para demonstrar a mesa lotada)
INSERT INTO inscricoes (usuario_id, mesa_id) VALUES (2, 2), (3, 3);