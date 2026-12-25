import { useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Card, CardContent } from '@/components/ui/card.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import type { Draft, FunctionCall } from './consultant-types.ts'
import { DraftCard } from './DraftCard.tsx'

type Reply = { answer: string; calls: FunctionCall[]; draft?: Draft }

type Item = { id: string; quantity: number }

export function Consultant({ onAdd }: { onAdd: (items: Item[]) => void }) {
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState<Reply | null>(null)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState('')
  const [added, setAdded] = useState(false)

  // последний удачный расчёт можно одним нажатием положить в корзину
  const order = reply?.calls.findLast((call) => call.name === 'calculate_total' && call.total !== undefined)

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    if (sending || !question.trim()) return
    setSending(true)
    setFailed('')
    setAdded(false)
    setReply(null)
    try {
      const res = await fetch('/api/consultant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question }),
      })
      if (res.status === 429) return setFailed('Слишком много вопросов подряд. Подождите минуту.')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setReply(await res.json())
    } catch {
      setFailed('Консультант сейчас не отвечает. Попробуйте ещё раз чуть позже.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-2" onSubmit={submit}>
        <Label htmlFor="question">Ваш вопрос</Label>
        <Textarea
          id="question"
          required
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) void submit(e)
          }}
          placeholder="Например: что подарить до 5 000 ₸?"
        />
        <span className="text-right text-xs text-muted-foreground">{question.length} / 500</span>
        <Button type="submit" size="lg" disabled={sending || !question.trim()}>{sending ? 'Думаю…' : 'Спросить'}</Button>
      </form>

      <div aria-live="polite" className="flex flex-col gap-4">
        {failed && <Alert>{failed}</Alert>}
        {reply && (
          <>
            <Card>
              <CardContent className="text-sm break-words whitespace-pre-wrap">{reply.answer}</CardContent>
            </Card>
            {reply.draft && <DraftCard draft={reply.draft} />}
            {order && !reply.draft && (
              <Button
                variant="outline"
                disabled={added}
                onClick={() => {
                  onAdd((order.args.items as Item[]).map((item) => ({ id: item.id, quantity: Number(item.quantity) })))
                  setAdded(true)
                }}
              >
                {added ? 'Добавлено в корзину' : 'Добавить расчёт в корзину'}
              </Button>
            )}
            {/* свёрнут: покупателю он не нужен, открывается для проверки работы консультанта */}
            <details className="border-t pt-4 text-xs text-muted-foreground">
              <summary className="cursor-pointer select-none">Журнал вызовов (для проверки)</summary>
              {reply.calls.length === 0 ? (
                <p className="mt-2">без функции</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {reply.calls.map((call, i) => (
                    <li key={i} className="break-words">
                      <code>{call.name}({JSON.stringify(call.args)})</code> —{' '}
                      {call.name === 'prepare_order'
                        ? call.total === undefined
                          ? 'черновик не создан'
                          : `черновик, позиций: ${call.count}, сумма: ${call.total.toLocaleString('ru-RU')} ₸`
                        : call.name !== 'calculate_total'
                        ? `найдено товаров: ${call.count}`
                        : call.total === undefined
                          ? 'сумма не посчитана'
                          : `позиций: ${call.count}, сумма: ${call.total.toLocaleString('ru-RU')} ₸`}
                      {call.error && <p className="text-destructive">{call.error}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </>
        )}
      </div>
    </div>
  )
}
