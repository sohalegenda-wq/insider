# FTCL INSIDER

Футбольное медиа федерации FTCL. Сайт, редакционная панель и Telegram-бот на Cloudflare Workers + D1. Без webhook и сторонних серверов.

## Архитектура
- `worker.js` — API, Telegram Bot API polling и Cron handler.
- `public/index.html` — адаптивный сайт и редакционная панель.
- `migrations/0001_init.sql` — схема и начальные данные D1.
- `wrangler.toml` — Cloudflare Worker, Assets, D1 и Cron.

## Требования
Cloudflare аккаунт, Telegram-бот от @BotFather, GitHub. Обязательная база Cloudflare D1. Обязательные секреты Worker: `BOT_TOKEN`, `ADMIN_ID`. Другие обязательные переменные не нужны.

## Деплой через Dashboard
1. Создайте D1: Workers & Pages → D1 SQL Database → Create database → имя `ftcl-insider`.
2. Откройте базу → Console → вставьте содержимое `migrations/0001_init.sql` → Execute.
3. В `wrangler.toml` замените `REPLACE_WITH_D1_DATABASE_ID` на Database ID из карточки D1.
4. Workers & Pages → Create application → Connect to Git → выберите `sohalegenda-wq/insider`. Build command не нужен; если форма требует, оставьте пустой. Deploy command: `npx wrangler deploy`.
5. Binding `DB` уже описан в `wrangler.toml`; после замены `database_id` Wrangler подключит D1 при деплое. `ASSETS` также задан в конфигурации. Не создавайте второй binding с тем же именем вручную.
6. Settings → Variables and Secrets → Add → Secret: `BOT_TOKEN`; добавьте Secret или Text `ADMIN_ID` со своим числовым Telegram ID. Не публикуйте токен.
7. Cron `* * * * *` уже описан в `wrangler.toml` и будет установлен при деплое. Проверяйте его в Settings → Triggers → Cron Triggers; не добавляйте второй такой же триггер.
8. В Workers Builds оставьте Build command пустым, Deploy command — `npx wrangler deploy` (значение по умолчанию). Save and Deploy. Откройте URL Worker.

## iPhone
Откройте GitHub в Safari, репозиторий и файл `wrangler.toml`, нажмите Edit (карандаш), замените D1 ID и Commit changes. Затем откройте dash.cloudflare.com в Safari и выполните шаги 1, 4–8. SQL вставляется в D1 → Console. Для удобства включите в Safari «Запросить настольный веб-сайт».

## Бот
Создайте бота через @BotFather, добавьте BOT_TOKEN и ADMIN_ID в Worker secrets. Откройте бота и отправьте /start. Cron забирает getUpdates раз в минуту; webhook не используется. Для входа в редакцию отправьте /admin боту, получите одноразовый код и откройте сайт → ссылка «Редакционная панель». Код действует 5 минут, сессия — 24 часа.

Чтобы отправлять публикации в канал: добавьте бота администратором канала с правом публикации, затем в панели редакции укажите @username канала или chat_id и сохраните. Пока канал не задан, отправка идёт в личный чат администратора.

## Проверка
- `/api/health` — статус Worker.
- `/api/posts` — публичные публикации.
- `/api/ranking` — Power Ranking.
- Telegram: /start, /news, /ranking, /transfers, /matchday, /submit, /admin.

## Локальная разработка
`npm i -D wrangler`, затем `npx wrangler dev`. Создайте локальный `.dev.vars` с BOT_TOKEN и ADMIN_ID. Не коммитьте его.

## Важные ограничения
Cron polling имеет задержку до минуты и зависит от включённого Cron Trigger. Telegram не предоставляет историю update бесконечно, поэтому Worker сохраняет offset и уникальный update_id в D1. В случае временной ошибки обработка останавливается на проблемном update и продолжится на следующем Cron. Для надёжности не запускайте второй экземпляр polling с тем же BOT_TOKEN.

Изображение публикации задаётся публичным URL. Загрузка файла непосредственно в хранилище не включена: для неё нужен отдельный R2 bucket и дополнительная настройка, поэтому не выдаём URL-поле за загрузчик.

## Демонстрационный контент
Стартовые материалы и клубы — тестовые записи. Удалите/замените их перед публичным запуском.
