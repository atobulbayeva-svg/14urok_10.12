import { useState, type FormEvent } from 'react'

export const ORDER_PHONE = '+7 777 922 12 21'
export const WHATSAPP_URL = 'https://wa.me/77779221221'

type Props = { items: Record<string, number>; lines: string[]; total: string; onSent: () => void }

export function OrderForm({ items, lines, total, onSent }: Props) {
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
    if (sending) return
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
    <form className="order" onSubmit={submit}>
      <h3>Оформить заказ</h3>
      <label>Ваше имя<input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
      <label>Компания<input maxLength={150} value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" /></label>
      <label>Телефон<input required type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
      <label>Куда доставить<input required maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="Город, улица, дом, офис" /></label>
      <fieldset>
        <legend>Оплата при получении</legend>
        {['Наличными', 'Картой'].map((option) => (
          <label key={option}>
            <input type="radio" name="payment" value={option} checked={payment === option} onChange={() => setPayment(option)} />
            {option}
          </label>
        ))}
      </fieldset>
      <label>Комментарий<textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Тираж, сроки, пожелания по логотипу" /></label>
      <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />
      <button className="btn primary large wide" type="submit" disabled={sending}>{sending ? 'Отправляем…' : 'Отправить заказ'}</button>
      {failed && (
        <div className="fallback" role="alert">
          <span>Не получилось отправить. Напишите нам:</span>
          <a className="btn ghost" href={`${WHATSAPP_URL}?text=${encodeURIComponent(body)}`} target="_blank" rel="noreferrer">Отправить в WhatsApp</a>
        </div>
      )}
      <small>Нажимая кнопку, вы передаёте нам данные формы для доставки заказа. Оплата — при получении.</small>
    </form>
  )
}
