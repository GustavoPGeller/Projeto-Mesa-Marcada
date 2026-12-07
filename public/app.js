const lista = document.getElementById('lista-mesas');
const mensagem = document.getElementById('mensagem');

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

  cartao.append(titulo, detalhes);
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

carregarMesas();