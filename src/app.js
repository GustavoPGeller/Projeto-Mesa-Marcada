const express = require('express');

const app = express();

app.use(express.json()); // lê o corpo das requisições em JSON
app.use(express.static('public')); // entrega o HTML, CSS e JS

app.get('/api/status', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

module.exports = app;