// Проверка Netlify-адаптера и формата сообщения (Telegram подменён).
process.env.TELEGRAM_BOT_TOKEN = 'TEST_TOKEN'; process.env.TELEGRAM_CHAT_ID = '123';
const { handler } = require('./netlify/functions/lead.js');
let sent;
global.fetch = async (u, o) => { sent = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
(async () => {
  const ev = (b, m = 'POST') => ({ httpMethod: m, headers: { 'X-NF-Client-Connection-IP': '9.9.9.' + Math.floor(Math.random() * 250) }, body: JSON.stringify(b) });
  let r = await handler(ev({ name: 'Айдар', company: '', contact: '+7 (706) 408-16-14', task: 'AI Agents', extra: '' }));
  console.log(r.statusCode, r.body); console.log(sent.text);
  r = await handler(ev({ name: 'Айдар', contact: 'x', task: 'AI Agents' })); console.log(r.statusCode, r.body);
  r = await handler(ev({}, 'GET')); console.log(r.statusCode, r.body);
})();
