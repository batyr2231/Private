// Проверка логики обработчика без реального Telegram (подменяем fetch).
process.env.TELEGRAM_BOT_TOKEN = 'TEST_TOKEN'; process.env.TELEGRAM_CHAT_ID = '123';
const handler = require('./api/lead.js');
function call(body, headers = {}) {
  return new Promise((resolve) => {
    const res = { _h: {}, setHeader() {}, status(c) { this.code = c; return this; }, json(o) { resolve({ code: this.code, o }); } };
    handler({ method: 'POST', body, headers: { 'x-forwarded-for': '1.2.3.' + Math.floor(Math.random() * 250), ...headers }, socket: {} }, res);
  });
}
(async () => {
  const good = { name: 'Тест', company: 'ООО', contact: '+7 (706) 408-16-14', task: 'AI Agents', extra: 'Нужен бот <b>' };
  let sent = [];
  global.fetch = async (url, opt) => { sent.push({ url, body: JSON.parse(opt.body) }); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
  console.log('1 ok          ', JSON.stringify(await call(good)), 'sent:', sent.length, sent[0].body.text.includes('&lt;b&gt;') ? '(escaped)' : '(NOT escaped)');
  console.log('2 duplicate   ', JSON.stringify(await call(good)), 'sent:', sent.length);
  console.log('3 honeypot    ', JSON.stringify(await call({ ...good, name: 'Бот', website: 'x' })), 'sent:', sent.length);
  console.log('4 validation  ', JSON.stringify(await call({ ...good, contact: 'abc', name: 'Иван' })));
  console.log('4b @username  ', JSON.stringify(await call({ ...good, contact: '@testuser', name: 'Иван2' })));
  console.log('4c short phone', JSON.stringify(await call({ ...good, contact: '+7 (706) 408', name: 'Иван3' })));
  global.fetch = async () => ({ ok: false, status: 400, json: async () => ({ ok: false, description: 'chat not found' }) });
  console.log('5 tg error    ', JSON.stringify(await call({ ...good, name: 'Пётр' })), '(подтверждения нет)');
  global.fetch = async () => { throw new Error('network'); };
  console.log('6 network err ', JSON.stringify(await call({ ...good, name: 'Анна' })));
  delete process.env.TELEGRAM_BOT_TOKEN;
  console.log('7 no secrets  ', JSON.stringify(await call({ ...good, name: 'Олег' })));
})();
