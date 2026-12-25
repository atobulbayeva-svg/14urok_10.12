import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useState, type ChangeEvent, type FormEvent } from 'react'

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
    <Stack component="form" spacing={2} onSubmit={submit}>
      <Typography variant="h3">Оформить заказ</Typography>
      <TextField label="Ваше имя" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" slotProps={{ htmlInput: { maxLength: 100 } }} />
      <TextField label="Компания" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" slotProps={{ htmlInput: { maxLength: 150 } }} />
      <TextField label="Телефон" required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" slotProps={{ htmlInput: { maxLength: 40 } }} />
      <TextField label="Куда доставить" required value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" helperText="Город, улица, дом, офис" slotProps={{ htmlInput: { maxLength: 300 } }} />
      <FormControl>
        <FormLabel id="payment-label">Оплата при получении</FormLabel>
        <RadioGroup row aria-labelledby="payment-label" name="payment" value={payment} onChange={(e) => setPayment(e.target.value)}>
          <FormControlLabel value="Наличными" control={<Radio />} label="Наличными" />
          <FormControlLabel value="Картой" control={<Radio />} label="Картой" />
        </RadioGroup>
      </FormControl>
      <TextField label="Комментарий" multiline minRows={3} value={comment} onChange={(e) => setComment(e.target.value)} helperText="Тираж, сроки, пожелания по логотипу" slotProps={{ htmlInput: { maxLength: 1000 } }} />
      {/* скрытое поле-ловушка для ботов */}
      <Box component="input" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e: ChangeEvent<HTMLInputElement>) => setWebsite(e.target.value)} sx={{ position: 'absolute', left: -9999, width: '1px', height: '1px', opacity: 0 }} />
      <Button type="submit" variant="contained" size="large" fullWidth loading={sending} loadingPosition="start">
        {sending ? 'Отправляем…' : 'Отправить заказ'}
      </Button>
      {failed && (
        <Alert severity="error">
          Не получилось отправить. Напишите нам:
          <Button color="inherit" variant="outlined" size="small" href={`${WHATSAPP_URL}?text=${encodeURIComponent(body)}`} target="_blank" rel="noreferrer" sx={{ display: 'flex', mt: 1 }}>
            Отправить в WhatsApp
          </Button>
        </Alert>
      )}
      <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
        Нажимая кнопку, вы передаёте нам данные формы для доставки заказа. Оплата — при получении.
      </Typography>
    </Stack>
  )
}
