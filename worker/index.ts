import { products } from '../src/products.ts'
import { consultant } from './consultant.ts'

// Секреты задаются в Cloudflare: Settings → Variables and Secrets
type Env = { AI: Ai; CONSULTANT_LIMIT?: RateLimit; TELEGRAM_BOT_TOKEN?: string; TELEGRAM_CHAT_ID?: string }

const json = (data: unknown, status = 200) => Response.json(data, { status })
const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`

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
    total += qty * product.price
    lines.push(`• ${product.title} × ${qty} = ${money(qty * product.price)}`)
  }
  if (!name || !phone || !address || lines.length === 0) return json({ error: 'bad request' }, 400)

  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json({ error: 'not configured' }, 503)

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

  const sent = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: message }),
  })
  if (!sent.ok) {
    console.error('Telegram', sent.status)
    return json({ error: 'telegram' }, 502)
  }
  return json({ ok: true })
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (request.method === 'POST') {
      if (pathname === '/api/order') return order(request, env)
      if (pathname === '/api/consultant') return consultant(request, env.AI, env.CONSULTANT_LIMIT)
    }
    return new Response(null, { status: 404 })
  },
} satisfies ExportedHandler<Env>
