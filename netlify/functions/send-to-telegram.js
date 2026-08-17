// netlify/functions/send-to-telegram.js
//
// Эта функция выполняется НА СЕРВЕРЕ Netlify, а не в браузере пользователя.
// Токен бота и chat_id читаются из переменных окружения (Site settings →
// Environment variables в панели Netlify) и никогда не попадают в HTML,
// JS-код страницы или сетевые запросы, видимые в DevTools пользователя.
// Браузер видит только запрос к /api/send-to-telegram с данными формы —
// без токена и без chat_id.
//
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ ok: false, error: 'Method not allowed' }) };
  }

  let data;
  try {
    data = JSON.parse(event.body || '{}');
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: 'Bad JSON' }) };
  }

  const { object, cleanType, area, date, name, phone, comment, consent } = data;

  // Серверная валидация — не доверяем только клиентской проверке
  if (!name || !phone || !consent) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: 'Missing required fields' }) };
  }

  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

  if (!BOT_TOKEN || !CHAT_ID) {
    // Переменные окружения ещё не настроены в Netlify
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: 'Server not configured' }) };
  }

  const esc = (s) =>
    String(s || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  const text =
    `🧹 <b>Новая заявка с сайта Clean Lux</b>\n\n` +
    `<b>Объект:</b> ${esc(object)}\n` +
    `<b>Тип уборки:</b> ${esc(cleanType)}\n` +
    (area ? `<b>Площадь:</b> ${esc(area)} м²\n` : '') +
    (date ? `<b>Дата:</b> ${esc(date)}\n` : '') +
    `<b>Имя:</b> ${esc(name)}\n` +
    `<b>Телефон:</b> ${esc(phone)}\n` +
    (comment ? `<b>Комментарий:</b> ${esc(comment)}\n` : '') +
    `\n<i>Согласие на обработку персональных данных получено</i>`;

  try {
    const resp = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: 'HTML',
      }),
    });

    const result = await resp.json();

    if (!result.ok) {
      return { statusCode: 502, body: JSON.stringify({ ok: false, error: 'Telegram API error' }) };
    }

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: 'Send failed' }) };
  }
};
