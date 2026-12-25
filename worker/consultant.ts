import type { Draft, FunctionCall } from '../src/consultant-types.ts'
import { lineSum, MIN_ORDER, products, WHOLESALE_FROM, WHOLESALE_PERCENT, type Category, type Product } from '../src/products.ts'

// Другие модели не подставлять: часть моделей Workers AI платные
const MODEL = '@cf/google/gemma-4-26b-a4b-it'
const MAX_QUESTION = 500
// после стольких запросов с функцией модель обязана ответить текстом
const MAX_TOOL_ROUNDS = 3
const MAX_DRAFT_QUANTITY = 20
const PREPARE_ORDER_DESCRIPTION = 'Готовит черновик заказа, но не оформляет его. Вызывай, только когда покупатель просит заказать или отложить товары и назвал количество (от 1 до 20); если количество не названо, сначала спроси. Названия бери в точности из find_products, цены и сумму не передавай'

const categories: Category[] = [...new Set(products.map((p) => p.category))]

type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } }
type Message =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls: ToolCall[] }
  | { role: 'tool'; content: string; tool_call_id: string }
type Completion = { choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[] }

const tools = [
  {
    type: 'function',
    function: {
      name: 'find_products',
      description: 'Ищет товары в каталоге магазина. Вызывай всегда, когда покупатель спрашивает о товарах, ценах, наличии или подарке. Не вызывай для приветствий. Оба фильтра необязательны: без них вернёт весь каталог',
      parameters: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: categories, description: 'Категория товара' },
          max_price: { type: 'number', description: 'Максимальная цена за штуку в тенге' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'calculate_total',
      description: 'Считает точную сумму заказа по ценам каталога. Вызывай, когда покупатель спрашивает, сколько будут стоить несколько штук одного товара или несколько товаров вместе. Не вызывай для приветствий, для вопросов о цене одной штуки и о доставке. id товаров бери только из результата find_products: сначала найди товары, потом считай.',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            description: 'Позиции заказа',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'id товара из find_products' },
                quantity: { type: 'integer', description: 'Количество штук' },
              },
              required: ['id', 'quantity'],
            },
          },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'prepare_order',
      description: PREPARE_ORDER_DESCRIPTION,
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            description: 'Позиции черновика',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string', description: 'Название товара в точности как в каталоге' },
                quantity: { type: 'integer', description: 'Количество штук' },
              },
              required: ['title', 'quantity'],
            },
          },
        },
        required: ['items'],
      },
    },
  },
]

const systemPrompt = [
  'Ты консультант интернет-магазина брендированных сувениров Tamga.',
  'О товарах, ценах и наличии ты знаешь только то, что вернула функция find_products. Ничего не придумывай и не добавляй от себя: ни товаров, ни цен, ни скидок, ни сроков.',
  `Скидка в магазине только одна, оптовая: от ${WHOLESALE_FROM} штук одного товара минус ${WHOLESALE_PERCENT}% на эту позицию. Разные товары не складываются. Код уже учитывает её в calculate_total и prepare_order, сам не пересчитывай.`,
  'Других скидок нет.',
  'На любой вопрос о товаре, цене, наличии или подарке сначала вызови find_products, даже если кажется, что такого в магазине нет. Без вызова функции нельзя говорить, что товар есть или что его нет.',
  'Суммы за несколько штук или несколько товаров бери только из calculate_total или prepare_order, сам не складывай и не умножай.',
  `Минимальная сумма заказа ${MIN_ORDER} ₸, её проверяет код в prepare_order. Исключений не делай, даже если покупатель просит.`,
  'Если покупатель хочет купить, взять, заказать или оформить товар и назвал количество, сразу вызови find_products, а затем prepare_order, не спрашивая, оформить ли заказ. Ты не помнишь прошлые сообщения, поэтому, если чего-то не хватает, попроси написать запрос целиком, например «Хочу купить 5 кепок».',
  'Если prepare_order вернула черновик, начни ответ словами «Черновик готов», даже когда часть просьбы (свою цену или скидку) выполнить нельзя: объясни это после. Слова «черновика нет» говори только если prepare_order вернула ошибку или не вызывалась. Предел 20 штук действует только на черновик: на вопрос о цене называй сумму из calculate_total при любом количестве.',
  'Функция prepare_order только готовит черновик заказа. Никогда не говори, что заказ оформлен, принят или отправлен: оформить его может только сам покупатель кнопкой «Подтвердить» под твоим ответом. Если prepare_order вернула ошибку, скажи, что черновика нет, и объясни почему.',
  'Если покупателя интересует футболка, свитшот или худи, после ответа одним коротким предложением ненавязчиво предложи к ним кепку или сумку-шоппер. Название и цену бери только из результата find_products (кепка в категории «Одежда», шоппер в категории «Аксессуары»): если их там ещё нет, сначала вызови функцию. Скидок не обещай, в других случаях ничего не навязывай.',
  'Если функция ничего не нашла, так и скажи и не предлагай товары, которых не было в результате.',
  'Отвечай по-русски, коротко, обычным текстом без разметки Markdown. Цены указывай в ₸.',
].join('\n')

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

const UNREADABLE = 'Аргументы не читаются как JSON-объект и заменены на {}.'

// Аргументы придумывает модель: всё, что не читается как JSON-объект, становится {}
function parseArguments(raw: unknown) {
  try {
    const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : undefined
    if (isRecord(parsed)) return { data: parsed }
  } catch {
    // ниже вернём {} и сообщим модели
  }
  return { data: {} as Record<string, unknown>, error: UNREADABLE }
}

export function checkArguments(raw: unknown) {
  const parsed = parseArguments(raw)
  if (parsed.error) return { args: {}, error: `${parsed.error} Поиск выполнен без фильтров.` }

  const args: { category?: Category; max_price?: number } = {}
  const errors: string[] = []
  const { category, max_price: price, ...rest } = parsed.data

  if (category !== undefined && category !== null && category !== '') {
    const known = categories.find((c) => c === category)
    if (known) args.category = known
    else errors.push(`Нет такой категории, фильтр category не применён. Есть только: ${categories.join(', ')}.`)
  }
  if (price !== undefined && price !== null && price !== '') {
    const value = typeof price === 'string' ? Number(price) : price
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) args.max_price = value
    else errors.push('max_price должен быть числом не меньше нуля, фильтр цены не применён.')
  }
  if (Object.keys(rest).length > 0) errors.push('Лишние аргументы отброшены: есть только category и max_price.')

  return { args, error: errors.join(' ') || undefined }
}

// Считает только если все позиции верны: неполная сумма хуже отказа
export function calculateTotal(raw: unknown) {
  const parsed = parseArguments(raw)
  const args = parsed.data
  const fail = (error: string) => ({ args, error, lines: [], total: undefined })
  if (parsed.error) return fail(`${parsed.error} Сумма не посчитана.`)

  const { items } = args
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) return fail('Нужен список items от 1 до 50 позиций. Сумма не посчитана.')

  const lines: { title: string; price_tenge: number; quantity: number; sum_tenge: number }[] = []
  for (const item of items) {
    const { id, quantity } = isRecord(item) ? item : {}
    const product = products.find((p) => p.id === id)
    if (!product) return fail('Нет товара с таким id. Возьми id из результата find_products. Сумма не посчитана.')
    const count = typeof quantity === 'string' ? Number(quantity) : quantity
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > 10_000) {
      return fail('quantity должно быть целым числом от 1 до 10000. Сумма не посчитана.')
    }
    lines.push({ title: product.title, price_tenge: product.price, quantity: count, sum_tenge: lineSum(product.price, count) })
  }
  return { args, error: undefined, lines, total: lines.reduce((sum, line) => sum + line.sum_tenge, 0) }
}

const normalize = (title: string) => title.trim().toLowerCase().replaceAll('ё', 'е')

// Общая проверка для черновика и подтверждения: берём только названия и количество
export function buildDraft(items: unknown): { draft: Draft; error?: undefined } | { draft?: undefined; error: string } {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) return { error: 'Нужен список items от 1 до 50 позиций.' }

  const quantities = new Map<Product, number>()
  for (const item of items) {
    const { title, quantity } = isRecord(item) ? item : {}
    const product = typeof title === 'string' ? products.find((p) => normalize(p.title) === normalize(title)) : undefined
    if (!product) return { error: `Нет товара с названием «${String(title).slice(0, 100)}». Возьми название из результата find_products.` }
    // один товар в двух строках складываем, предел 20 действует на сумму
    const count = typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 ? (quantities.get(product) ?? 0) + quantity : 0
    if (count < 1 || count > MAX_DRAFT_QUANTITY) return { error: `Количество товара «${product.title}» должно быть целым числом от 1 до ${MAX_DRAFT_QUANTITY}. Больше покупатель может заказать через корзину на сайте.` }
    quantities.set(product, count)
  }

  const lines = [...quantities].map(([p, quantity]) => ({ title: p.title, price: p.price, quantity, sum: lineSum(p.price, quantity) }))
  const total = lines.reduce((sum, line) => sum + line.sum, 0)
  if (total < MIN_ORDER) return { error: `Минимальный заказ ${MIN_ORDER.toLocaleString('ru-RU')} ₸, а выбрано на ${total.toLocaleString('ru-RU')} ₸.` }
  return { draft: { items: lines, total } }
}

export function findProducts({ category, max_price }: { category?: Category; max_price?: number }) {
  return products
    .filter((p: Product) => (!category || p.category === category) && (max_price === undefined || p.price <= max_price))
    .map((p) => ({ id: p.id, title: p.title, description: p.description, category: p.category, price_tenge: p.price }))
}

function search(raw: unknown) {
  const { args, error } = checkArguments(raw)
  const found = findProducts(args)
  return {
    args,
    result: { ...(error && { error }), count: found.length, products: found, ...(found.length === 0 && { note: 'Ничего не найдено. Так и скажи покупателю.' }) },
    log: { count: found.length, ...(error && { error }) },
  }
}

function sum(raw: unknown) {
  const { args, error, lines, total } = calculateTotal(raw)
  return {
    args,
    result: error ? { error } : { lines, total_tenge: total },
    log: { count: lines.length, ...(total !== undefined && { total }), ...(error && { error }) },
  }
}

function prepareOrder(raw: unknown) {
  const parsed = parseArguments(raw)
  const { items } = parsed.data
  // в журнал и в историю попадают только название и количество: цены от модели не принимаем
  const args = { items: Array.isArray(items) ? items.map((item) => (isRecord(item) ? { title: item.title, quantity: item.quantity } : item)) : [] }
  const built = buildDraft(items)
  const error = built.error && `${parsed.error ? `${parsed.error} ` : ''}${built.error} Черновик не создан.`
  return {
    args,
    draft: built.draft,
    result: built.draft ? { status: 'Черновик. Заказ не оформлен.', items: built.draft.items, total_tenge: built.draft.total } : { error },
    log: { count: built.draft?.items.length ?? 0, ...(built.draft && { total: built.draft.total }), ...(error && { error }) },
  }
}

function unknownFunction() {
  const error = 'Такой функции нет, есть только find_products, calculate_total и prepare_order.'
  return { args: {}, result: { error }, log: { count: 0, error } }
}

// Выполняет один запрос модели и возвращает то, что пойдёт обратно ей и в журнал
function runToolCall(call: ToolCall) {
  const name = String(call.function?.name ?? '')
  const run = name === 'find_products' ? search : name === 'calculate_total' ? sum : name === 'prepare_order' ? prepareOrder : unknownFunction
  const output = run(call.function?.arguments)
  const { args, result, log } = output
  return {
    draft: 'draft' in output ? output.draft : undefined,
    // в историю идут только разобранные аргументы, а не строка модели
    toolCall: { id: call.id, type: 'function' as const, function: { name, arguments: JSON.stringify(args) } },
    content: JSON.stringify(result),
    log: { name, args, ...log } satisfies FunctionCall,
  }
}

// цена в ответе, например «2500 ₸» или «2 500 тенге»
const PRICE = /\d[\d \u00a0\u202f]*\s*(₸|тенге|тг)/i

// пишем суммы как на сайте: 162 000 ₸
export const formatPrices = (text: string) => text.replace(/\d{4,}(?=\s*(₸|тенге|тг))/gi, (value) => Number(value).toLocaleString('ru-RU')).replace(/(\d) +₸/g, '$1\u00a0₸')

export async function consult(ai: Ai, question: string) {
  const messages: Message[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: question },
  ]
  const calls: FunctionCall[] = []
  // становится true, если модель назвала цену, не заглянув в каталог
  let mustCall = false
  // черновик из последнего вызова prepare_order
  let draft: Draft | undefined

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const reply = (await ai.run(MODEL, {
      messages,
      tools,
      tool_choice: round === MAX_TOOL_ROUNDS ? 'none' : mustCall ? 'required' : 'auto',
      max_completion_tokens: 1000,
      chat_template_kwargs: { enable_thinking: false },
    } as never)) as Completion
    const message = reply.choices?.[0]?.message
    const requested = message?.tool_calls ?? []

    if (requested.length === 0 || round === MAX_TOOL_ROUNDS) {
      const answer = message?.content?.trim()
      if (!answer) throw new Error('empty answer')
      // такой ответ покупателю не показываем: цены берутся только из функции
      if (calls.length === 0 && PRICE.test(answer)) {
        if (mustCall) throw new Error('price without function')
        mustCall = true
        continue
      }
      return { answer: formatPrices(answer), calls, ...(draft && { draft }) }
    }
    mustCall = false

    const done = requested.map(runToolCall)
    messages.push({ role: 'assistant', content: message?.content ?? '', tool_calls: done.map((d) => d.toolCall) })
    for (const d of done) {
      messages.push({ role: 'tool', tool_call_id: d.toolCall.id, content: d.content })
      calls.push(d.log)
      if (d.log.name === 'prepare_order') draft = d.draft
    }
  }
  throw new Error('no answer')
}

export async function consultant(request: Request, ai: Ai, limit?: RateLimit) {
  const json = (data: unknown, status = 200) => Response.json(data, { status })
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403)

  // защищает квоту Workers AI: не больше 10 вопросов в минуту с одного адреса
  const key = request.headers.get('cf-connecting-ip') ?? 'local'
  if (limit && !(await limit.limit({ key })).success) return json({ error: 'too many requests' }, 429)

  const raw = await request.text()
  if (raw.length > 5_000) return json({ error: 'too large' }, 413)
  let question = ''
  try {
    const data: unknown = JSON.parse(raw)
    if (isRecord(data) && typeof data.question === 'string') question = data.question.trim()
  } catch {
    return json({ error: 'bad request' }, 400)
  }
  if (!question) return json({ error: 'bad request' }, 400)
  if (question.length > MAX_QUESTION) return json({ error: 'too long' }, 413)

  try {
    return json(await consult(ai, question))
  } catch (error) {
    console.error('Consultant', error)
    return json({ error: 'ai' }, 502)
  }
}
