import { lineSum, MIN_ORDER, products } from '../src/products.ts'
import { buildDraft, consultant } from './consultant.ts'
import { newsItem, newsList, startNews } from './news.ts'
import { ownItem, ownNews } from './own-news.ts'
import { studio, type StudioEnv } from './studio.ts'

export { NewsRunWorkflow, NewsStoryWorkflow } from './news.ts'

// Секреты задаются в Cloudflare: Settings → Variables and Secrets
type Env = StudioEnv & { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_CHAT_ID?: string }

const json = (data: unknown, status = 200) => Response.json(data, { status })
const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`

async function sendTelegram(env: Env, message: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json({ error: 'not configured' }, 503)

  const sent = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: message }),
  })
  if (!sent.ok) {
    console.error('Telegram', sent.status)
    return json({ error: 'telegram' }, 502)
  }
}

async function order(request: Request, env: Env) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403)

  const raw = await request.text()
  if (raw.length > 10_000) return json({ error: 'too large' }, 413)
  let data: Record<string, unknown>
  try {
    data = Object(JSON.parse(raw)) as Record<string, unknown>
  } catch {
    return json({ error: 'bad request' }, 400)
  }
  // скрытое поле заполняют только боты
  if (data.website) return json({ error: 'bad request' }, 400)

  const name = text(data.name, 100)
  const phone = text(data.phone, 40)
  const address = text(data.address, 300)
  const payment = data.payment === 'Картой' ? 'Картой' : 'Наличными'
  const cart = Object(data.items) as Record<string, unknown>

  // названия и цены берём из каталога, а не из запроса
  let total = 0
  const lines: string[] = []
  for (const product of products) {
    const qty = cart[product.id]
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 10_000) continue
    const sum = lineSum(product.price, qty)
    total += sum
    lines.push(`• ${product.title} × ${qty} = ${money(sum)}${sum < qty * product.price ? ' (опт)' : ''}`)
  }
  if (!name || !phone || !address || lines.length === 0) return json({ error: 'bad request' }, 400)
  if (total < MIN_ORDER) return json({ error: 'min order' }, 400)

  const message = [
    '🛍 Новый заказ Tamga',
    '',
    ...lines,
    `Итого: ${money(total)}`,
    '',
    `Имя: ${name}`,
    `Компания: ${text(data.company, 150) || '—'}`,
    `Телефон: ${phone}`,
    `Адрес доставки: ${address}`,
    `Оплата при получении: ${payment}`,
    `Комментарий: ${text(data.comment, 1000) || '—'}`,
  ].join('\n')

  return (await sendTelegram(env, message)) ?? json({ ok: true })
}

// Заказ из черновика консультанта: только по кнопке «Подтвердить», ничего не сохраняем
async function confirm(request: Request, env: Env) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403)

  // чтобы Telegram нельзя было завалить заказами: тот же предел, что у вопросов, но свой счётчик
  const key = `confirm:${request.headers.get('cf-connecting-ip') ?? 'local'}`
  if (env.CONSULTANT_LIMIT && !(await env.CONSULTANT_LIMIT.limit({ key })).success) return json({ error: 'too many requests' }, 429)

  const raw = await request.text()
  if (raw.length > 10_000) return json({ error: 'too large' }, 413)
  let data: Record<string, unknown>
  try {
    data = Object(JSON.parse(raw)) as Record<string, unknown>
  } catch {
    return json({ error: 'bad request' }, 400)
  }
  const { items } = data

  // без имени и телефона с покупателем не связаться
  const name = text(data.name, 100)
  const phone = text(data.phone, 40)
  if (!name || phone.replace(/\D/g, '').length < 10) return json({ error: 'contacts' }, 400)

  // товары проверяем и сумму считаем заново, цены из запроса не читаем
  const { draft, error } = buildDraft(items)
  if (!draft) return json({ error }, 400)

  const number = `T-${100_000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900_000)}`
  const message = [
    `🤖 Заказ ${number} из консультанта Tamga`,
    '',
    ...draft.items.map((line) => `• ${line.title} × ${line.quantity} = ${money(line.sum)}`),
    `Итого: ${money(draft.total)}`,
    '',
    '',
    `Имя: ${name}`,
    `Компания: ${text(data.company, 150) || '—'}`,
    `Телефон: ${phone}`,
    `Комментарий: ${text(data.comment, 1000) || '—'}`,
  ].join('\n')

  // «Заказ принят» только если сообщение дошло
  return (await sendTelegram(env, message)) ?? json({ number, ...draft })
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (request.method === 'POST') {
      if (pathname === '/api/order') return order(request, env)
      if (pathname === '/api/order/confirm') return confirm(request, env)
      if (pathname === '/api/consultant') return consultant(request, env.AI, env.CONSULTANT_LIMIT)
    }
    const news = request.method === 'GET' && /^\/api\/news(?:\/([0-9a-f-]{36,40}))?$/.exec(pathname)
    if (news) {
      if (!news[1]) return json([...ownNews, ...(await newsList(env))].sort((a, b) => b.date - a.date))
      const item = ownItem(news[1]) ?? (await newsItem(env, news[1]))
      return item ? json(item) : json({ error: 'not found' }, 404)
    }
    return studio(request, env)
  },
  // раз в день по расписанию из wrangler.jsonc
  async scheduled(_controller, env) {
    await startNews(env, 'расписание')
  },
} satisfies ExportedHandler<Env>
