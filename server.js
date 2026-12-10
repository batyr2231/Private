// Самостоятельный сервер (VPS / Docker): раздаёт сайт из ./public и принимает заявки на /api/lead
const express = require('express');
const path = require('path');
const handler = require('./api/lead.js');
const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '20kb' }));
app.post('/api/lead', (req, res) => handler(req, res));
app.use(express.static(path.join(__dirname, 'public')));
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('BAYRK & CO listening on :' + port));
