# Mesa Marcada

Aplicação web para organizar sessões de RPG de mesa. Projeto da disciplina de Desenvolvimento Web I.

## 1. Descrição

O objetivo do projeto é construir uma aplicação completa (frontend, backend e banco de dados) com autenticação, validações e HTTPS.

A **Mesa Marcada** é um mural de mesas de RPG. Qualquer visitante vê as mesas disponíveis (título, sistema, data, local, vagas e mestre). Quem tem conta pode **criar mesas** e **se inscrever** nas de outras pessoas. O criador da mesa é o mestre dela e é o único que pode editá-la ou excluí-la. A lista de jogadores inscritos só pode ser consultada por usuários logados (pela API).

Regras principais:
- A inscrição exige login.
- Só o mestre edita ou exclui a própria mesa.
- O mestre não se inscreve na própria mesa.
- Não é possível se inscrever duas vezes na mesma mesa nem em mesa lotada.
- A contagem de vagas é feita dentro de uma transação com bloqueio da linha da mesa, para que duas inscrições simultâneas não ultrapassem o limite.

## 2. Tecnologias

| Camada | Tecnologia |
|---|---|
| Backend | Node.js (testado na v24), Express 5 |
| Banco de dados | PostgreSQL 18 em Docker (Docker Compose; só o banco roda no container, a aplicação roda direto no Node), driver `pg` |
| Autenticação | `express-session` (sessão com cookie) e `bcrypt` (hash de senha) |
| Configuração | `dotenv` |
| Frontend | HTML, CSS e JavaScript puro, com `fetch`; janelas com `<dialog>` e tema por variáveis CSS |
| HTTPS | certificado local gerado com `mkcert` |
| Testes | `node:test` (já vem no Node) e `fetch`, sem bibliotecas extras |
| Versionamento | Git e GitHub |
| Editor | VS Code |

## 3. Como instalar e executar

**Pré-requisitos:** Node.js 18 ou superior, Git, Docker Desktop e mkcert.

```bash
git clone https://github.com/GustavoPGeller/Projeto-Mesa-Marcada.git
cd Projeto-Mesa-Marcada
npm install
```

**1. Variáveis de ambiente.** Copie `.env.example` para `.env` e preencha os valores:

```
DB_HOST=localhost
DB_PORT=5433
DB_USER=mesa
DB_PASSWORD=troque_esta_senha
DB_NAME=mesamarcada
SESSION_SECRET=um_valor_longo_e_aleatorio
```

Use uma senha de banco só com letras e números, sem aspas nem espaços (caracteres como `$` e `#` são lidos de forma diferente pelo Docker Compose e pelo `dotenv`).

Para gerar o `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**2. Banco de dados.** Com o Docker Desktop aberto e o `.env` já preenchido:

```bash
docker compose up -d
```

Na primeira vez, o container executa `src/data/schema.sql`, que cria as tabelas e insere os dados de exemplo (veja abaixo). Para recriar o banco do zero (**apaga todos os dados**): `docker compose down -v` e depois `docker compose up -d`.

**Atenção:** a senha do banco só é gravada quando o banco é criado. Se você mudar o `DB_PASSWORD` depois do primeiro `docker compose up`, o app passa a receber `password authentication failed for user "mesa"`. Nesse caso, recrie o banco com `docker compose down -v` e `docker compose up -d`.

**3. Certificado HTTPS local.**

```bash
mkcert -install
mkdir certs
mkcert -key-file certs/localhost-key.pem -cert-file certs/localhost.pem localhost 127.0.0.1 ::1
```

A pasta `certs/` não é versionada (está no `.gitignore`).

**4. Iniciar o servidor.**

```bash
npm start
```

Acesse **https://localhost:3000**.

**5. Rodar os testes automatizados (opcional).** Com o banco no ar:

```bash
npm test
```

Veja a seção 10.

### Dados de exemplo

O `schema.sql` cria três contas e três mesas, para a aplicação já poder ser demonstrada depois de `docker compose up -d`:

| Conta | E-mail | Senha |
|---|---|---|
| Mestre | `admin@admin.com` | `admin123` |
| Jogador 1 | `jogador1@jogador.com` | `jogador123` |
| Jogador 2 | `jogador2@jogador.com` | `jogador123` |

São contas de demonstração: as senhas são públicas e não devem ser usadas em nenhum outro serviço. No banco, só o hash bcrypt é guardado (os dois jogadores têm a mesma senha, mas hashes diferentes por causa do salt).

| Mesa | Mestre | Vagas | Situação | O que demonstra |
|---|---|---|---|---|
| Carga Mortal | Admin | 4 | sem inscritos | inscrição (201) |
| Os Espinhos da Aurora Escarlate | Admin | 3 | Jogador 1 inscrito | cancelamento (204) |
| Nas Profundezas | Admin | 1 | Jogador 2 inscrito | mesa lotada (409) |

Observações:
- Os `id`s usados no script (1, 2 e 3) valem para um banco recém-criado. Para recarregar os dados de exemplo, recrie o banco com `docker compose down -v`.
- As mesas estão marcadas para 19, 20 e 21/12/2026. Depois dessas datas, a inscrição responde `400` ("Esta mesa já aconteceu"); basta ajustar as datas no `schema.sql` e recriar o banco.

## 4. Arquitetura

O fluxo de uma requisição segue camadas em sentido único:

```
navegador (fetch) → rotas → middlewares → controllers → models → PostgreSQL
```

- **Rotas:** ligam método e URL a um controller.
- **Middlewares:** `requireLogin` responde `401` a quem não tem sessão.
- **Controllers:** leem a requisição, validam os dados e escolhem o código de status.
- **Models:** únicos arquivos com SQL, sempre com parâmetros (`$1`, `$2`).
- **`app.js` e `index.js`:** o primeiro monta a aplicação, o segundo sobe o servidor HTTPS.

```
.
├── public/                 # frontend: index.html, style.css, app.js
│   └── img/                # logo e ícone da aba (SVG)
├── test/                   # api.test.js (testes automatizados)
├── src/
│   ├── controllers/        # mesa, inscrição, usuário e autenticação
│   ├── data/               # db.js (conexão) e schema.sql (tabelas e dados de exemplo)
│   ├── middlewares/        # auth.js (requireLogin)
│   ├── models/             # mesaModel, inscricaoModel, usuarioModel
│   ├── routes/             # mesas, usuarios, auth
│   ├── app.js
│   └── index.js
├── docker-compose.yml
├── .env.example
├── package.json
└── README.md
```

### Interface (frontend)

Uma única página (`public/index.html`), sem frameworks:

- **Cabeçalho fixo** com logo, links "Mesas" e "Sobre", botão de trocar o tema, botão de entrar e, depois do login, o nome do usuário, "Criar mesa" e "Sair". No celular, os itens ficam num menu ☰.
- **Mesas:** lista em cartões que se ajustam à largura da tela. Cada cartão mostra título, sistema, data, local, vagas restantes e mestre, com o botão de inscrever ou cancelar inscrição. Para o mestre da mesa, esses botões são trocados por **Editar** (abre a janela de criação preenchida e envia `PUT`) e **Excluir** (pede confirmação e envia `DELETE`). Esconder os botões é só aparência: a permissão é conferida no servidor (`403`).
- **Janelas** (`<dialog>`) para login/cadastro, criação e edição de mesa e confirmação de inscrição, cancelamento e exclusão.
- **Sobre:** apresentação do projeto e perguntas frequentes (FAQ, com `<details>`).
- **Rodapé** com o nome do projeto, o autor e o link do GitHub.
- **Temas claro e escuro:** o escuro é roxo e o claro é bege com vermelho suave. Todas as cores ficam em variáveis CSS: o tema escuro em `:root` e o claro em `:root[data-tema="claro"]`, então nenhuma outra regra muda entre os temas. Na primeira visita, o site segue o tema do sistema (`prefers-color-scheme`); depois que o usuário clica no botão (ícone ☀️/🌙), a escolha fica salva no navegador (`localStorage`). Um pequeno script no `<head>` aplica o tema antes de a página aparecer, para não piscar o tema errado, e a troca tem uma transição suave de cores. Animações são reduzidas para quem ativa `prefers-reduced-motion`.
- **Logo e ícone da aba:** um d20 em SVG, em duas versões (traço claro e traço escuro). O logo do cabeçalho acompanha o tema do site, e o ícone da aba muda conforme o tema do navegador (`prefers-color-scheme`). O site é genérico de RPG e não usa marcas nem identidade visual de nenhum sistema.

## 5. Banco de dados

| Tabela | Campos principais |
|---|---|
| `usuarios` | `id`, `nome`, `email` (único), `senha_hash`, `criado_em` |
| `mesas` | `id`, `titulo`, `sistema`, `descricao`, `data_hora`, `local`, `vagas` (maior que 0), `mestre_id` |
| `inscricoes` | `usuario_id`, `mesa_id`, `criado_em` (chave primária composta) |

Relações:
- Um usuário é mestre de várias mesas (`mesas.mestre_id`).
- Um usuário se inscreve em várias mesas, e uma mesa tem vários inscritos (`inscricoes`).
- A chave primária composta impede inscrição repetida.
- `ON DELETE CASCADE` remove as inscrições de uma mesa excluída.

## 6. API

| Método | Rota | Acesso | Status |
|---|---|---|---|
| POST | `/api/usuarios` | público | 201, 400, 409 |
| POST | `/api/login` | público | 200, 400, 401 |
| POST | `/api/logout` | logado | 204, 401 |
| GET | `/api/eu` | logado | 200, 401 |
| GET | `/api/minhas-inscricoes` | logado | 200, 401 |
| GET | `/api/mesas` | público | 200 |
| GET | `/api/mesas/:id` | público | 200, 400, 404 |
| POST | `/api/mesas` | logado | 201, 400, 401 |
| PUT | `/api/mesas/:id` | mestre da mesa | 200, 400, 401, 403, 404, 409 |
| DELETE | `/api/mesas/:id` | mestre da mesa | 204, 400, 401, 403, 404 |
| GET | `/api/mesas/:id/inscricoes` | logado | 200, 400, 401, 404 |
| POST | `/api/mesas/:id/inscricoes` | logado | 201, 400, 401, 403, 404, 409 |
| DELETE | `/api/mesas/:id/inscricoes` | logado | 204, 400, 401, 404 |
| GET | `/api/status` | público | 200 |

Significado dos códigos:
- **400:** dados inválidos (campo vazio, e-mail sem `@`, ID mal formado, JSON quebrado, data passada).
- **401:** sem login.
- **403:** logado, mas sem permissão (mesa de outro mestre; mestre na própria mesa).
- **404:** recurso inexistente.
- **409:** conflito (e-mail repetido, já inscrito, mesa lotada, vagas menores que os inscritos).
- **500:** erro inesperado, tratado por um middleware final que não expõe detalhes ao cliente.

Toda validação é feita no servidor. A validação do navegador (`required`, `minlength`) é só conforto.

## 7. Autenticação e segurança

- **Cadastro e login** com e-mail e senha. A senha tem de 8 a 72 caracteres (limite do bcrypt, em bytes).
- **Hash com bcrypt** (custo 12); a senha nunca é armazenada em texto puro. O login compara a senha digitada com o hash usando `bcrypt.compare`.
- **Sessão com cookie** (`express-session`): o servidor guarda `usuarioId` e `usuarioNome`; o navegador só recebe o ID da sessão, assinado com `SESSION_SECRET`.
- **Cookie:** `HttpOnly` (o JavaScript da página não lê), `Secure` (só trafega por HTTPS), `SameSite=Lax` e validade de 1 hora.
- **Login** regenera o ID da sessão; **logout** destrói a sessão e remove o cookie.
- **Rotas protegidas** passam pelo `requireLogin` (`401`). A autorização por dono da mesa é conferida no servidor (`403`).
- **SQL Injection:** todas as consultas usam parâmetros.
- **XSS:** o frontend insere texto com `textContent`, e não `innerHTML`.
- **Segredos** ficam no `.env`, fora do repositório. As senhas das contas de exemplo são públicas de propósito (seção 3) e valem só para demonstração.

## 8. HTTPS

O servidor usa o módulo `https` do Node com um certificado local gerado pelo `mkcert`. A autoridade local do mkcert é instalada no sistema, por isso o navegador aceita o certificado sem avisos. Como o certificado e a chave são específicos de cada máquina, não são versionados: quem for executar o projeto gera os seus (seção 3).

## 9. Decisões de projeto

- **Sessão com cookie em vez de JWT.** O servidor guarda a sessão e o navegador só recebe um ID dentro de um cookie `HttpOnly`, que o JavaScript da página não lê. Com sessão, o logout realmente encerra o acesso (a sessão é destruída no servidor), o que é mais difícil com um JWT já emitido. O custo é o servidor guardar o estado (hoje, na memória).
- **Banco relacional (PostgreSQL).** Usuários, mesas e inscrições se relacionam, então chaves estrangeiras, a chave primária composta em `inscricoes` e o `ON DELETE CASCADE` garantem a consistência no próprio banco.
- **Transação com `SELECT ... FOR UPDATE` na inscrição.** Duas pessoas podem tentar pegar a última vaga ao mesmo tempo. O bloqueio da linha da mesa faz uma esperar a outra, e a contagem de vagas nunca passa do limite.
- **Validação no servidor e no navegador.** O navegador (`required`, `min`, `minlength`) só dá retorno rápido ao usuário, mas qualquer pessoa pode enviar requisições sem passar pela tela. Por isso o servidor valida tudo e responde `400` com mensagem clara.
- **Códigos de status separados.** `401` (sem login), `403` (logado, mas sem permissão) e `409` (conflito com o estado atual, como mesa lotada) respondem a situações diferentes, e o frontend mostra a mensagem recebida em cada caso.
- **Camadas (rotas, middlewares, controllers, models).** Cada camada tem uma responsabilidade. Só os models têm SQL, sempre com parâmetros, o que evita SQL Injection.
- **Hash com bcrypt, custo 12.** O custo deixa o cálculo propositalmente lento, o que encarece ataques de força bruta. O salt fica dentro do próprio hash.
- **Frontend sem framework.** HTML, CSS e JavaScript puro com `fetch`, e `textContent` em vez de `innerHTML` para evitar XSS. Assim, todo o caminho do clique até o banco fica visível no código.
- **Docker só para o banco.** Evita instalar o PostgreSQL na máquina e deixa o banco reproduzível com um comando.

## 10. Testes

### Testes manuais

Feitos pela interface e por requisições manuais (console do navegador), com os resultados conferidos:

- **Mesas:** listagem (200), ID mal formado (400), ID inexistente (404), criação com dados inválidos (400) e válidos (201).
- **Cadastro:** válido (201), e-mail repetido (409), senha curta e e-mail inválido (400).
- **Login e logout:** senha errada (401), campos vazios (400), login correto (200), `GET /api/eu` com e sem sessão e logout (204).
- **Rotas protegidas:** requisição sem login (401) e, nos testes automatizados, edição/exclusão de mesa de outro mestre (403).
- **Inscrição:** inscrever (201), repetir (409), mesa lotada (409), mestre na própria mesa (403), cancelar (204) e cancelar sem estar inscrito (404).
- **Edição pela interface:** vagas reduzidas para o número de inscritos (permitido), vagas `0` (recusado pelo navegador) e data passada (400). A redução abaixo do número de inscritos (409) e o 403 em mesa de outro mestre foram verificados nos testes automatizados.
- **Erro 500:** provocado de propósito: derrubando o banco ao abrir o site (`docker compose stop db`), onde não foi possível visualizar as mesas disponíveis. No DevTools, `GET /api/mesas` dá o status 500 `{"erro":"Erro interno"}`.
- **HTTPS:** acesso por `https://localhost:3000` no VS Code, Brave e Opera, sem aviso de certificado.

### Testes automatizados

O arquivo `test/api.test.js` tem **12 testes** que repetem esses cenários automaticamente. Eles usam o `node:test` e o `fetch`, sobem o servidor numa porta livre e criam contas com e-mails `teste-auto-...@teste.test`, que são apagados no começo e no fim da execução (os dados de exemplo não são tocados). O banco precisa estar no ar.

```bash
npm test
```

| Cenário | Status verificados |
|---|---|
| `/api/status` e lista de mesas | 200 |
| ID mal formado (`abc`, `0`) e inexistente | 400, 404 |
| Rota protegida sem login | 401 |
| Cadastro sem senha | 400 |
| Cadastro válido, senha curta e e-mail repetido | 201, 400, 409 |
| Login errado, login certo e logout | 401, 200, 204 |
| Criar mesa inválida e válida | 400, 201 |
| Editar e excluir (outro usuário e mestre) | 403, 200, 204, 404 |
| Inscrição, repetida, cancelar e mestre na própria mesa | 201, 409, 204, 404, 403 |
| Mesa lotada e reduzir vagas abaixo dos inscritos | 409 |

O cookie da sessão é `Secure`, e os testes usam HTTP. Por isso o arquivo liga `trust proxy` e envia o cabeçalho `X-Forwarded-Proto: https` só durante os testes; o código da aplicação não muda. O frontend e o erro 500 não têm teste automatizado.

## 11. Limitações e melhorias futuras

Limitações da versão 1.0:
- As sessões ficam na memória: reiniciar o servidor desloga todos.
- Não há limite de tentativas de login, token CSRF nem recuperação de senha.
- Os testes automatizados cobrem só a API (seção 10); o frontend e o erro 500 foram testados à mão.
- A lista de jogadores inscritos ainda não tem tela (a API já existe).
- A edição de mesa exige data futura, porque reaproveita a validação da criação: não dá para corrigir só o título de uma mesa cuja data já passou.
- Em mesa lotada, o botão "Inscrever-me" continua ativo e o servidor responde `409` ("Mesa lotada"); o botão poderia ficar desativado.
- Os dados de exemplo dependem de um banco vazio (ids 1, 2 e 3) e de datas futuras (seção 3).
- A rota `GET /api/minhas-inscricoes` informa ao frontend em quais mesas o usuário está inscrito, para trocar o botão "Inscrever-me" por "Cancelar inscrição".

Próximos passos:
- Mesa virtual com fichas de personagem completas e suas características.
- "Escudo do mestre", em que o mestre vê e altera dados dos seus jogadores.
- Mensagem de confirmação de inscrição e melhorias de usabilidade.
- Sessões guardadas no banco (hoje ficam na memória) e testes do frontend.

## 12. Uso de Inteligência Artificial

O projeto foi desenvolvido com o apoio do **Claude (modelo Sonnet 5.5, da Anthropic)**. A IA ajudou no planejamento, na escrita e na revisão do código (incluindo o visual da interface e o arquivo de testes automatizados), e o autor participou das etapas, escreveu partes do código e dois dos testes, executou os testes e fez os commits. Os arquivos SVG do logo também foram criados com o Claude.

## Autor

Gustavo Petry Geller