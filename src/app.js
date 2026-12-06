const express = require('express');
const session = require('express-session');

const app = express();

app.use(express.json()); // lê o corpo das requisições em JSON
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,        // o JavaScript da página não lê o cookie
    sameSite: 'lax',       // limita o envio vindo de outros sites
    secure: false,         // mudaremos para true com o HTTPS
    maxAge: 60 * 60 * 1000 // 1 hora
  }
}));
app.use(express.static('public')); // entrega o HTML, CSS e JS

app.get('/api/status', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/mesas', require('./routes/mesas'));
app.use('/api/usuarios', require('./routes/usuarios'));
app.use('/api', require('./routes/auth'));

// tratamento de erros: precisa ficar depois das rotas
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    erro: status === 500 ? 'Erro interno' : 'Requisição inválida'
  });
});

module.exports = app;