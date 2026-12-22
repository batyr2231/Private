/**
 * POST /api/lead — принимает заявку с сайта и отправляет её в Telegram.
 * Секреты берутся ТОЛЬКО из переменных окружения:
 *   TELEGRAM_BOT_TOKEN — токен бота от @BotFather
 *   TELEGRAM_CHAT_ID   — ваш chat id (или id группы/канала)
 * Работает как Vercel/Netlify-совместимая serverless-функция (Node 18+) и через server.js (Express).
 */
const hits = new Map();   // ip -> [timestamps]   (простой rate limit в памяти)
const recent = new Map(); // hash -> timestamp    (защита от повторной отправки)

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Контакт — только номер телефона (РК/РФ: +7 / 8 и 10 цифр). Допустимые символы: цифры, пробел, скобки, дефис, плюс.
const isPhone = (v) => /^[\d\s()+\-]+$/.test(v) && /^[78]\d{10}$/.test(v.replace(/\D/g, ''));

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return res.status(503).json({ ok: false, error: 'not_configured' });

  // rate limit: не более 5 заявок с одного IP за 10 минут
  const ip = String((req.headers['x-nf-client-connection-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'ip')).split(',')[0].trim();
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 600000);
  if (list.length >= 5) return res.status(429).json({ ok: false, error: 'too_many_requests' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  // honeypot: боты заполняют скрытое поле — молча отбрасываем
  if (clean(body.website, 50)) return res.status(200).json({ ok: true });

  const name = clean(body.name, 80);
  const company = clean(body.company, 120);
  const contact = clean(body.contact, 120);
  const task = clean(body.task, 80);
  const extra = clean(body.extra, 1500);
  if (name.length < 2 || !isPhone(contact) || !task) {
    return res.status(400).json({ ok: false, error: 'validation' });
  }

  // защита от повторной отправки одной и той же заявки (60 секунд)
  const key = [name, contact, task, extra].join('|').toLowerCase();
  for (const [k, t] of recent) if (now - t > 60000) recent.delete(k);
  if (recent.has(key)) return res.status(200).json({ ok: true, duplicate: true });

  const when = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Almaty', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(',', '');
  const LINE = '━━━━━━━━━━━━━━━━';
  const text = [
    '🚀 <b>НОВАЯ ЗАЯВКА | BAYRK &amp; CO</b>',
    '', LINE, '',
    `👤 <b>Имя:</b> ${esc(name)}`,
    ...(company ? ['', `🏢 <b>Компания:</b> ${esc(company)}`] : []),
    '', `📞 <b>Телефон:</b> ${esc(contact)}`,
    '', `📌 <b>Услуга:</b> ${esc(task)}`,
    ...(extra ? ['', '📝 <b>Описание задачи:</b>', '', esc(extra)] : []),
    '', LINE, '',
    `📅 <b>Дата и время:</b> ${when} (UTC+5)`,
    '', '🌐 <b>Источник:</b> сайт BAYRK &amp; CO',
  ].join('\n');

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const tg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    const data = await tg.json().catch(() => ({}));
    if (!tg.ok || !data.ok) {
      console.error('Telegram error', tg.status, data && data.description);
      return res.status(502).json({ ok: false, error: 'telegram_failed' }); // подтверждение НЕ отправляем
    }
  } catch (e) {
    console.error('Telegram request failed', e && e.message);
    return res.status(502).json({ ok: false, error: 'telegram_unreachable' });
  }

  list.push(now); hits.set(ip, list);
  recent.set(key, now);
  return res.status(200).json({ ok: true });
};
