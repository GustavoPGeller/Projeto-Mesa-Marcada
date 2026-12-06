const express = require('express');

const app = express();

app.use(express.json()); // lê o corpo das requisições em JSON
app.use(express.static('public')); // entrega o HTML, CSS e JS

app.get('/api/status', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/mesas', require('./routes/mesas'));
app.use('/api/usuarios', require('./routes/usuarios'));

// tratamento de erros: precisa ficar depois das rotas
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    erro: status === 500 ? 'Erro interno' : 'Requisição inválida'
  });
});

module.exports = app;