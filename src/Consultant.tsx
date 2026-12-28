import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Card, CardContent } from '@/components/ui/card.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import type { Draft, FunctionCall } from './consultant-types.ts'
import { DraftCard, noContacts, type DraftState } from './DraftCard.tsx'

type Reply = { answer: string; calls: FunctionCall[]; draft?: Draft }

type Turn = Reply & { id: number; question: string; added: boolean; draftState: DraftState }

type Item = { id: string; quantity: number }

// сервер всё равно оставит только последние 10 сообщений
const HISTORY_TURNS = 5

// переписка переживает перезагрузку страницы и стирается вместе со вкладкой
const STORAGE_KEY = 'conversation'

function loadTurns(): Turn[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(saved)) return []
    return (saved as Turn[])
      .filter((turn) => typeof turn?.question === 'string' && typeof turn.answer === 'string' && Array.isArray(turn.calls) && !!turn.draftState)
      // ответ на отправку заказа потерян: повторно отправлять нельзя
      .map((turn) => (turn.draftState.step === 'sending' ? { ...turn, draftState: { step: 'unknown' } } : turn))
  } catch {
    return []
  }
}

// в истории остаются названия и количество из черновика, цены модель каждый раз берёт из функций
const history = (turns: Turn[]) =>
  turns.slice(-HISTORY_TURNS).flatMap((turn) => [
    { role: 'user', content: turn.question },
    { role: 'assistant', content: turn.draft ? `${turn.answer}\n[Черновик: ${turn.draft.items.map((item) => `${item.title} × ${item.quantity}`).join(', ')}]` : turn.answer },
  ])

export function useConversation() {
  const [turns, setTurns] = useState<Turn[]>(loadTurns)
  // вопрос, на который ещё нет ответа
  const [pending, setPending] = useState('')
  const [failed, setFailed] = useState('')
  // набранный, но не отправленный текст: не пропадает, если закрыть окно
  const [question, setQuestion] = useState('')
  // имя и телефон держим только в памяти страницы: в сохранённую переписку и к модели они не попадают
  const [contacts, setContacts] = useState(noContacts)
  const lastId = useRef(Math.max(0, ...turns.map((turn) => turn.id)))
  // растёт по «Сбросить»: опоздавший ответ из старого разговора отбрасываем
  const conversation = useRef(0)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(turns))
    } catch {
      // разговор работает и без сохранения
    }
  }, [turns])

  async function ask(question: string) {
    const current = conversation.current
    setPending(question)
    setFailed('')
    let reply: Reply | undefined
    let error = 'Консультант сейчас не отвечает. Попробуйте ещё раз чуть позже.'
    try {
      const res = await fetch('/api/consultant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, history: history(turns) }),
      })
      if (res.status === 429) error = 'Слишком много вопросов подряд. Подождите минуту.'
      else if (res.ok) reply = await res.json()
    } catch {
      // ниже покажем ошибку
    }
    if (current !== conversation.current) return true
    setPending('')
    if (!reply) {
      setFailed(error)
      return false
    }
    const turn: Turn = { ...reply, id: ++lastId.current, question, added: false, draftState: { step: 'draft' } }
    setTurns((list) => [...list, turn])
    return true
  }

  const update = (id: number, change: Partial<Turn>) => setTurns((list) => list.map((turn) => (turn.id === id ? { ...turn, ...change } : turn)))

  function reset() {
    conversation.current++
    setTurns([])
    setPending('')
    setFailed('')
    setQuestion('')
    setContacts(noContacts)
  }

  // есть к чему вернуться: тогда кнопка в шапке зовёт продолжить
  const started = turns.length > 0 || !!pending

  return { turns, pending, failed, question, setQuestion, contacts, setContacts, started, ask, update, reset }
}

export function Consultant({ conversation, onAdd }: { conversation: ReturnType<typeof useConversation>; onAdd: (items: Item[]) => void }) {
  const { turns, pending, failed, question, setQuestion, contacts, setContacts, started, ask, update, reset } = conversation
  // «Сбросить» стирает переписку, поэтому сначала переспрашиваем
  const [confirming, setConfirming] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  // новая попытка черновика, даже неудачная, отменяет прежний: покупатель уже просит другое
  const lastDraft = turns.findLast((turn) => turn.draft || turn.calls.some((call) => call.name === 'prepare_order'))?.id

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [turns.length, pending, failed])

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    const text = question.trim()
    if (pending || !text) return
    setQuestion('')
    // не отправилось: возвращаем текст в поле
    if (!(await ask(text))) setQuestion(text)
  }

  return (
    <div className="flex flex-col gap-4">
      <div aria-live="polite" className="flex flex-col gap-4">
        {turns.map((turn) => {
          // посчитанный заказ можно одним нажатием положить в корзину
          const order = turn.calls.findLast((call) => call.name === 'calculate_total' && call.total !== undefined)
          return (
            <div key={turn.id} className="flex flex-col gap-3">
              <p className="self-end rounded-lg bg-muted px-3 py-2 text-sm break-words whitespace-pre-wrap">{turn.question}</p>
              <Card>
                <CardContent className="text-sm break-words whitespace-pre-wrap">{turn.answer}</CardContent>
              </Card>
              {turn.draft && <DraftCard draft={turn.draft} state={turn.draftState} replaced={turn.id !== lastDraft} contacts={contacts} onContacts={setContacts} onState={(draftState) => update(turn.id, { draftState })} />}
              {order && !turn.draft && (
                <Button
                  variant="outline"
                  disabled={turn.added}
                  onClick={() => {
                    onAdd((order.args.items as Item[]).map((item) => ({ id: item.id, quantity: Number(item.quantity) })))
                    update(turn.id, { added: true })
                  }}
                >
                  {turn.added ? 'Добавлено в корзину' : 'Добавить расчёт в корзину'}
                </Button>
              )}
        {/* свёрнут: покупателю он не нужен, открывается для проверки работы консультанта */}
        <details className="border-t pt-4 text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none">Журнал вызовов (для проверки)</summary>
          {turn.calls.length === 0 ? (
            <p className="mt-2">без функции</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {turn.calls.map((call, i) => (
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
            </div>
          )
        })}
        {pending && <p className="self-end rounded-lg bg-muted px-3 py-2 text-sm break-words whitespace-pre-wrap">{pending}</p>}
        {failed && <Alert>{failed}</Alert>}
      </div>

      {/* внизу, рядом с полем: здесь их видно после любого ответа */}
      {started &&
        (confirming ? (
          <div role="group" aria-label="Сбросить переписку?" className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
            <p>Переписка и черновик удалятся. Сбросить?</p>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={() => {
                  reset()
                  setConfirming(false)
                }}
              >
                Да, сбросить
              </Button>
              <Button className="flex-1" variant="outline" onClick={() => setConfirming(false)}>
                Отмена
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => document.getElementById('question')?.focus()}>
              Продолжить диалог
            </Button>
            <Button className="flex-1" variant="outline" onClick={() => setConfirming(true)}>
              Сбросить
            </Button>
          </div>
        ))}
      <div ref={end} />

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
        <Button type="submit" size="lg" disabled={!!pending || !question.trim()}>{pending ? 'Думаю…' : 'Спросить'}</Button>
      </form>
    </div>
  )
}
