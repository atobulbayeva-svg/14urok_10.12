// Турнир картинок: ИИ правит промпт, решает, когда ветке хватит, и три зрячие модели голосуют
import { ask, line, needsLicense, picture } from './ai.ts'
import { rules } from './rules.ts'

export const EDITOR = '@cf/google/gemma-4-26b-a4b-it'
export const JUDGES = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.2-11b-vision-instruct']
// замена, пока лицензия Meta для 11B не принята
export const SPARE_JUDGE = '@cf/qwen/qwen3.8-27b'

// Вопрос о размере, если по фото и описанию он непонятен
export async function sizeQuestion(ai: Ai, product: string, original: string) {
  const { data } = await ask(ai, EDITOR, [
    { type: 'text', text: `Фото товара «${product}» для интернет-магазина. Понятен ли по фото и названию настоящий размер товара настолько, чтобы нарисовать его рядом с человеком в правильном масштабе? Верни только JSON вида {"clear":true} или {"clear":false,"question":"один короткий вопрос хозяину о размере, по-русски"}.` },
    picture(original),
  ], 200)
  return data.clear === false ? line(data.question, 200) : ''
}

// Ветка Б: промпт, поправленный до первой генерации
export async function rewritePrompt(ai: Ai, product: string, prompt: string, original: string) {
  const { data } = await ask(ai, EDITOR, [
    { type: 'text', text: `Это исходное фото товара «${product}» для интернет-магазина. Хозяин просит: «${prompt || 'сделать рекламное фото'}». Перепиши просьбу в подробный промпт на русском для модели, которая редактирует фото: сохрани смысл, добавь свет, фон, ракурс и что в товаре нельзя менять. Если указан размер товара, сохрани его. Не длиннее 450 знаков. Общие правила уже добавятся сами: ${rules} Верни только JSON вида {"prompt":"..."}.` },
    picture(original),
  ], 600)
  return line(data.prompt, 500) || null
}

// Нравится ли картинка, а если нет, то что не так и какую строку дописать
export async function improvePrompt(ai: Ai, product: string, prompt: string, original: string, result: string) {
  const { data } = await ask(ai, EDITOR, [
    { type: 'text', text: 'Исходное фото товара:' },
    picture(original),
    { type: 'text', text: 'Картинка, сделанная из него:' },
    picture(result),
    { type: 'text', text: `Товар: «${product}». Общие правила: ${rules}\nПромпт картинки: ${prompt}\n\nЕсли картинку уже можно ставить в магазин без замечаний, верни только {"good":true}. Иначе найди самый заметный недостаток и напиши одну короткую строку-указание, которую дописать в конец промпта. Прежнее в промпте не переписывай и не отменяй. Верни только JSON вида {"good":false,"problem":"что не так, по-русски","en":"строка по-английски","ru":"та же строка по-русски"}.` },
  ], 400)
  if (data.good === true) return { good: true, problem: '', en: '', ru: '' }
  const step = { good: false, problem: line(data.problem, 300), en: line(data.en, 300), ru: line(data.ru, 300) }
  return step.problem && step.en && step.ru ? step : null
}

// Голос одной модели: все варианты лежат на одном листе под номерами
export async function vote(ai: Ai, judge: number, product: string, sheet: string, count: number) {
  const content = [
    { type: 'text', text: `На листе исходное фото товара «${product}» (подписано ORIGINAL) и ${count} вариантов рекламного фото под номерами от 1 до ${count}. Выбери один лучший вариант для интернет-магазина. Правила: ${rules} Верни только JSON вида {"winner":номер,"reason":"одна фраза по-русски, почему"}.` },
    picture(sheet),
  ]
  let model = JUDGES[judge]
  let reply
  try {
    reply = await ask(ai, model, content, 300)
  } catch (error) {
    if (!needsLicense(error)) throw error
    model = SPARE_JUDGE
    reply = await ask(ai, model, content, 300)
  }
  const winner = Number(reply.data.winner)
  if (!Number.isInteger(winner) || winner < 1 || winner > count) return null
  return { winner, reason: line(reply.data.reason, 300) || line(reply.text, 300), model: model.split('/').pop()! }
}
