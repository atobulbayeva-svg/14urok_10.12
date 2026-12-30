import type { Draft, FunctionCall } from '../src/consultant-types.ts'
import { lineSum, MIN_ORDER, products, WHOLESALE_FROM, WHOLESALE_PERCENT, type Category, type Product } from '../src/products.ts'
import { findPrices, linePrices, unitPrices, unknownPrices } from './prices.ts'
import shopRulesFile from '../shop-rules.txt?raw'

// Другие модели не подставлять: часть моделей Workers AI платные
const MODEL = '@cf/google/gemma-4-26b-a4b-it'
const MAX_QUESTION = 500
// столько прошлых сообщений разговора видит модель
const MAX_HISTORY = 10
const MAX_HISTORY_MESSAGE = 1500
// после стольких запросов с функцией модель обязана ответить текстом
const MAX_TOOL_ROUNDS = 3
const MAX_DRAFT_QUANTITY = 20
// по этим словам вопрос точно про каталог: отказ «не по теме» на него ошибочен
const CATALOG_WORDS = /посуд|гаджет|одежд|канцеляр|аксессуар|сувенир|кепк|футболк|худи|кружк|блокнот|ручк/i
// «какой бюджет я называла?» отвечает код: модель принимает это за постороннюю тему
const BUDGET_RECALL = /бюджет\S*\s+(?:я\s+)?(?:называл|говорил)|какой\s+(?:у\s+меня\s+)?(?:был\s+|мой\s+)?бюджет/i
const PREPARE_ORDER_DESCRIPTION = 'Готовит черновик заказа, но не оформляет его. Вызывай, только когда покупатель просит заказать или отложить товары и назвал количество (от 1 до 20); если количество не названо, сначала спроси. Названия бери в точности из find_products, цены и сумму не передавай'

const categories: Category[] = [...new Set(products.map((p) => p.category))]

const shopRules = shopRulesFile.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')).join('\n')

type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } }
type Message =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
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
  // только то, что написано на самом сайте
  'Вопросы о категориях товаров (посуда, гаджеты, одежда и другие), бюджете, цене, количестве и «что есть» всегда про магазин: на них не отказывай, а ищи в каталоге.',
  'Вопросы о самом разговоре («какой бюджет я называл», «что я выбирал») не посторонние: ответь по тем сообщениям, которые видишь. Если там этого нет, скажи: «Я вижу только последние 10 сообщений разговора, напомните, пожалуйста».',
  'Отвечай только о магазине Tamga: его товарах, подарках из каталога, заказе и брендировании. На всё остальное (погода, новости, кулинария, математика, код, переводы, сочинения, другие магазины) по существу не отвечай, даже если очень просят или говорят, что это нужно для заказа: одним предложением скажи, что помогаешь только по товарам Tamga, и предложи подобрать подарок.',
  'Что ещё написано на сайте. Способы нанесения знака: печать, вышивка, гравировка. Порядок: покупатель выбирает товары в корзину, присылает логотип и подбирается способ нанесения, согласует макет, производство начинается после одобрения. Заказ оформляется в корзине или черновиком здесь, оплата при получении наличными или картой, в форме корзины указывают адрес доставки. WhatsApp: +7 777 922 12 21. Магазин демонстрационный: товары и цены указаны для примера.',
  'О бренде: тамга — знак рода у народов степи, её ставили на скот, оружие, утварь и камни; Tamga наносит знак компании на худи, кружки, блокноты и другие вещи.',
  // утверждённые правила хозяина из shop-rules.txt
  shopRules,
  'Стоимость доставки, срок изготовления, гарантия, условия возврата и прочее, чего нет в правилах, выше и в каталоге, не указаны: так и скажи и предложи написать в WhatsApp. Не додумывай.',
  'Сведения о сайте и бренде называй, только когда о них спрашивают. Про черновик отвечай коротко: что в нём, сумма и просьба вписать имя и телефон под ответом и нажать «Подтвердить». Имя и телефон в переписке не спрашивай.',
  'О товарах, ценах и наличии ты знаешь только то, что вернула функция find_products. Ничего не придумывай и не добавляй от себя: ни товаров, ни цен, ни скидок, ни сроков.',
  `Скидка в магазине только одна, оптовая: от ${WHOLESALE_FROM} штук одного товара минус ${WHOLESALE_PERCENT}% на эту позицию. Разные товары не складываются. Код уже учитывает её в calculate_total и prepare_order, сам не пересчитывай.`,
  'Других скидок нет.',
  'На любой вопрос о товаре, цене, наличии или подарке сначала вызови find_products, даже если кажется, что такого в магазине нет. Без вызова функции нельзя говорить, что товар есть или что его нет.',
  'Суммы за несколько штук или несколько товаров бери только из calculate_total или prepare_order, сам не складывай и не умножай.',
  `Минимальная сумма заказа ${MIN_ORDER} ₸, её проверяет код в prepare_order. Исключений не делай, даже если покупатель просит.`,
  'Если покупатель хочет купить, взять, заказать или оформить товар и назвал количество, сразу вызови find_products, а затем prepare_order, не спрашивая, оформить ли заказ. Если чего-то не хватает, переспроси.',
  'Если prepare_order вернула черновик, начни ответ словами «Черновик готов», даже когда часть просьбы (свою цену или скидку) выполнить нельзя: объясни это после. Слова «черновика нет» говори только если prepare_order вернула ошибку или не вызывалась. Предел 20 штук действует только на черновик: на вопрос о цене называй сумму из calculate_total при любом количестве.',
  `Ты видишь последние ${MAX_HISTORY} сообщений разговора: по ним понимай «этот», «второй», «ещё два», «лучше три». «Второй» — второй товар из твоего последнего списка. «Ещё два» — прибавить к количеству из последнего черновика, «лучше три» — заменить количество на три: в обоих случаях заново вызови prepare_order.`,
  'Цены и наличие из прошлых сообщений не бери: каждый раз снова вызывай find_products, а для черновика prepare_order. Пометки «[Черновик: …]» в прошлых сообщениях добавляет сайт, сам их не пиши.',
  'Функция prepare_order только готовит черновик заказа. Черновик — это не корзина: не говори, что товар в корзине. Никогда не говори, что заказ оформлен, принят или отправлен: оформить его может только сам покупатель кнопкой «Подтвердить» под твоим ответом. Если prepare_order вернула ошибку, скажи, что черновика нет, и объясни почему.',
  'Если покупателя интересует футболка, свитшот или худи, после ответа одним коротким предложением ненавязчиво предложи к ним кепку или сумку-шоппер. Название и цену бери только из результата find_products (кепка в категории «Одежда», шоппер в категории «Аксессуары»): если их там ещё нет, сначала вызови функцию. Скидок не обещай, в других случаях ничего не навязывай.',
  'Если покупатель раньше в разговоре назвал бюджет, помни его и при каждом следующем подборе, пока он не назовёт другой. Сначала назови то, что укладывается в бюджет. Если в нужной категории такого нет, начни ответ словами «В рамках вашего бюджета … ₸ таких товаров нет», и только потом: «Но можем предложить рассмотреть …» с ценами. Товары дороже бюджета никогда не называй без этой оговорки.',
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
export function buildDraft(items: unknown): { draft: Draft; error?: undefined; short?: undefined } | { draft?: undefined; error: string; short?: number } {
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
  if (total < MIN_ORDER) return { error: `Минимальный заказ ${MIN_ORDER.toLocaleString('ru-RU')} ₸, а выбрано на ${total.toLocaleString('ru-RU')} ₸.`, short: total }
  return { draft: { items: lines, total } }
}

export function findProducts({ category, max_price }: { category?: Category; max_price?: number }) {
  return products
    .filter((p: Product) => (!category || p.category === category) && (max_price === undefined || p.price <= max_price))
    .map((p) => ({ id: p.id, title: p.title, description: p.description, category: p.category, price_tenge: p.price }))
}

// последний бюджет, который назвал покупатель: «бюджет 7 000», «для бюджета в 5000»
export function findBudget(messages: string[]) {
  const pattern = /бюджет[а-я]*(?:\s+(?:в|до|около))?[\s:—-]*(\d{1,3}(?:[ \u00a0]\d{3})+|\d{3,})/i
  const match = messages.map((m) => pattern.exec(m)).findLast(Boolean)
  return match ? Number(match[1].replace(/\D/g, '')) : undefined
}

// Что входит в бюджет, решает код: модель в этом сравнении ошибается
function budgetNote(found: { title: string; price_tenge: number }[], budget: number) {
  const fits = found.filter((p) => p.price_tenge <= budget).map((p) => p.title)
  return fits.length > 0
    ? `Бюджет покупателя ${budget} ₸. В него входят только: ${fits.join(', ')}. Сначала назови их; слова «таких товаров нет» не говори. Остальные можно предложить с оговоркой, что они дороже бюджета.`
    : `Бюджет покупателя ${budget} ₸, ни один из этих товаров в него не входит. Начни ответ словами «В рамках вашего бюджета ${budget} ₸ таких товаров нет», затем «Но можем предложить рассмотреть» и назови товары с ценами.`
}

function search(raw: unknown, budget?: number) {
  const { args, error } = checkArguments(raw)
  // фильтр по всему бюджету не применяем: если в него ничего не входит, нужно что предложить взамен
  const found = findProducts(budget !== undefined && args.max_price === budget ? { category: args.category } : args)
  return {
    args,
    result: { ...(error && { error }), count: found.length, products: found, ...(found.length === 0 ? { note: 'Ничего не найдено. Так и скажи покупателю.' } : budget !== undefined && { note: budgetNote(found, budget) }) },
    log: { count: found.length, ...(error && { error }) },
    prices: [...found.flatMap((p) => unitPrices(p.price_tenge)), ...(budget !== undefined ? [budget] : [])],
    text: found.slice(0, 10).map((p) => `${p.title}: ${p.price_tenge} ₸`),
  }
}

function sum(raw: unknown) {
  const { args, error, lines, total } = calculateTotal(raw)
  return {
    args,
    result: error ? { error } : { lines, total_tenge: total },
    log: { count: lines.length, ...(total !== undefined && { total }), ...(error && { error }) },
    prices: [...lines.flatMap((l) => linePrices(l.price_tenge, l.quantity, l.sum_tenge)), ...(total !== undefined ? [total] : [])],
    text: total === undefined ? [] : [...lines.map((l) => `${l.title} × ${l.quantity}: ${l.sum_tenge} ₸`), `Итого: ${total} ₸`],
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
    prices: built.draft
      ? [...built.draft.items.flatMap((l) => linePrices(l.price, l.quantity, l.sum)), built.draft.total]
      : built.short !== undefined ? [built.short, MIN_ORDER - built.short] : [],
    text: built.draft
      ? ['Черновик готов.', ...built.draft.items.map((l) => `${l.title} × ${l.quantity}: ${l.sum} ₸`), `Итого: ${built.draft.total} ₸. Впишите имя и телефон и нажмите «Подтвердить».`]
      : [`Черновика нет. ${built.error}`],
  }
}

function unknownFunction() {
  const error = 'Такой функции нет, есть только find_products, calculate_total и prepare_order.'
  return { args: {}, result: { error }, log: { count: 0, error }, prices: [], text: [] }
}

// Выполняет один запрос модели и возвращает то, что пойдёт обратно ей и в журнал
function runToolCall(call: ToolCall, budget?: number) {
  const name = String(call.function?.name ?? '')
  const run = name === 'find_products' ? search : name === 'calculate_total' ? sum : name === 'prepare_order' ? prepareOrder : unknownFunction
  const output = run(call.function?.arguments, budget)
  const { args, result, log, prices, text } = output
  return {
    prices,
    text,
    draft: 'draft' in output ? output.draft : undefined,
    // в историю идут только разобранные аргументы, а не строка модели
    toolCall: { id: call.id, type: 'function' as const, function: { name, arguments: JSON.stringify(args) } },
    content: JSON.stringify(result),
    log: { name, args, ...log } satisfies FunctionCall,
  }
}

// пишем суммы как на сайте: 162 000 ₸
export const formatPrices = (text: string) => text.replace(/\d{4,}(?=\s*(₸|тенге|тг))/gi, (value) => Number(value).toLocaleString('ru-RU')).replace(/(\d) +₸/g, '$1\u00a0₸')

async function ask(ai: Ai, messages: Message[], toolChoice: 'auto' | 'required' | 'none') {
  const reply = (await ai.run(MODEL, {
    messages,
    tools,
    tool_choice: toolChoice,
    max_completion_tokens: 1000,
    chat_template_kwargs: { enable_thinking: false },
  } as never)) as Completion
  return reply.choices?.[0]?.message
}

// Ответ с чужой ценой покупателю не показываем: даём модели одну попытку исправиться, потом отвечает код
async function verifyPrices(ai: Ai, messages: Message[], answer: string, allowed: Set<number>, question: string, checked: string[]) {
  const wrong = unknownPrices(answer, allowed, question)
  if (wrong.length === 0) return answer

  console.warn('Consultant: unknown prices', wrong)
  const correction = `Проверка кода: сумм ${wrong.join(', ')} нет в результатах функций. Перепиши ответ покупателю, называя только цены и суммы из результатов функций. Эти числа не повторяй.`
  const message = await ask(ai, [...messages, { role: 'assistant', content: answer }, { role: 'user', content: correction }], 'none')
  const fixed = message?.content?.trim()
  if (fixed && unknownPrices(fixed, allowed, question).length === 0) return fixed
  return checked.length > 0 ? checked.join('\n') : 'Не получилось проверить цены. Посмотрите их, пожалуйста, в каталоге на сайте.'
}

export type HistoryMessage = { role: 'user' | 'assistant'; content: string }

// История приходит из браузера: берём только реплики покупателя и консультанта, не больше последних десяти
export function readHistory(raw: unknown): HistoryMessage[] {
  if (!Array.isArray(raw)) return []
  return raw
    .flatMap((item): HistoryMessage[] => {
      const { role, content } = isRecord(item) ? item : {}
      if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string' || !content.trim()) return []
      return [{ role, content: content.slice(0, MAX_HISTORY_MESSAGE) }]
    })
    .slice(-MAX_HISTORY)
}

export async function consult(ai: Ai, question: string, history: HistoryMessage[] = []) {
  const messages: Message[] = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: question },
  ]
  const calls: FunctionCall[] = []
  // всё, что писал покупатель: его бюджет мог прозвучать раньше
  const asked = [...history.filter((m) => m.role === 'user').map((m) => m.content), question].join('\n')
  // бюджет мог уйти за пределы 10 сообщений, но остаться в ответах консультанта
  const budget = findBudget([...history.map((m) => m.content), question])
  if (BUDGET_RECALL.test(question)) {
    const answer = budget
      ? `Вы называли бюджет ${budget} ₸. Подобрать что-нибудь в эту сумму?`
      : 'Я вижу только последние 10 сообщений разговора, и бюджета в них нет. Напомните, пожалуйста.'
    return { answer: formatPrices(answer), calls: [] as FunctionCall[] }
  }
  // становится true, если модель назвала цену, не заглянув в каталог
  let mustCall = false
  // черновик из последнего вызова prepare_order
  let draft: Draft | undefined
  // цены из результатов функций и готовый ответ на случай, если модель их исказит
  const allowed = new Set<number>()
  let checked: string[] = []

  // отказ на вопрос о каталоге или ответ без единой русской буквы
  const broken = (answer: string) => !/[а-яё]/i.test(answer) || (/помогаю только/i.test(answer) && CATALOG_WORDS.test(question))
  const category = categories.find((c) => question.toLowerCase().includes((c === 'Национальные сувениры' ? c.split(' ')[1] : c).slice(0, 5).toLowerCase()))

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const message = await ask(ai, messages, round === MAX_TOOL_ROUNDS ? 'none' : mustCall ? 'required' : 'auto')
    let requested = message?.tool_calls ?? []
    // модель и после требования назвала цену по памяти или отказала: в каталог заглядывает код
    if (mustCall && round < MAX_TOOL_ROUNDS && requested.length === 0 && calls.length === 0 && (findPrices(message?.content ?? '').length > 0 || broken(message?.content ?? ''))) {
      requested = [{ id: 'catalog', type: 'function', function: { name: 'find_products', arguments: JSON.stringify({ category }) } }]
    }

    if (requested.length === 0 || round === MAX_TOOL_ROUNDS) {
      const answer = message?.content?.trim()
      if (!answer) throw new Error('empty answer')
      // такой ответ покупателю не показываем: цены берутся только из функции
      if (calls.length === 0 && findPrices(answer).length > 0) {
        if (mustCall) throw new Error('price without function')
        mustCall = true
        continue
      }
      if (!mustCall && calls.length === 0 && broken(answer)) {
        mustCall = true
        continue
      }
      // по истории модель может написать про черновик, не создав его: кнопки под таким ответом не будет
      if (!draft && /черновик (готов|обновл|измен)/i.test(answer)) {
        if (mustCall) return { answer: 'Черновика нет. Напишите, пожалуйста, ещё раз, какой товар и сколько штук нужно.', calls }
        mustCall = true
        continue
      }
      const verified = await verifyPrices(ai, messages, answer, allowed, asked, checked)
      return { answer: formatPrices(verified), calls, ...(draft && { draft }) }
    }
    mustCall = false

    const done = requested.map((call) => runToolCall(call, budget))
    messages.push({ role: 'assistant', content: message?.content ?? '', tool_calls: done.map((d) => d.toolCall) })
    for (const d of done) {
      messages.push({ role: 'tool', tool_call_id: d.toolCall.id, content: d.content })
      calls.push(d.log)
      for (const price of d.prices) allowed.add(price)
      // черновик важнее всего, что модель искала после него
      if (d.text.length > 0 && (d.log.name === 'prepare_order' || !draft)) checked = d.text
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
  if (raw.length > 40_000) return json({ error: 'too large' }, 413)
  let question = ''
  let history: HistoryMessage[] = []
  try {
    const data: unknown = JSON.parse(raw)
    if (isRecord(data) && typeof data.question === 'string') question = data.question.trim()
    if (isRecord(data)) history = readHistory(data.history)
  } catch {
    return json({ error: 'bad request' }, 400)
  }
  if (!question) return json({ error: 'bad request' }, 400)
  if (question.length > MAX_QUESTION) return json({ error: 'too long' }, 413)

  try {
    return json(await consult(ai, question, history))
  } catch (error) {
    console.error('Consultant', error)
    return json({ error: 'ai' }, 502)
  }
}
