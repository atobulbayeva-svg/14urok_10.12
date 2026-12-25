import Add from '@mui/icons-material/Add'
import Close from '@mui/icons-material/Close'
import ExpandMore from '@mui/icons-material/ExpandMore'
import Remove from '@mui/icons-material/Remove'
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import AppBar from '@mui/material/AppBar'
import Avatar from '@mui/material/Avatar'
import Badge from '@mui/material/Badge'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardActions from '@mui/material/CardActions'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Container from '@mui/material/Container'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import { StoneMark } from './Logo.tsx'
import { OrderForm, ORDER_PHONE, WHATSAPP_URL } from './OrderForm.tsx'
import { photoSx, ProductPhoto } from './ProductPhoto.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'
import { products, unsplash, type Category, type Product } from './products.ts'

type Cart = Record<string, number>
type Filter = Category | 'Все'

const filters: Filter[] = ['Все', 'Национальные сувениры', 'Одежда', 'Посуда', 'Канцелярия', 'Аксессуары']
const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`
const heroPhotos = ['1649931297407-b284db917e47', '1581655353564-df123a1eb820', '1601142189538-ff180a78aef6', '1650959858546-d09833d5317b']

function loadCart(): Cart {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem('cart') ?? '{}')
    if (!saved || typeof saved !== 'object') return {}
    const cart: Cart = {}
    for (const [id, qty] of Object.entries(saved)) {
      if (Number.isInteger(qty) && (qty as number) > 0 && products.some((p) => p.id === id)) {
        cart[id] = qty as number
      }
    }
    return cart
  } catch {
    return {}
  }
}

const steps = [
  ['Выбираете товары', 'Добавьте нужные позиции и количество в корзину.'],
  ['Присылаете логотип', 'Подбираем способ: печать, вышивка или гравировка.'],
  ['Согласуете макет', 'Производство начинается после вашего одобрения.'],
]
const nav = [['#catalog', 'Каталог'], ['#branding', 'Брендирование'], ['#about', 'О бренде']]

function Stepper({ product, qty, onChange }: { product: Product; qty: number; onChange: (delta: number) => void }) {
  return (
    <Paper variant="outlined" sx={{ display: 'inline-flex', flexShrink: 0, alignItems: 'center', justifyContent: 'space-between', borderRadius: 8 }}>
      <IconButton aria-label={`Убрать: ${product.title}`} onClick={() => onChange(-1)}><Remove fontSize="small" /></IconButton>
      <Typography component="span" sx={{ minWidth: 28, textAlign: 'center', fontWeight: 700 }}>{qty}</Typography>
      <IconButton aria-label={`Добавить: ${product.title}`} onClick={() => onChange(1)}><Add fontSize="small" /></IconButton>
    </Paper>
  )
}

function App() {
  const [filter, setFilter] = useState<Filter>('Все')
  const [cart, setCart] = useState<Cart>(loadCart)
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem('cart', JSON.stringify(cart))
    } catch {
      // корзина работает и без сохранения
    }
  }, [cart])

  const visible = products.filter((p) => filter === 'Все' || p.category === filter)
  const items = products.filter((p) => cart[p.id])
  const count = items.reduce((sum, p) => sum + cart[p.id], 0)
  const total = items.reduce((sum, p) => sum + cart[p.id] * p.price, 0)

  function change(id: string, delta: number) {
    setSent(false)
    setCart((current) => {
      const next = { ...current, [id]: (current[id] ?? 0) + delta }
      if (next[id] <= 0) delete next[id]
      return next
    })
  }

  return (
    <>
      <AppBar position="sticky" color="default" elevation={2} sx={{ bgcolor: 'background.paper', backgroundImage: 'none' }}>
        <Container>
          <Toolbar disableGutters sx={{ flexWrap: { xs: 'wrap', md: 'nowrap' }, justifyContent: 'space-between', columnGap: 2, pt: { xs: 1, md: 0 } }}>
            <Link href="#top" underline="none" color="inherit" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box component={StoneMark} sx={{ width: 40, height: 37 }} />
              <Typography component="span" sx={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '0.22em' }}>TAMGA</Typography>
            </Link>
            <Box component="nav" sx={{ display: 'flex', order: { xs: 3, md: 0 }, width: { xs: '100%', md: 'auto' }, overflowX: 'auto' }}>
              {nav.map(([href, label]) => (
                <Button key={href} href={href} color="inherit" sx={{ flexShrink: 0 }}>{label}</Button>
              ))}
            </Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <ThemeToggle />
              <Button
                variant="contained"
                color="secondary"
                onClick={() => setOpen(true)}
                startIcon={<Badge badgeContent={count} color="primary"><ShoppingCartOutlined /></Badge>}
              >
                Корзина
              </Button>
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Container component="section" id="top" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '1.1fr 1fr' }, alignItems: 'center', gap: 6, py: { xs: 4, md: 9 } }}>
        <Box>
          <Chip label="Tamga. Ваш знак остаётся" color="primary" variant="outlined" />
          <Typography variant="h1" sx={{ my: 2.5 }}>
            Оставьте <Box component="em" sx={{ fontStyle: 'normal', color: 'primary.main' }}>свой знак</Box>
          </Typography>
          <Typography sx={{ maxWidth: '32rem', mb: 4, color: 'text.secondary', fontSize: '1.1rem' }}>
            Одежда, посуда, канцелярия и подарки для команды, клиентов и мероприятий — с вашим логотипом.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <Button href="#catalog" variant="contained" size="large">Смотреть каталог</Button>
            <Button href="#branding" variant="outlined" size="large">Как это работает</Button>
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 4 }}>
            {['Печать', 'Вышивка', 'Гравировка'].map((perk) => <Chip key={perk} label={perk} />)}
          </Stack>
        </Box>
        <Box aria-hidden="true" sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, pb: 4 }}>
          {heroPhotos.map((id, i) => (
            <Paper key={id} elevation={4} sx={{ overflow: 'hidden', aspectRatio: '1', borderRadius: 3, transform: i % 2 ? 'translateY(2rem)' : 'none' }}>
              <Box component="img" src={unsplash(id)} alt="" sx={photoSx} />
            </Paper>
          ))}
        </Box>
      </Container>

      <Container component="main" sx={{ pb: 10 }}>
        <section id="catalog">
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { md: 'center' }, my: 3 }}>
            <Typography variant="h2">Каталог</Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: { md: 'flex-end' } }}>
              {filters.map((f) => (
                <Chip
                  key={f}
                  label={f}
                  color={f === filter ? 'primary' : 'default'}
                  variant={f === filter ? 'filled' : 'outlined'}
                  aria-pressed={f === filter}
                  onClick={() => setFilter(f)}
                />
              ))}
            </Stack>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(15rem, 1fr))' }, gap: { xs: 1.5, sm: 3 } }}>
            {visible.map((p) => (
              <Card key={p.id} component="article" sx={{ display: 'flex', flexDirection: 'column', transition: 'box-shadow 0.2s', '&:hover': { boxShadow: 8 } }}>
                <Box sx={{ position: 'relative', aspectRatio: '1', overflow: 'hidden', bgcolor: '#e9e2d3' }}>
                  <ProductPhoto product={p} />
                  <Box component={StoneMark} sx={{ position: 'absolute', right: 8, bottom: 8, width: { xs: 32, sm: 48 } }} />
                </Box>
                <CardContent sx={{ flexGrow: 1, p: { xs: 1.5, sm: 2 } }}>
                  <Typography variant="overline" sx={{ display: 'block', lineHeight: 1.4, mb: 0.5, color: 'primary.main' }}>{p.category}</Typography>
                  <Typography variant="h3" sx={{ mb: 0.5, overflowWrap: 'anywhere' }}>{p.title}</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>{p.description}</Typography>
                </CardContent>
                <CardActions disableSpacing sx={{ flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', gap: 1, p: { xs: 1.5, sm: 2 }, pt: { xs: 0, sm: 0 } }}>
                  <Typography component="strong" sx={{ fontSize: '1.2rem', fontWeight: 800 }}>{money(p.price)}</Typography>
                  {cart[p.id] ? (
                    <Stepper product={p} qty={cart[p.id]} onChange={(d) => change(p.id, d)} />
                  ) : (
                    <Button variant="contained" onClick={() => change(p.id, 1)}>В корзину</Button>
                  )}
                </CardActions>
              </Card>
            ))}
          </Box>
        </section>

        <Box component="section" id="branding" sx={{ mt: { xs: 7, md: 10 } }}>
          <Typography variant="h2" sx={{ mb: 3 }}>Три шага до вашего мерча</Typography>
          <Box component="ol" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2, p: 0, m: 0, listStyle: 'none' }}>
            {steps.map(([title, text], i) => (
              <Card key={title} component="li" sx={{ p: 3 }}>
                <Avatar sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 800, mb: 2 }}>{i + 1}</Avatar>
                <Typography variant="h3" sx={{ mb: 1 }}>{title}</Typography>
                <Typography sx={{ color: 'text.secondary' }}>{text}</Typography>
              </Card>
            ))}
          </Box>
        </Box>

        <Paper component="section" id="about" elevation={2} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '0.8fr 1.2fr' }, alignItems: 'center', gap: 4, mt: { xs: 7, md: 10 }, p: { xs: 3, md: 6 }, borderRadius: 3 }}>
          <Box component={StoneMark} sx={{ width: '100%', maxWidth: { xs: '12rem', md: '18rem' }, justifySelf: 'center' }} />
          <Box>
            <Typography variant="h2" sx={{ mb: 2 }}>Знак, который остаётся</Typography>
            <Typography sx={{ mb: 2, color: 'text.secondary' }}>Задолго до логотипов у народов степи была тамга — знак рода. Её ставили на скот, оружие, утварь и камни. По ней без слов понимали, кто перед тобой и чьё это.</Typography>
            <Typography sx={{ mb: 2, color: 'text.secondary' }}>Времена изменились, а смысл остался. Сегодня род заменила команда, а тамгу — логотип. Мы наносим ваш знак на худи, кружки и блокноты, чтобы вещь говорила о вас, даже когда вас нет рядом.</Typography>
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800 }}>У каждой компании есть свой знак.</Typography>
          </Box>
        </Paper>
      </Container>

      <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider', py: 4, color: 'text.secondary' }}>
        <Container>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between', mb: 2 }}>
            <Typography component="strong" sx={{ fontWeight: 800, letterSpacing: '0.22em' }}>TAMGA</Typography>
            <Link href={WHATSAPP_URL} target="_blank" rel="noreferrer" color="inherit">WhatsApp: {ORDER_PHONE}</Link>
            <span>Демонстрационный магазин: товары и цены указаны для примера.</span>
          </Stack>
          <Accordion variant="outlined" disableGutters>
            <AccordionSummary expandIcon={<ExpandMore />}>Источники фото</AccordionSummary>
            <AccordionDetails>
              <Typography variant="body2">Фото иллюстративные: Unsplash и Wikimedia Commons, кадрированы и тонированы.</Typography>
              <Box component="ul" sx={{ typography: 'body2' }}>
                {products.filter((p) => p.credit).map((p) => (
                  <li key={p.id}>
                    <Link href={p.credit!.source} target="_blank" rel="noreferrer">{p.title}</Link> — {p.credit!.author},{' '}
                    <Link href={p.credit!.licenseUrl} target="_blank" rel="noreferrer">{p.credit!.license}</Link>
                  </li>
                ))}
              </Box>
            </AccordionDetails>
          </Accordion>
        </Container>
      </Box>

      <Drawer
        anchor="right"
        open={open}
        onClose={() => setOpen(false)}
        slotProps={{ paper: { role: 'dialog', 'aria-modal': true, 'aria-label': 'Корзина', sx: { width: 'min(27rem, 100%)', p: 3 } } }}
      >
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h2" sx={{ fontSize: '1.5rem' }}>Корзина</Typography>
          <IconButton aria-label="Закрыть корзину" onClick={() => setOpen(false)}><Close /></IconButton>
        </Stack>
        {items.length === 0 ? (
          <Box sx={{ m: 'auto', textAlign: 'center' }}>
            <Typography role="status" sx={{ mb: 2, color: 'text.secondary' }}>{sent ? 'Спасибо! Заказ отправлен, мы свяжемся с вами.' : 'Здесь пока пусто'}</Typography>
            <Button variant="contained" onClick={() => setOpen(false)}>Перейти к товарам</Button>
          </Box>
        ) : (
          <>
            <Stack divider={<Divider />}>
              {items.map((p) => (
                <Stack key={p.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 1.5 }}>
                  <Avatar variant="rounded" sx={{ width: 64, height: 64, bgcolor: '#e9e2d3' }}><ProductPhoto product={p} /></Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2">{p.title}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 800 }}>{money(p.price * cart[p.id])}</Typography>
                  </Box>
                  <Stepper product={p} qty={cart[p.id]} onChange={(d) => change(p.id, d)} />
                </Stack>
              ))}
            </Stack>
            <Divider sx={{ mb: 2 }} />
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 3, fontSize: '1.3rem' }}>
              <span>Итого</span><strong>{money(total)}</strong>
            </Stack>
            <OrderForm
              items={cart}
              onSent={() => {
                setCart({})
                setSent(true)
              }}
              lines={items.map((p) => `${p.title} × ${cart[p.id]} = ${money(p.price * cart[p.id])}`)}
              total={money(total)}
            />
          </>
        )}
      </Drawer>
    </>
  )
}

export default App
