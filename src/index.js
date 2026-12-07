const express = require('express');
const cors = require('cors');
app.use(cors());
const app = express();
app.use(express.json());

app.get('/api/v1/ping', (req, res) => {
  res.json({ status: 'ok', message: 'QistControl API is alive' });
});

app.post('/api/v1/sync/push', (req, res) => {
  res.json({ success: true, received: true });
});

app.get('/api/v1/sync/pull', (req, res) => {
  res.json({ data: null });
});

module.exports = app;
