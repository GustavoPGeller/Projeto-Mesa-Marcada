require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const https = require('https');
const app = require('./app');

const opcoes = {
  key: fs.readFileSync(path.join(__dirname, '..', 'certs', 'localhost-key.pem')),
  cert: fs.readFileSync(path.join(__dirname, '..', 'certs', 'localhost.pem'))
};

https.createServer(opcoes, app).listen(3000, () => {
  console.log('Servidor em https://localhost:3000');
});