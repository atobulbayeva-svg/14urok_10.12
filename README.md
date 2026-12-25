# Домашнее задание, урок 14: интернет-магазин Tamga

Интернет-магазин брендированной сувенирной продукции для бизнеса (B2B).

**Сайт:** https://urok-10-12.a-tobulbayeva.workers.dev

## Что сделано

- бренд Tamga: название, логотип и история знака;
- каталог с фильтрами, включая раздел национальных сувениров;
- корзина и онлайн-заказ с адресом доставки и оплатой наличными или картой при получении;
- заказы приходят в Telegram;
- тёмная тема и вёрстка mobile first.

## Технологии

React, TypeScript, Tailwind CSS, shadcn/ui, Vite, Cloudflare Workers. Каждый push в `main` автоматически публикует сайт.

## Запуск

Нужен Node.js 22.19 или новее.

    npm install
    npm run dev       # локальная разработка
    npm run build     # проверка типов и сборка
    npm run preview   # запуск сборки в среде Workers
    npm run deploy    # публикация в Cloudflare

Фронтенд лежит в `src/`, API (Worker) в `worker/index.ts`.

Для отправки заказов в настройках Worker нужны секреты `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`.
