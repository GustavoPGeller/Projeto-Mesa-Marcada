# Mesa Marcada

Aplicação web para organizar sessões de RPG de mesa. Projeto da disciplina de Desenvolvimento Web I.

## 1. Descrição

O objetivo do projeto é construir uma aplicação completa (frontend, backend e banco de dados) com autenticação, validações e HTTPS.

A **Mesa Marcada** é um mural de mesas de RPG. Qualquer visitante vê as mesas disponíveis (título, sistema, data, local, vagas e mestre). Quem tem conta pode **criar mesas** e **se inscrever** nas de outras pessoas. O criador da mesa é o mestre dela e é o único que pode editá-la ou excluí-la. A lista de jogadores inscritos só aparece para usuários logados.

Regras principais:
- A inscrição exige login.
- O mestre não se inscreve na própria mesa.
- Não é possível se inscrever duas vezes na mesma mesa nem em mesa lotada.
- A contagem de vagas é feita dentro de uma transação com bloqueio da linha da mesa, para que duas inscrições simultâneas não ultrapassem o limite.

## 2. Tecnologias

| Camada | Tecnologia |
|---|---|
| Backend | Node.js (testado na v24), Express 5 |
| Banco de dados | PostgreSQL 18 em Docker (Docker Compose), driver `pg` |
| Autenticação | `express-session` (sessão com cookie) e `bcrypt` (hash de senha) |
| Configuração | `dotenv` |
| Frontend | HTML, CSS e JavaScript puro, com `fetch`; janelas com `<dialog>` e tema por variáveis CSS |
| HTTPS | certificado local gerado com `mkcert` |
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
DB_PASSWORD=escolha_uma_senha
DB_NAME=mesamarcada
SESSION_SECRET=um_valor_longo_e_aleatorio
```

Para gerar o `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**2. Banco de dados.** Com o Docker Desktop aberto:

```bash
docker compose up -d
```

Na primeira vez, o container executa `src/data/schema.sql`, que cria as tabelas e insere dados de exemplo. Para recriar o banco do zero (**apaga todos os dados**): `docker compose down -v` e depois `docker compose up -d`.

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

**Observação:** o usuário de exemplo do `schema.sql` não serve para login. Crie uma conta pela tela de cadastro.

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
├── src/
│   ├── controllers/        # mesa, inscrição, usuário e autenticação
│   ├── data/               # db.js (conexão) e schema.sql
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
- **Mesas:** lista em cartões que se ajustam à largura da tela (CSS grid). Cada cartão mostra título, sistema, data, local, vagas restantes e mestre, com o botão de inscrever ou cancelar inscrição (escondido para o mestre da mesa).
- **Janelas** (`<dialog>`) para login/cadastro, criação de mesa e confirmação de inscrição/cancelamento.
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
- **Segredos** ficam no `.env`, fora do repositório.

## 8. HTTPS

O servidor usa o módulo `https` do Node com um certificado local gerado pelo `mkcert`. A autoridade local do mkcert é instalada no sistema, por isso o navegador aceita o certificado sem avisos. Como o certificado e a chave são específicos de cada máquina, não são versionados: quem for executar o projeto gera os seus (seção 3).

## 9. Limitações e melhorias futuras

Limitações da versão 1.0:
- As sessões ficam na memória: reiniciar o servidor desloga todos.
- Não há limite de tentativas de login, token CSRF nem recuperação de senha.
- Não há testes automatizados; os testes foram feitos pela interface e por requisições manuais.
- A lista de jogadores inscritos e a edição/exclusão de mesas ainda não têm tela (a API já existe).
- O cancelamento de inscrição tem tela: a rota `GET /api/minhas-inscricoes` informa ao frontend em quais mesas o usuário está inscrito, para trocar o botão "Inscrever-me" por "Cancelar inscrição".

Próximos passos:
- Mesa virtual com fichas de personagem completas e suas características.
- "Escudo do mestre", em que o mestre vê e altera dados dos seus jogadores.
- Mensagem de confirmação de inscrição e melhorias de usabilidade.

## 10. Uso de Inteligência Artificial

O projeto foi desenvolvido com o apoio do **Claude (modelo Sonnet 5.5, da Anthropic)**. A IA ajudou no planejamento, na escrita e na revisão do código, e o autor participou das etapas, executou os testes e fez os commits. Os arquivos SVG do logo também foram criados com o Claude.

## Autor

Gustavo Petry Geller