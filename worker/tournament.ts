// Турнир картинок: ИИ правит промпт и три зрячие модели выбирают лучший вариант
import { rules } from './rules.ts'

const EDITOR = '@cf/google/gemma-4-26b-a4b-it'
export const JUDGES = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.2-11b-vision-instruct']

type Reply = { response?: unknown; choices?: { message?: { content?: string | null } }[] }

const picture = (url: string) => ({ type: 'image_url', image_url: { url } })

// модели отвечают по-разному: текстом в response или choices, иногда готовым объектом
async function ask(ai: Ai, model: string, content: unknown[], maxTokens: number) {
  const input = model.includes('gemma')
    ? { messages: [{ role: 'user', content }], max_completion_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false } }
    : { messages: [{ role: 'user', content }], max_tokens: maxTokens }
  const reply = (await ai.run(model as never, input as never)) as Reply
  const answer = reply.response ?? reply.choices?.[0]?.message?.content ?? ''
  const text = typeof answer === 'string' ? answer : JSON.stringify(answer)
  try {
    return { text, data: Object(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))) as Record<string, unknown> }
  } catch {
    console.error('tournament: unexpected reply', model, text.slice(0, 500))
    return { text, data: {} as Record<string, unknown> }
  }
}

const line = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')

// Ветка Б: промпт, поправленный до первой генерации
export async function rewritePrompt(ai: Ai, product: string, prompt: string, original: string) {
  const { data } = await ask(ai, EDITOR, [
    { type: 'text', text: `Это исходное фото товара «${product}» для интернет-магазина. Хозяин просит: «${prompt || 'сделать рекламное фото'}». Перепиши просьбу в подробный промпт на русском для модели, которая редактирует фото: сохрани смысл, добавь свет, фон, ракурс и что в товаре нельзя менять. Не длиннее 450 знаков. Общие правила уже добавятся сами: ${rules} Верни только JSON вида {"prompt":"..."}.` },
    picture(original),
  ], 600)
  return line(data.prompt, 500) || null
}

// Следующий вариант ветки: что не так на картинке и какую строку дописать
export async function improvePrompt(ai: Ai, product: string, prompt: string, original: string, result: string) {
  const { data } = await ask(ai, EDITOR, [
    { type: 'text', text: 'Исходное фото товара:' },
    picture(original),
    { type: 'text', text: 'Картинка, сделанная из него:' },
    picture(result),
    { type: 'text', text: `Товар: «${product}». Общие правила: ${rules}\nПромпт картинки: ${prompt}\n\nНайди самый заметный недостаток картинки как рекламного фото товара и напиши одну короткую строку-указание, которую дописать в конец промпта. Прежнее в промпте не переписывай и не отменяй. Верни только JSON вида {"problem":"что не так, по-русски","en":"строка по-английски","ru":"та же строка по-русски"}.` },
  ], 400)
  const step = { problem: line(data.problem, 300), en: line(data.en, 300), ru: line(data.ru, 300) }
  return step.problem && step.en && step.ru ? step : null
}

// Голос одной модели: все варианты лежат на одном листе под номерами
export async function vote(ai: Ai, model: string, product: string, sheet: string, count: number) {
  const { text, data } = await ask(ai, model, [
    { type: 'text', text: `На листе исходное фото товара «${product}» (подписано ORIGINAL) и ${count} вариантов рекламного фото под номерами от 1 до ${count}. Выбери один лучший вариант для интернет-магазина. Правила: ${rules} Верни только JSON вида {"winner":номер,"reason":"одна фраза по-русски, почему"}.` },
    picture(sheet),
  ], 300)
  const winner = Number(data.winner)
  if (!Number.isInteger(winner) || winner < 1 || winner > count) return null
  return { winner, reason: line(data.reason, 300) || line(text, 300) }
}
