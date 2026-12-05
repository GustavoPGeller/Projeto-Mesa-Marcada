require('dotenv').config({ quiet: true });

const app = require('./app');

app.listen(3000, () => {
  console.log('Servidor em http://localhost:3000');
});