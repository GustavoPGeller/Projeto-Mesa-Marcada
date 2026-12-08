// =========================================================
// Mesa Marcada: frontend
// Fala com a API por fetch e atualiza a página pelo DOM.
// =========================================================

// ---------- estado ----------
let usuarioAtual = null;     // quem está logado (ou null)
let minhasInscricoes = [];   // IDs das mesas em que o usuário logado está inscrito
let mesaEmEdicao = null;     // a mesa que está sendo editada (ou null ao criar)

// ---------- elementos da página ----------
const $ = (id) => document.getElementById(id);

const lista = $('lista-mesas');
const mensagem = $('mensagem');           // estado da lista (vazia, erro)
const avisoGlobal = $('aviso-global');    // resultado das ações do usuário
const menu = $('menu');
const menuBotao = $('menu-botao');
const botaoLogin = $('botao-login');
const linkCriarMesa = $('link-criar-mesa');
const botaoNovaMesa = $('botao-nova-mesa');
const barraUsuario = $('barra-usuario');

const dialogoLogin = $('dialogo-login');
const dialogoMesa = $('dialogo-mesa');
const dialogoConfirmar = $('dialogo-confirmar');
const vistaLogin = $('vista-login');
const vistaCadastro = $('vista-cadastro');

const formLogin = $('form-login');
const formCadastro = $('form-cadastro');
const formMesa = $('form-mesa');
const msgLogin = $('msg-login');
const msgCadastro = $('msg-cadastro');
const msgMesa = $('msg-mesa');

const ERRO_REDE = 'Não foi possível falar com o servidor.';

// ---------- comunicação com a API ----------
// Devolve { ok, status, dados }. O 204 não tem corpo, por isso dados fica null.
async function chamarApi(metodo, url, corpo) {
  const resposta = await fetch(url, {
    method: metodo,
    headers: corpo ? { 'Content-Type': 'application/json' } : {},
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  const dados = resposta.status === 204 ? null : await resposta.json();
  return { ok: resposta.ok, status: resposta.status, dados };
}

// ---------- janelas (dialog) ----------
// Clicar fora da janela (no fundo escuro) fecha.
document.querySelectorAll('dialog').forEach((dialogo) => {
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });
});

// Botões com data-fechar (o "×") fecham a janela em que estão.
document.querySelectorAll('[data-fechar]').forEach((botao) => {
  botao.addEventListener('click', () => botao.closest('dialog').close());
});

// Abre a janela de confirmação e devolve true (Confirmar) ou false (Voltar, Esc ou clique fora).
function confirmar(texto) {
  $('texto-confirmacao').textContent = texto;
  dialogoConfirmar.returnValue = '';
  dialogoConfirmar.showModal();
  return new Promise((resolver) => {
    dialogoConfirmar.addEventListener(
      'close',
      () => resolver(dialogoConfirmar.returnValue === 'sim'),
      { once: true }
    );
  });
}

// ---------- menu do celular ----------
function fecharMenu() {
  menu.classList.remove('aberto');
  menuBotao.setAttribute('aria-expanded', 'false');
}

menuBotao.addEventListener('click', () => {
  const aberto = menu.classList.toggle('aberto');
  menuBotao.setAttribute('aria-expanded', String(aberto));
});

// qualquer clique em link ou botão do menu fecha o menu
menu.addEventListener('click', (evento) => {
  if (evento.target.closest('a, button')) fecharMenu();
});

// ---------- lista de mesas ----------
function criarCartao(mesa) {
  const cartao = document.createElement('article');
  cartao.className = 'cartao';

  const titulo = document.createElement('h3');
  titulo.textContent = mesa.titulo; // textContent: o texto nunca vira HTML (evita XSS)

  const descricao = document.createElement('p');
  descricao.className = 'descricao';
  descricao.textContent = mesa.descricao || 'Sem descrição.';

  const data = new Date(mesa.data_hora).toLocaleString('pt-BR');
  const linha1 = document.createElement('p');
  linha1.className = 'meta';
  linha1.textContent = `${mesa.sistema} · ${data} · ${mesa.local}`;

  const linha2 = document.createElement('p');
  linha2.className = 'meta';
  linha2.textContent =
    `${mesa.vagas_restantes} de ${mesa.vagas} ${mesa.vagas === 1 ? 'vaga' : 'vagas'} · Mestre: ${mesa.mestre}`;

  const aviso = document.createElement('p');
  aviso.className = 'meta';
  aviso.setAttribute('role', 'status');

  cartao.append(titulo, descricao, linha1, linha2);

    // só o mestre da mesa vê Editar e Excluir
  if (usuarioAtual && usuarioAtual.id === mesa.mestre_id) {
    const acoes = document.createElement('div');
    acoes.className = 'acoes';

    const editar = document.createElement('button');
    editar.type = 'button';
    editar.className = 'botao';
    editar.textContent = 'Editar';
    editar.addEventListener('click', () => abrirEditarMesa(mesa));

    const excluir = document.createElement('button');
    excluir.type = 'button';
    excluir.className = 'botao secundario';
    excluir.textContent = 'Excluir';
    excluir.addEventListener('click', async () => {
      if (!await confirmar(`Excluir a mesa "${mesa.titulo}"? As inscrições também serão apagadas.`)) return;
      try {
        const r = await chamarApi('DELETE', `/api/mesas/${mesa.id}`);
        if (!r.ok) {
          aviso.textContent = r.dados.erro; // 400, 401, 403 ou 404
          return;
        }
        avisoGlobal.textContent = `Mesa "${mesa.titulo}" excluída.`;
        carregarMesas();
      } catch {
        aviso.textContent = ERRO_REDE;
      }
    });

    acoes.append(editar, excluir);
    cartao.append(acoes);
  }

  // o mestre não se inscreve na própria mesa
  if (usuarioAtual && usuarioAtual.id !== mesa.mestre_id) {
    const inscrito = minhasInscricoes.includes(mesa.id);

    if (inscrito) {
      const marca = document.createElement('p');
      marca.className = 'inscrito';
      marca.textContent = 'Você está inscrito nesta mesa.';
      cartao.append(marca);
    }

    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao';
    botao.textContent = inscrito ? 'Cancelar inscrição' : 'Inscrever-me';

    botao.addEventListener('click', async () => {
      const pergunta = inscrito
        ? `Cancelar a sua inscrição em "${mesa.titulo}"?`
        : `Confirmar a sua inscrição em "${mesa.titulo}"?`;
      if (!await confirmar(pergunta)) return;

      try {
        const r = await chamarApi(
          inscrito ? 'DELETE' : 'POST',
          `/api/mesas/${mesa.id}/inscricoes`
        );
        if (!r.ok) {
          aviso.textContent = r.dados.erro; // 400, 401, 403, 404 ou 409
          return;
        }
        avisoGlobal.textContent = inscrito
          ? `Inscrição cancelada em "${mesa.titulo}".`
          : `Inscrição confirmada em "${mesa.titulo}"!`;
        carregarMesas(); // atualiza vagas e botões
      } catch {
        aviso.textContent = ERRO_REDE;
      }
    });
    cartao.append(botao);
  }

  cartao.append(aviso);
  return cartao;
}

async function carregarMesas() {
  try {
    const r = await chamarApi('GET', '/api/mesas');
    if (!r.ok) throw new Error('Não foi possível carregar as mesas');

    // só quem está logado tem inscrições para consultar
    minhasInscricoes = [];
    if (usuarioAtual) {
      const minhas = await chamarApi('GET', '/api/minhas-inscricoes');
      if (minhas.ok) minhasInscricoes = minhas.dados;
    }

    lista.replaceChildren(...r.dados.map(criarCartao));
    mensagem.textContent = r.dados.length ? '' : 'Nenhuma mesa cadastrada ainda.';
  } catch (erro) {
    mensagem.textContent = erro.message;
  }
}

// ---------- quem está logado ----------
// Troca o que aparece na tela conforme haja alguém logado ou não.
function mostrarUsuario(usuario) {
  usuarioAtual = usuario;
  botaoLogin.hidden = Boolean(usuario);
  barraUsuario.hidden = !usuario;
  linkCriarMesa.hidden = !usuario;
  botaoNovaMesa.hidden = !usuario;
  barraUsuario.replaceChildren();

  if (usuario) {
    const ola = document.createElement('span');
    ola.textContent = `Olá, ${usuario.nome}`;

    const sair = document.createElement('button');
    sair.type = 'button';
    sair.className = 'link';
    sair.textContent = 'Sair';
    sair.addEventListener('click', async () => {
      try {
        await chamarApi('POST', '/api/logout');
      } catch {
        // mesmo sem resposta, a tela volta ao estado de visitante
      }
      avisoGlobal.textContent = '';
      mostrarUsuario(null);
    });

    barraUsuario.append(ola, sair);
  }

  carregarMesas(); // redesenha a lista, pois os botões dependem do login
}

// Ao abrir a página, descobre se já existe uma sessão.
async function verificarSessao() {
  try {
    const r = await chamarApi('GET', '/api/eu');
    mostrarUsuario(r.ok ? r.dados : null);
  } catch {
    mostrarUsuario(null);
  }
}

// ---------- login e cadastro ----------
function mostrarVista(nome) {
  vistaLogin.hidden = nome !== 'login';
  vistaCadastro.hidden = nome !== 'cadastro';
}

botaoLogin.addEventListener('click', () => {
  msgLogin.textContent = '';
  mostrarVista('login');
  dialogoLogin.showModal();
});

$('ir-cadastro').addEventListener('click', () => {
  msgCadastro.textContent = '';
  mostrarVista('cadastro');
});

$('ir-login').addEventListener('click', () => {
  msgLogin.textContent = '';
  mostrarVista('login');
});

formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault(); // impede o recarregamento da página
  const dados = Object.fromEntries(new FormData(formLogin));

  try {
    const r = await chamarApi('POST', '/api/login', dados);
    if (!r.ok) {
      msgLogin.textContent = r.dados.erro; // 400 ou 401
      return;
    }
    msgLogin.textContent = '';
    formLogin.reset();
    dialogoLogin.close();
    mostrarUsuario(r.dados);
  } catch {
    msgLogin.textContent = ERRO_REDE;
  }
});

formCadastro.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(formCadastro));

  try {
    const r = await chamarApi('POST', '/api/usuarios', dados);
    if (!r.ok) {
      msgCadastro.textContent = r.dados.erro; // 400 ou 409
      return;
    }
    formCadastro.reset();
    mostrarVista('login');
    msgLogin.textContent = `Conta criada, ${r.dados.nome}! Agora entre com o seu e-mail e a sua senha.`;
  } catch {
    msgCadastro.textContent = ERRO_REDE;
  }
});

// ---------- criar mesa ----------
// converte a data do servidor para o formato do campo datetime-local (hora local)
function paraCampoData(iso) {
  const d = new Date(iso);
  const dois = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

function abrirCriarMesa() {
  mesaEmEdicao = null;
  formMesa.reset();
  msgMesa.textContent = '';
  $('titulo-dialogo-mesa').textContent = 'Criar mesa';
  $('botao-salvar-mesa').textContent = 'Criar mesa';
  dialogoMesa.showModal();
}

function abrirEditarMesa(mesa) {
  mesaEmEdicao = mesa;
  msgMesa.textContent = '';
  $('titulo-dialogo-mesa').textContent = 'Editar mesa';
  $('botao-salvar-mesa').textContent = 'Salvar alterações';
  formMesa.titulo.value = mesa.titulo;
  formMesa.sistema.value = mesa.sistema;
  formMesa.local.value = mesa.local;
  formMesa.data_hora.value = paraCampoData(mesa.data_hora);
  formMesa.vagas.value = mesa.vagas;
  formMesa.descricao.value = mesa.descricao || '';
  dialogoMesa.showModal();
}

linkCriarMesa.addEventListener('click', abrirCriarMesa);
botaoNovaMesa.addEventListener('click', abrirCriarMesa);

formMesa.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(formMesa));
  dados.vagas = Number(dados.vagas);
  // o campo devolve a hora local; o servidor espera uma data completa
  dados.data_hora = new Date(dados.data_hora).toISOString();

  try {
    const editando = mesaEmEdicao !== null;
    const r = await chamarApi(
      editando ? 'PUT' : 'POST',
      editando ? `/api/mesas/${mesaEmEdicao.id}` : '/api/mesas',
      dados
    );
    if (!r.ok) {
      msgMesa.textContent = r.dados.erro; // 400, 401, 403, 404 ou 409
      return;
    }
    formMesa.reset();
    dialogoMesa.close();
    avisoGlobal.textContent = editando
      ? `Mesa "${r.dados.titulo}" atualizada!`
      : `Mesa "${r.dados.titulo}" criada!`;
    mesaEmEdicao = null;
    carregarMesas();
  } catch {
    msgMesa.textContent = ERRO_REDE;
  }
});

// ---------- início ----------
verificarSessao();

// ---------- tema claro / escuro ----------
// O tema inicial é definido por um pequeno script no <head> do index.html
// (preferência salva ou tema do sistema). Aqui fica só o botão de trocar.
const botaoTema = $('botao-tema');
let temporizadorTema;

function atualizarBotaoTema() {
  const claro = document.documentElement.dataset.tema === 'claro';
  // o botão mostra o tema para o qual ele leva
  botaoTema.textContent = claro ? '🌙' : '☀️';
  botaoTema.setAttribute('aria-label', claro ? 'Mudar para o tema escuro' : 'Mudar para o tema claro');
  botaoTema.title = botaoTema.getAttribute('aria-label');
}

botaoTema.addEventListener('click', () => {
  const raiz = document.documentElement;
  const novo = raiz.dataset.tema === 'claro' ? 'escuro' : 'claro';
  // liga a transição suave só durante a troca (ver .trocando-tema no CSS)
  raiz.classList.add('trocando-tema');
  raiz.dataset.tema = novo;
  clearTimeout(temporizadorTema);
  temporizadorTema = setTimeout(() => raiz.classList.remove('trocando-tema'), 700);
  try { localStorage.setItem('tema', novo); } catch (e) { /* sem armazenamento: vale só nesta visita */ }
  atualizarBotaoTema();
});

atualizarBotaoTema();
