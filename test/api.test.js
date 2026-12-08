// =========================================================
// Testes automatizados da API (rodam com: npm test)
//
// Usam o test runner que já vem no Node (node:test) e o fetch.
// O servidor é iniciado numa porta livre, só durante os testes.
// Os dados criados aqui usam e-mails "teste-auto-...@teste.test"
// e são apagados no começo e no fim da execução.
// =========================================================

require('dotenv').config({ quiet: true }); // precisa vir antes do app (ele lê o SESSION_SECRET)

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

const app = require('../src/app');
const pool = require('../src/data/db');

// O cookie da sessão é "Secure" (só viaja por HTTPS), e aqui usamos HTTP.
// Com "trust proxy" e o cabeçalho X-Forwarded-Proto: https, o Express
// passa a tratar a requisição como segura, sem mexer no código do app.
app.set('trust proxy', true);

const SENHA = 'senha12345';
const PADRAO_EMAIL = 'teste-auto-%@teste.test';
const amanha = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

let servidor;
let base;

// ---------- apoio ----------

// Faz uma requisição e devolve { status, dados, cookie }.
async function chamar(metodo, caminho, { corpo, cookie } = {}) {
  const resposta = await fetch(base + caminho, {
    method: metodo,
    headers: {
      'X-Forwarded-Proto': 'https',
      ...(corpo ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {})
    },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  const texto = await resposta.text();
  return {
    status: resposta.status,
    dados: texto ? JSON.parse(texto) : null,
    // "connect.sid=...; Path=/; ..." -> fica só com "connect.sid=..."
    cookie: (resposta.headers.get('set-cookie') || '').split(';')[0]
  };
}

let contador = 0;
// Cadastra e loga um usuário novo. Devolve { id, cookie }.
async function novoUsuario(nome) {
  const email = `teste-auto-${Date.now()}-${contador++}@teste.test`;
  const cadastro = await chamar('POST', '/api/usuarios', { corpo: { nome, email, senha: SENHA } });
  assert.strictEqual(cadastro.status, 201);
  const login = await chamar('POST', '/api/login', { corpo: { email, senha: SENHA } });
  assert.strictEqual(login.status, 200);
  return { id: login.dados.id, email, cookie: login.cookie };
}

function dadosMesa(extra = {}) {
  return {
    titulo: 'Mesa de teste',
    sistema: 'Sistema de teste',
    local: 'Online',
    data_hora: amanha(),
    vagas: 2,
    descricao: 'Criada pelos testes automáticos',
    ...extra
  };
}

async function limpar() {
  // todas as chaves estrangeiras têm ON DELETE CASCADE:
  // apagar o usuário apaga também as mesas e inscrições dele
  await pool.query('DELETE FROM usuarios WHERE email LIKE $1', [PADRAO_EMAIL]);
}

before(async () => {
  await limpar();
  servidor = http.createServer(app).listen(0); // porta 0 = o sistema escolhe uma livre
  await new Promise((ok) => servidor.once('listening', ok));
  base = `http://localhost:${servidor.address().port}`;
});

after(async () => {
  await limpar();
  await new Promise((ok) => servidor.close(ok));
  await pool.end();
});

// ---------- leitura pública ----------

test('GET /api/status responde 200', async () => {
  const r = await chamar('GET', '/api/status');
  assert.strictEqual(r.status, 200);
});

test('GET /api/mesas responde 200 com uma lista', async () => {
  const r = await chamar('GET', '/api/mesas');
  assert.strictEqual(r.status, 200);
  assert.ok(Array.isArray(r.dados));
});

test('GET /api/mesas/abc responde 400 e /api/mesas/999999999 responde 404', async () => {
  assert.strictEqual((await chamar('GET', '/api/mesas/abc')).status, 400);
  assert.strictEqual((await chamar('GET', '/api/mesas/999999999')).status, 404);
});

test('GET /api/mesas/0 responde 400', async () => {
  assert.strictEqual((await chamar('GET', '/api/mesas/0')).status, 400);
});

// ---------- autenticação ----------

test('rota protegida sem login responde 401', async () => {
  const r = await chamar('POST', '/api/mesas', { corpo: dadosMesa() });
  assert.strictEqual(r.status, 401);
});

test('cadastro sem senha responde 400', async () => {
  const email = `teste-auto-${Date.now()}-cadastro@teste.test`;
  const ok = await chamar('POST', '/api/usuarios', { corpo: { nome: 'Fulano', email, senha: SENHA } });
  assert.strictEqual(ok.status, 201);
  assert.strictEqual(ok.dados.senha_hash, undefined);

  const semSenha = await chamar('POST', '/api/usuarios', {
  corpo: { nome: 'Fulano', email: `teste-auto-${Date.now()}-semsenha@teste.test` }
  });
  assert.strictEqual(semSenha.status, 400);
});

test('cadastro: 201 válido, 400 com senha curta, 409 com e-mail repetido', async () => {
  const email = `teste-auto-${Date.now()}-cadastro@teste.test`;
  const ok = await chamar('POST', '/api/usuarios', { corpo: { nome: 'Fulano', email, senha: SENHA } });
  assert.strictEqual(ok.status, 201);
  assert.strictEqual(ok.dados.senha_hash, undefined); // o hash nunca volta para o cliente

  const curta = await chamar('POST', '/api/usuarios', {
    corpo: { nome: 'Fulano', email: `teste-auto-${Date.now()}-curta@teste.test`, senha: '123' }
  });
  assert.strictEqual(curta.status, 400);

  const repetido = await chamar('POST', '/api/usuarios', { corpo: { nome: 'Fulano', email, senha: SENHA } });
  assert.strictEqual(repetido.status, 409);
});

test('login: 401 com senha errada, 200 com a certa; logout: 204 e a sessão acaba', async () => {
  const email = `teste-auto-${Date.now()}-login@teste.test`;
  await chamar('POST', '/api/usuarios', { corpo: { nome: 'Fulano', email, senha: SENHA } });

  const errado = await chamar('POST', '/api/login', { corpo: { email, senha: 'senhaerrada1' } });
  assert.strictEqual(errado.status, 401);

  const certo = await chamar('POST', '/api/login', { corpo: { email, senha: SENHA } });
  assert.strictEqual(certo.status, 200);
  assert.ok(certo.cookie.startsWith('connect.sid='));

  assert.strictEqual((await chamar('GET', '/api/eu', { cookie: certo.cookie })).status, 200);
  assert.strictEqual((await chamar('POST', '/api/logout', { cookie: certo.cookie })).status, 204);
  assert.strictEqual((await chamar('GET', '/api/eu', { cookie: certo.cookie })).status, 401);
});

// ---------- mesas ----------

test('criar mesa: 400 com dados inválidos e 201 com dados válidos', async () => {
  const mestre = await novoUsuario('Mestre');

  const semVagas = await chamar('POST', '/api/mesas', { corpo: dadosMesa({ vagas: 0 }), cookie: mestre.cookie });
  assert.strictEqual(semVagas.status, 400);

  const passada = await chamar('POST', '/api/mesas', {
    corpo: dadosMesa({ data_hora: '2020-01-01T10:00:00.000Z' }),
    cookie: mestre.cookie
  });
  assert.strictEqual(passada.status, 400);

  const ok = await chamar('POST', '/api/mesas', { corpo: dadosMesa(), cookie: mestre.cookie });
  assert.strictEqual(ok.status, 201);
  assert.strictEqual(ok.dados.mestre_id, mestre.id);
});

test('só o mestre edita e exclui a mesa (403 para os outros); depois da exclusão, 404', async () => {
  const mestre = await novoUsuario('Mestre');
  const outro = await novoUsuario('Outro');
  const mesa = (await chamar('POST', '/api/mesas', { corpo: dadosMesa(), cookie: mestre.cookie })).dados;
  const rota = `/api/mesas/${mesa.id}`;

  assert.strictEqual((await chamar('PUT', rota, { corpo: dadosMesa(), cookie: outro.cookie })).status, 403);
  assert.strictEqual((await chamar('DELETE', rota, { cookie: outro.cookie })).status, 403);

  const editada = await chamar('PUT', rota, { corpo: dadosMesa({ titulo: 'Novo título' }), cookie: mestre.cookie });
  assert.strictEqual(editada.status, 200);
  assert.strictEqual(editada.dados.titulo, 'Novo título');

  assert.strictEqual((await chamar('DELETE', rota, { cookie: mestre.cookie })).status, 204);
  assert.strictEqual((await chamar('GET', rota)).status, 404);
});

// ---------- inscrições ----------

test('inscrição: 201, repetida 409, cancelar 204, cancelar de novo 404, mestre na própria mesa 403', async () => {
  const mestre = await novoUsuario('Mestre');
  const jogador = await novoUsuario('Jogador');
  const mesa = (await chamar('POST', '/api/mesas', { corpo: dadosMesa(), cookie: mestre.cookie })).dados;
  const rota = `/api/mesas/${mesa.id}/inscricoes`;

  assert.strictEqual((await chamar('POST', rota, { cookie: jogador.cookie })).status, 201);
  assert.strictEqual((await chamar('POST', rota, { cookie: jogador.cookie })).status, 409);
  assert.strictEqual((await chamar('DELETE', rota, { cookie: jogador.cookie })).status, 204);
  assert.strictEqual((await chamar('DELETE', rota, { cookie: jogador.cookie })).status, 404);
  assert.strictEqual((await chamar('POST', rota, { cookie: mestre.cookie })).status, 403);
});

test('mesa lotada responde 409 e reduzir as vagas abaixo dos inscritos responde 409', async () => {
  const mestre = await novoUsuario('Mestre');
  const jogadorA = await novoUsuario('Jogador A');
  const jogadorB = await novoUsuario('Jogador B');
  const mesa = (await chamar('POST', '/api/mesas', { corpo: dadosMesa({ vagas: 1 }), cookie: mestre.cookie })).dados;
  const rota = `/api/mesas/${mesa.id}/inscricoes`;

  assert.strictEqual((await chamar('POST', rota, { cookie: jogadorA.cookie })).status, 201);
  const lotada = await chamar('POST', rota, { cookie: jogadorB.cookie });
  assert.strictEqual(lotada.status, 409);

  // com 2 vagas e 2 inscritos, reduzir para 1 vaga conflita com os inscritos
  await chamar('PUT', `/api/mesas/${mesa.id}`, { corpo: dadosMesa({ vagas: 2 }), cookie: mestre.cookie });
  assert.strictEqual((await chamar('POST', rota, { cookie: jogadorB.cookie })).status, 201);
  const reducao = await chamar('PUT', `/api/mesas/${mesa.id}`, { corpo: dadosMesa({ vagas: 1 }), cookie: mestre.cookie });
  assert.strictEqual(reducao.status, 409);
});
