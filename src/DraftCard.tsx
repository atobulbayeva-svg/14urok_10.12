import { useId, type FormEvent } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Card, CardContent } from '@/components/ui/card.tsx'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import type { Draft } from './consultant-types.ts'

const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`

export type DraftState = { step: 'draft' | 'sending' | 'cancelled' | 'failed' | 'unknown' } | { step: 'accepted'; number: string; total: number }

export type Contacts = { name: string; phone: string; company: string; comment: string }

export const noContacts: Contacts = { name: '', phone: '', company: '', comment: '' }

// Состояние хранится снаружи: после закрытия окна подтверждённый заказ не должен снова стать черновиком
type Props = { draft: Draft; state: DraftState; replaced: boolean; contacts: Contacts; onContacts: (contacts: Contacts) => void; onState: (state: DraftState) => void }

export function DraftCard({ draft, state, replaced, contacts, onContacts, onState: setState }: Props) {
  const id = useId()
  const change = (field: keyof Contacts) => (event: { target: { value: string } }) => onContacts({ ...contacts, [field]: event.target.value })

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // сервер проверяет то же самое; здесь подсказываем до отправки
    const phone = event.currentTarget.elements.namedItem('phone') as HTMLInputElement
    if (phone.value.replace(/\D/g, '').length < 10) {
      phone.setCustomValidity('Введите номер полностью, например +7 700 000 00 00')
      phone.reportValidity()
      return
    }
    setState({ step: 'sending' })
    try {
      const res = await fetch('/api/order/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ items: draft.items.map(({ title, quantity }) => ({ title, quantity })), ...contacts }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const order: { number: string; total: number } = await res.json()
      setState({ step: 'accepted', number: order.number, total: order.total })
    } catch {
      setState({ step: 'failed' })
    }
  }

  if (state.step === 'cancelled') {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">Черновик отменён, заказ не оформлен.</CardContent>
      </Card>
    )
  }

  if (state.step === 'unknown') {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">Страница перезагрузилась во время отправки. Дошёл ли заказ, неизвестно: уточните в WhatsApp.</CardContent>
      </Card>
    )
  }

  // после «лучше три» старый черновик подтвердить уже нельзя
  if (replaced && (state.step === 'draft' || state.step === 'failed')) {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">Черновик больше не действует: вы изменили заказ.</CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 text-sm">
        <h3 className="font-semibold">{state.step === 'accepted' ? 'Заказ принят' : 'Черновик заказа'}</h3>
        {state.step === 'accepted' && (
          <p>
            Номер заказа: <strong>{state.number}</strong>
          </p>
        )}
        <ul className="flex flex-col gap-1">
          {draft.items.map((item) => (
            <li key={item.title} className="flex justify-between gap-3">
              <span>
                {item.title} × {item.quantity}
                {item.sum < item.price * item.quantity && <span className="text-muted-foreground"> · опт</span>}
              </span>
              <span className="whitespace-nowrap">{money(item.sum)}</span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between gap-3 border-t pt-3 font-semibold">
          <span>Итого</span>
          <span>{money(state.step === 'accepted' ? state.total : draft.total)}</span>
        </p>
        {state.step === 'failed' && <Alert>Не получилось оформить заказ. Попробуйте ещё раз.</Alert>}
        {state.step !== 'accepted' && (
          <form className="flex flex-col gap-3 border-t pt-3" onSubmit={(event) => void confirm(event)}>
            <div className="grid gap-2"><Label htmlFor={`${id}name`}>Ваше имя</Label><Input id={`${id}name`} required pattern=".*\S.*" maxLength={100} autoComplete="name" value={contacts.name} onChange={change('name')} /></div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}phone`}>Телефон</Label>
              <Input id={`${id}phone`} name="phone" type="tel" required maxLength={40} autoComplete="tel" placeholder="+7 700 000 00 00" value={contacts.phone} onChange={(event) => { event.target.setCustomValidity(''); change('phone')(event) }} />
            </div>
            <div className="grid gap-2"><Label htmlFor={`${id}company`}>Компания (по желанию)</Label><Input id={`${id}company`} maxLength={150} autoComplete="organization" value={contacts.company} onChange={change('company')} /></div>
            <div className="grid gap-2"><Label htmlFor={`${id}comment`}>Комментарий (по желанию)</Label><Textarea id={`${id}comment`} maxLength={1000} value={contacts.comment} onChange={change('comment')} /></div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1" disabled={state.step === 'sending'}>
                {state.step === 'sending' ? 'Отправляю…' : 'Подтвердить'}
              </Button>
              <Button type="button" className="flex-1" variant="outline" disabled={state.step === 'sending'} onClick={() => setState({ step: 'cancelled' })}>
                Отменить
              </Button>
            </div>
            <p className="text-center text-xs text-muted-foreground">Нажимая «Подтвердить», вы передаёте нам данные для связи по заказу.</p>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
