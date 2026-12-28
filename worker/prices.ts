import { lineSum, MIN_ORDER, WHOLESALE_FROM } from '../src/products.ts'

// Сверка цен в ответе модели с тем, что посчитал код

// 2500, 2 500, 2,500, 2.5
const NUMBER = String.raw`(?:\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+(?!\d)|\d+(?:[.,]\d+)?)`
const THOUSAND = String.raw`(?:\s*(?:тысяч[аи]?|тыс\.?))`
const UNIT = String.raw`\s*(?:₸|тенге|теңге|тнг|тг|kzt)`
const AMOUNT = `${NUMBER}${THOUSAND}?`
// сумма перед «₸», а также первое число в «2500–4500 ₸» и «от 2 500 до 4 500 ₸»
const PRICE = new RegExp(
  String.raw`(?<!\d)(${NUMBER})(${THOUSAND})?(?=${UNIT}|[-–—]${AMOUNT}${UNIT}|(?<=от\s+${AMOUNT})\s+до\s+${AMOUNT}${UNIT})`,
  'gi',
)
// «до 3000 ₸» повторяет бюджет покупателя, это не цена товара
const BUDGET = /(?:до|дешевле|не дороже|в пределах|бюджет[а-я]*)(?:\s+в)?\s*$/i

const toNumber = (digits: string, thousand?: string) =>
  Number(digits.replace(/[ \u00a0\u202f.,](?=\d{3}(?!\d))/g, '').replace(',', '.')) * (thousand ? 1000 : 1)

export const findPrices = (text: string) =>
  [...text.replaceAll('*', '').matchAll(PRICE)].map((m) => ({
    value: toNumber(m[1], m[2]),
    before: m.input.slice(0, m.index),
  }))

// Цена одной штуки: по каталогу и с оптовой скидкой
export const unitPrices = (price: number) => [price, lineSum(price, WHOLESALE_FROM) / WHOLESALE_FROM]

// Всё, что можно назвать по посчитанной позиции: цена, сумма и размер скидки
export const linePrices = (price: number, quantity: number, sum: number) => [...unitPrices(price), sum, price * quantity, price * quantity - sum]

// Суммы из ответа, которых нет ни в каталоге, ни в расчётах кода
export function unknownPrices(answer: string, allowed: Set<number>, question: string) {
  const asked = new Set([...question.matchAll(new RegExp(`(${NUMBER})(${THOUSAND})?`, 'gi'))].map((m) => toNumber(m[1], m[2])))
  return findPrices(answer)
    .filter(({ value, before }) => value !== MIN_ORDER && !allowed.has(value) && !(asked.has(value) && BUDGET.test(before)))
    .map(({ value }) => value)
}
