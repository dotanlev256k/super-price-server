const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.static(__dirname, {
  maxAge: 0,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.json')) {
      res.set('Cache-Control', 'no-store');
    }
  }
}));

app.get('/products1.json', (req, res) => {
  res.sendFile(path.join(__dirname, 'products1.json'));
});
app.get('/products2.json', (req, res) => {
  res.sendFile(path.join(__dirname, 'products2.json'));
});

app.get('/health', (req, res) => res.send('OK'));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => console.log('Server running on ' + PORT));
