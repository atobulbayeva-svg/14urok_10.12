// Проверка версии фото: модель сравнивает исходное фото с новой картинкой и отвечает на вопросы хозяина
import questionsFile from '../check-questions.txt?raw'

const CHECKER = '@cf/google/gemma-4-26b-a4b-it'

export type CheckAnswer = { question: string; answer: 'да' | 'нет'; reason: string }

export const questions = questionsFile.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))

const picture = (url: string) => ({ type: 'image_url', image_url: { url } })

// null, если модель ответила не на все вопросы или не так, как просили
function parse(content: string): CheckAnswer[] | null {
  try {
    const { answers } = Object(JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))) as { answers?: unknown }
    if (!Array.isArray(answers) || answers.length !== questions.length) return null
    const checked = questions.map((question, i) => {
      const { answer, reason } = Object(answers[i]) as Record<string, unknown>
      const word = typeof answer === 'string' ? answer.trim().toLowerCase() : ''
      if ((word !== 'да' && word !== 'нет') || typeof reason !== 'string' || !reason.trim()) return null
      return { question, answer: word as CheckAnswer['answer'], reason: reason.trim() }
    })
    return checked.every((item) => item !== null) ? checked : null
  } catch {
    return null
  }
}

export async function checkPhoto(ai: Ai, product: string, prompt: string, original: string, result: string) {
  const reply = (await ai.run(CHECKER, {
    messages: [
      {
        role: 'system',
        content: `Ты проверяешь рекламное фото товара для интернет-магазина. Первая картинка — исходное фото товара, вторая — новая картинка, сделанная из него. Товар: «${product}». Сравни картинки и ответь на каждый вопрос о новой картинке: «да» или «нет» и одна фраза по-русски с тем, что ты видишь. Верни только JSON вида {"answers":[{"answer":"да","reason":"..."}]}, по одному элементу на вопрос, в том же порядке.`,
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Исходное фото:' },
          picture(original),
          { type: 'text', text: 'Новая картинка:' },
          picture(result),
          { type: 'text', text: `Промпт, по которому сделана новая картинка: ${prompt}` },
          { type: 'text', text: `Вопросы:\n${questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}` },
        ],
      },
    ],
    response_format: { type: 'json_object' },
    temperature: 0,
    max_completion_tokens: 200 + 150 * questions.length,
    chat_template_kwargs: { enable_thinking: false },
  } as never)) as { choices?: { message?: { content?: string | null } }[] }
  const content = reply.choices?.[0]?.message?.content ?? ''
  const answers = parse(content)
  if (!answers) console.error('check: unexpected reply', content.slice(0, 500))
  return answers
}

// Одна новая строка в промпт про то, что проверка нашла не так: по-английски для FLUX и по-русски для хозяина
export async function fixLine(ai: Ai, prompt: string, problems: string) {
  const reply = (await ai.run(CHECKER, {
    messages: [
      {
        role: 'system',
        content: 'Ты улучшаешь промпт для модели, которая редактирует фото товара. Тебе дают промпт и проблемы, найденные на картинке. Напиши одну короткую строку-указание, которую надо дописать в конец промпта, чтобы исправить эти проблемы. Не переписывай и не отменяй то, что уже есть в промпте. Верни только JSON вида {"en":"строка по-английски","ru":"та же строка по-русски"}.',
      },
      { role: 'user', content: `Промпт:\n${prompt}\n\nПроблемы:\n${problems}` },
    ],
    response_format: { type: 'json_object' },
    max_completion_tokens: 400,
    chat_template_kwargs: { enable_thinking: false },
  } as never)) as { choices?: { message?: { content?: string | null } }[] }
  const content = reply.choices?.[0]?.message?.content ?? ''
  try {
    const { en, ru } = Object(JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))) as Record<string, unknown>
    const line = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 300) : '')
    if (line(en) && line(ru)) return { en: line(en), ru: line(ru) }
  } catch {
    // ниже запишем ответ в журнал
  }
  console.error('fix: unexpected reply', content.slice(0, 500))
  return null
}
