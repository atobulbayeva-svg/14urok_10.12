import { useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'

export const ORDER_PHONE = '+7 777 922 12 21'
export const WHATSAPP_URL = 'https://wa.me/77779221221'

type Props = { items: Record<string, number>; lines: string[]; total: string; missing: string; onSent: () => void }

export function OrderForm({ items, lines, total, missing, onSent }: Props) {
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [payment, setPayment] = useState('Наличными')
  const [comment, setComment] = useState('')
  const [website, setWebsite] = useState('')
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  // запасной способ, если Telegram не принял заказ
  const body = [
    'Здравствуйте! Хочу оформить заказ в Tamga:',
    '',
    ...lines,
    `Итого: ${total}`,
    '',
    `Имя: ${name}`,
    `Компания: ${company || '—'}`,
    `Телефон: ${phone}`,
    `Адрес доставки: ${address}`,
    `Оплата при получении: ${payment}`,
    `Комментарий: ${comment || '—'}`,
  ].join('\n')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending || missing) return
    setSending(true)
    setFailed(false)
    try {
      const res = await fetch('/api/order', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ items, name, company, phone, address, payment, comment, website }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      onSent()
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <h3 className="text-base font-semibold">Оформить заказ</h3>
      <div className="grid gap-2"><Label htmlFor="name">Ваше имя</Label><Input id="name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
      <div className="grid gap-2"><Label htmlFor="company">Компания</Label><Input id="company" maxLength={150} value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" /></div>
      <div className="grid gap-2"><Label htmlFor="phone">Телефон</Label><Input id="phone" required type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></div>
      <div className="grid gap-2"><Label htmlFor="address">Куда доставить</Label><Input id="address" required maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="Город, улица, дом, офис" /></div>
      <div className="grid gap-2">
        <span id="payment-label" className="text-sm font-medium">Оплата при получении</span>
        <RadioGroup className="grid-cols-2" aria-labelledby="payment-label" value={payment} onValueChange={setPayment}>
          {['Наличными', 'Картой'].map((option) => (
            <Label key={option} htmlFor={option} className="cursor-pointer rounded-md border p-3">
              <RadioGroupItem id={option} value={option} />
              {option}
            </Label>
          ))}
        </RadioGroup>
      </div>
      <div className="grid gap-2"><Label htmlFor="comment">Комментарий</Label><Textarea id="comment" maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Тираж, сроки, пожелания по логотипу" /></div>
      {/* скрытое поле-ловушка для ботов */}
      <input className="absolute -left-[9999px] size-px opacity-0" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />
      <Button type="submit" size="lg" className="w-full" disabled={sending || !!missing}>{sending ? 'Отправляем…' : 'Отправить заказ'}</Button>
      {missing && <p role="status" className="text-center text-sm text-destructive">{missing}</p>}
      {failed && (
        <Alert>
          Не получилось отправить. Напишите нам:
          <Button asChild variant="outline" size="sm">
            <a href={`${WHATSAPP_URL}?text=${encodeURIComponent(body)}`} target="_blank" rel="noreferrer">Отправить в WhatsApp</a>
          </Button>
        </Alert>
      )}
      <p className="text-center text-xs text-muted-foreground">Нажимая кнопку, вы передаёте нам данные формы для доставки заказа. Оплата — при получении.</p>
    </form>
  )
}
