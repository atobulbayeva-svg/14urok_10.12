import { useState, type FormEvent } from 'react'

export const ORDER_PHONE = '+7 777 922 12 21'
export const WHATSAPP_URL = 'https://wa.me/77779221221'

type Props = { lines: string[]; total: string }

export function OrderForm({ lines, total }: Props) {
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [payment, setPayment] = useState('Наличными')
  const [comment, setComment] = useState('')
  const [status, setStatus] = useState('')
  const [prepared, setPrepared] = useState(false)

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

  const link = `${WHATSAPP_URL}?text=${encodeURIComponent(body)}`

  function submit(event: FormEvent) {
    event.preventDefault()
    setPrepared(true)
    setStatus('Сообщение готово: нажмите «Отправить» в WhatsApp.')
    window.open(link, '_blank', 'noopener')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(body)
      setStatus('Заказ скопирован ✓')
    } catch {
      setStatus('Не удалось скопировать')
    }
  }

  return (
    <form className="order" onSubmit={submit}>
      <h3>Оформить заказ</h3>
      <label>Ваше имя<input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
      <label>Компания<input value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" /></label>
      <label>Телефон<input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
      <label>Куда доставить<input required value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="Город, улица, дом, офис" /></label>
      <fieldset>
        <legend>Оплата при получении</legend>
        {['Наличными', 'Картой'].map((option) => (
          <label key={option}>
            <input type="radio" name="payment" value={option} checked={payment === option} onChange={() => setPayment(option)} />
            {option}
          </label>
        ))}
      </fieldset>
      <label>Комментарий<textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Тираж, сроки, пожелания по логотипу" /></label>
      <button className="btn primary large wide" type="submit">Заказать в WhatsApp</button>
      <p role="status">{status}</p>
      {prepared && (
        <div className="fallback">
          <span>WhatsApp не открылся?</span>
          <a className="btn ghost" href={link} target="_blank" rel="noreferrer">Открыть WhatsApp</a>
          <button className="btn ghost" type="button" onClick={copy}>Скопировать заказ</button>
        </div>
      )}
      <small>Заказ придёт нам только после того, как вы отправите сообщение в WhatsApp. Оплата — при получении, на сайте деньги не списываются.</small>
    </form>
  )
}
