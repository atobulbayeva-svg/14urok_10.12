// Один вызов для разных моделей: картинки в сообщении и ответ в JSON
type Reply = { response?: unknown; choices?: { message?: { content?: string | null } }[] }

export const picture = (url: string) => ({ type: 'image_url', image_url: { url } })
export const line = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')

// 4006: закончился дневной лимит; 5016: нужно принять лицензию, это делает только человек
export const outOfQuota = (error: unknown) => String(error).includes('4006')
export const needsLicense = (error: unknown) => /5016|submit the prompt .agree/i.test(String(error))

export async function ask(ai: Ai, model: string, content: unknown, maxTokens: number) {
  const messages = [{ role: 'user', content }]
  const input = /gemma|qwen/.test(model)
    ? { messages, max_completion_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false } }
    : { messages, max_tokens: maxTokens }
  const reply = (await ai.run(model as never, input as never)) as Reply
  const answer = reply.response ?? reply.choices?.[0]?.message?.content ?? ''
  const text = typeof answer === 'string' ? answer : JSON.stringify(answer)
  try {
    return { text, data: Object(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))) as Record<string, unknown> }
  } catch {
    console.error('unexpected reply', model, text.slice(0, 500))
    return { text, data: {} as Record<string, unknown> }
  }
}
