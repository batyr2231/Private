# BAYRK & CO — сайт и приём заявок в Telegram (Netlify)

Статический сайт (`public/index.html`) + серверная функция `netlify/functions/lead.js`, которая принимает форму
на `POST /api/lead` и отправляет заявку в Telegram через бота **@bayrkcoo_bot**.
Форма принимает только номер телефона (+7 …); Telegram бота не показывается на сайте.
Подтверждение «Спасибо за заявку!» показывается только после успешного ответа Telegram API.
Токен бота нигде в коде не хранится — только в Environment Variables на Netlify.

## Структура
```
public/index.html              сайт THE PORTAL (HTML+CSS+JS в одном файле)
public/assets, fonts, vendor   текстуры, HDRI, шрифты Inter/JetBrains Mono (OFL), Three.js r128, GSAP — всё локально, без CDN
public/robots.txt, sitemap.xml, og-image.jpg, favicon.*  SEO-файлы
api/lead.js                    общий обработчик заявок (валидация, защита, отправка в Telegram)
netlify/functions/lead.js      адаптер Netlify -> api/lead.js
netlify.toml                   publish=public, functions=netlify/functions, редирект /api/lead
server.js                      вариант для VPS/Docker (не нужен на Netlify)
test-lead.js, test-netlify.js  проверки логики без реального Telegram (npm test)
.env.example                   имена переменных (без значений)
```
Команда сборки не нужна (оставьте поле Build command пустым).

## Пошаговая инструкция

**1. GitHub.** Создайте пустой репозиторий (Private) на github.com. В папке проекта:
```
git init
git add .
git commit -m "BAYRK & CO"
git branch -M main
git remote add origin https://github.com/<ваш-логин>/<репозиторий>.git
git push -u origin main
```
Файл `.env` в репозиторий не попадёт (он в `.gitignore`).

**2. Подключение к Netlify.** app.netlify.com → Add new site → Import an existing project → GitHub → выберите репозиторий.

**3. Настройки сборки.** Branch: `main`. Build command: пусто. Publish directory: `public`. Functions directory: `netlify/functions`
(все значения уже заданы в `netlify.toml`, Netlify подставит их сам).

**4–5. Переменные окружения.** До первого деплоя: Site configuration → Environment variables → Add a variable:
- `TELEGRAM_BOT_TOKEN` — токен бота от @BotFather (`/mybots` → @bayrkcoo_bot → API Token).
- `TELEGRAM_CHAT_ID` — ваш chat id. Напишите боту @bayrkcoo_bot любое сообщение, откройте
  `https://api.telegram.org/bot<ТОКЕН>/getUpdates` и скопируйте число из `"chat":{"id":...}`.
Значения вводите только в панели Netlify. В чат, код и GitHub их не вставляйте.

**6. Deploy.** Нажмите Deploy (или Deploys → Trigger deploy → Deploy site). Если переменные добавлены после деплоя, запустите деплой заново.

**7. Проверка заявок.** Откройте сайт, заполните форму и отправьте. Заявка должна прийти в Telegram от @bayrkcoo_bot.
Если пришло «Не удалось отправить заявку»: проверьте переменные и логи (Netlify → Logs → Functions → lead). Ответ `not_configured` значит, что переменные не заданы,
`telegram_failed` — неверный chat id или вы не написали боту первым.

**8. Свой домен.** Domain management → Add a domain → bayrk.kz → у регистратора укажите DNS Netlify
(или CNAME/A-запись из подсказки Netlify). HTTPS-сертификат выпускается автоматически.

**9. Обновления.** Измените файлы, затем `git add . && git commit -m "..." && git push`. Netlify сам соберёт и опубликует новую версию.

## Локальный запуск и проверка
```
npm install
npm test                      # проверка логики без Telegram
cp .env.example .env          # впишите значения
export $(cat .env | xargs) && npm start     # http://localhost:3000
```

## Защита формы
Серверная валидация и ограничение длины полей, honeypot-поле, не более 5 заявок с одного IP за 10 минут,
защита от дублей (60 секунд), экранирование HTML, таймаут запроса к Telegram. На сервере без постоянного хранилища
лимиты хранятся в памяти экземпляра функции и работают как базовая защита. Для жёсткой защиты от спама добавьте капчу или правила Netlify.

## Что не проверено
Реальная отправка в Telegram не тестировалась: токен и chat id не подключены. Логика проверена с подменой Telegram API.
