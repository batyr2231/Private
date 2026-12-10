/**
 * Netlify Function: POST /api/lead  (см. redirects в netlify.toml)
 * Тонкий адаптер: превращает событие Netlify в req/res и вызывает общий обработчик api/lead.js.
 * Токен и chat id берутся только из Environment Variables (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID).
 */
const handler = require('../../api/lead.js');

exports.handler = async (event) => {
  const headers = {};
  for (const [k, v] of Object.entries(event.headers || {})) headers[k.toLowerCase()] = v;
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body;
  if (raw && raw.length > 20000) {
    return { statusCode: 413, headers: { 'Content-Type': 'application/json' }, body: '{"ok":false,"error":"too_large"}' };
  }
  return new Promise((resolve) => {
    const out = { statusCode: 200, headers: { 'Content-Type': 'application/json' } };
    const res = {
      setHeader(k, v) { out.headers[k] = v; },
      status(c) { out.statusCode = c; return this; },
      json(o) { out.body = JSON.stringify(o); resolve(out); },
    };
    Promise.resolve(handler({ method: event.httpMethod, headers, body: raw, socket: {} }, res)).catch((e) => {
      console.error('lead function crashed', e && e.message);
      out.statusCode = 500; out.body = '{"ok":false,"error":"internal"}'; resolve(out);
    });
  });
};
