const lista = document.getElementById('lista-mesas');
const mensagem = document.getElementById('mensagem');
let usuarioAtual = null; // quem está logado (ou null)

function criarCartao(mesa) {
  const cartao = document.createElement('article');
  cartao.className = 'cartao';

  const titulo = document.createElement('h3');
  titulo.textContent = mesa.titulo;

  const detalhes = document.createElement('p');
  const data = new Date(mesa.data_hora).toLocaleString('pt-BR');
  detalhes.textContent =
    `${mesa.sistema} · ${data} · ${mesa.local} · ` +
    `${mesa.vagas_restantes} de ${mesa.vagas} vagas · Mestre: ${mesa.mestre}`;

  const aviso = document.createElement('p');
  aviso.setAttribute('role', 'status');

  cartao.append(titulo, detalhes);

  // o botão só aparece para quem está logado e não é o mestre da mesa
  if (usuarioAtual && usuarioAtual.id !== mesa.mestre_id) {
    const botao = document.createElement('button');
    botao.textContent = 'Inscrever-me';
    botao.addEventListener('click', async () => {
      try {
        const resposta = await fetch(`/api/mesas/${mesa.id}/inscricoes`, { method: 'POST' });
        if (!resposta.ok) {
          aviso.textContent = (await resposta.json()).erro; // 409, 400, 404...
          return;
        }
        carregarMesas(); // vagas atualizadas
      } catch {
        aviso.textContent = 'Não foi possível falar com o servidor.';
      }
    });
    cartao.append(botao);
  }

  cartao.append(aviso);
  return cartao;
}

async function carregarMesas() {
  try {
    const resposta = await fetch('/api/mesas');
    if (!resposta.ok) throw new Error('Não foi possível carregar as mesas');

    const mesas = await resposta.json();
    lista.replaceChildren(...mesas.map(criarCartao));
    mensagem.textContent = mesas.length ? '' : 'Nenhuma mesa cadastrada ainda.';
  } catch (erro) {
    mensagem.textContent = erro.message;
  }
}

const formCadastro = document.getElementById('form-cadastro');
const msgCadastro = document.getElementById('msg-cadastro');

formCadastro.addEventListener('submit', async (evento) => {
  evento.preventDefault(); // impede o recarregamento da página

  const dados = Object.fromEntries(new FormData(formCadastro));

  try {
    const resposta = await fetch('/api/usuarios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const corpo = await resposta.json();

    if (!resposta.ok) {
      msgCadastro.textContent = corpo.erro; // mostra o 400 ou o 409
      return;
    }
    msgCadastro.textContent = `Conta criada! Bem-vindo, ${corpo.nome}.`;
    formCadastro.reset();
  } catch {
    msgCadastro.textContent = 'Não foi possível falar com o servidor.';
  }
});

const barraUsuario = document.getElementById('barra-usuario');
const areaLogin = document.getElementById('area-login');
const areaConta = document.getElementById('area-conta');
const formLogin = document.getElementById('form-login');
const msgLogin = document.getElementById('msg-login');

// Troca o que aparece na tela conforme haja alguém logado ou não
function mostrarUsuario(usuario) {
  usuarioAtual = usuario;
  barraUsuario.replaceChildren();
  areaLogin.hidden = Boolean(usuario);
  areaConta.hidden = Boolean(usuario);
  document.getElementById('area-criar-mesa').hidden = !usuario;

  if (usuario) {
    const ola = document.createElement('span');
    ola.textContent = `Olá, ${usuario.nome} `;

    const sair = document.createElement('button');
    sair.textContent = 'Sair';
    sair.addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' });
      mostrarUsuario(null);
    });
    barraUsuario.append(ola, sair);
  }

  carregarMesas(); // redesenha a lista, pois os botões dependem do login
}

// Ao abrir a página, descobre se já existe uma sessão
async function verificarSessao() {
  try {
    const resposta = await fetch('/api/eu');
    mostrarUsuario(resposta.ok ? await resposta.json() : null);
  } catch {
    mostrarUsuario(null);
  }
}

formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(formLogin));

  try {
    const resposta = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const corpo = await resposta.json();

    if (!resposta.ok) {
      msgLogin.textContent = corpo.erro; // mostra o 400 ou o 401
      return;
    }
    msgLogin.textContent = '';
    formLogin.reset();
    mostrarUsuario(corpo);
  } catch {
    msgLogin.textContent = 'Não foi possível falar com o servidor.';
  }
});

const formMesa = document.getElementById('form-mesa');
const msgMesa = document.getElementById('msg-mesa');

formMesa.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(formMesa));
  dados.vagas = Number(dados.vagas);
  // o campo devolve a hora local; o servidor espera uma data completa
  dados.data_hora = new Date(dados.data_hora).toISOString();

  try {
    const resposta = await fetch('/api/mesas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const corpo = await resposta.json();

    if (!resposta.ok) {
      msgMesa.textContent = corpo.erro; // 400 ou 401
      return;
    }
    msgMesa.textContent = `Mesa "${corpo.titulo}" criada!`;
    formMesa.reset();
    carregarMesas();
  } catch {
    msgMesa.textContent = 'Não foi possível falar com o servidor.';
  }
});

verificarSessao();