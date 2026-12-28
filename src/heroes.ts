import type { Product } from './products.ts'

// Общий стиль каталога: товар на мраморной скульптуре поэта, бия или литературного героя
export type Hero = { id: string; name: string; group: 'Поэты' | 'Бии' | 'Литературные герои'; look: string }

export const heroes: Hero[] = [
  { id: 'abai', name: 'Абай', group: 'Поэты', look: 'the Kazakh poet Abai Qunanbaiuly, a dignified elderly man with a full beard and a traditional Kazakh skullcap' },
  { id: 'zhambyl', name: 'Жамбыл', group: 'Поэты', look: 'the Kazakh bard Zhambyl Zhabayev, a very old man with a long white beard and a fur-trimmed Kazakh hat' },
  { id: 'makhambet', name: 'Махамбет', group: 'Поэты', look: 'the Kazakh warrior poet Makhambet Otemisuly, a strong man with a moustache and a short beard' },
  { id: 'tole', name: 'Толе би', group: 'Бии', look: 'Tole bi, a wise old Kazakh judge with a grey beard and a tall traditional Kazakh hat' },
  { id: 'kazybek', name: 'Казыбек би', group: 'Бии', look: 'Kazybek bi, a wise Kazakh judge and orator with a beard and a traditional Kazakh hat' },
  { id: 'aiteke', name: 'Айтеке би', group: 'Бии', look: 'Aiteke bi, a stern wise Kazakh judge with a beard and a traditional Kazakh hat' },
  { id: 'zhibek', name: 'Кыз Жибек', group: 'Литературные герои', look: 'Kyz Zhibek, a young woman from the Kazakh epic, with long braids and a traditional saukele headdress' },
  { id: 'bayan', name: 'Баян-Сулу', group: 'Литературные герои', look: 'Bayan Sulu, a young woman from Kazakh folklore, with long braids and a feathered Kazakh cap' },
  { id: 'aldar', name: 'Алдар-Косе', group: 'Литературные герои', look: 'Aldar Kose, a cheerful beardless trickster from Kazakh folk tales, with a sly smile and a felt hat' },
]

// Мы продаём товар: он крупный, на переднем плане и не сливается со скульптурой.
// Светлые товары снимаем на тёмном камне, остальные на белом мраморе
const light = ['tshirt', 'mug', 'notebook', 'powerbank', 'speaker', 'charger', 'bag', 'trucker']

// как именно товар оказывается на скульптуре и каким планом снят
function placement(product: Product) {
  if (product.id === 'taqiya') return 'wears it on the head: a round soft skullcap without any visor. Close-up of the head, the cap fills the upper half of the frame'
  if (['cap', 'snapback', 'trucker'].includes(product.id)) return 'wears it on the head instead of any other hat. Close-up of head and shoulders, the cap is large in the frame'
  if (product.category === 'Одежда') return 'wears it. Front view of the torso, the whole garment with its sleeves fills most of the frame'
  if (product.id === 'headphones') return 'wears them around the neck. Close-up, the headphones fill the centre of the frame'
  if (product.category === 'Аксессуары') return 'wears it over the shoulder. The bag is in front, turned to the camera, and fills half of the frame'
  if (product.id === 'band') return 'wears it on the wrist, the hand raised close to the camera so that the band is very large in the foreground'
  if (['togyz', 'speaker'].includes(product.id)) return 'is behind a table. The product stands on the table in the foreground, very close to the camera, and fills the lower two thirds of the frame'
  return 'holds it out towards the camera in the foreground, so the product is large and fills about half of the frame'
}

export function statuePrompt(hero: Hero, product: Product) {
  const stone = light.includes(product.id) ? 'dark charcoal basalt' : 'white marble'
  const background = light.includes(product.id) ? 'deep dark graphite' : 'muted sage-grey'
  return (
    'Commercial product photograph for an online shop. The main subject is the real product from image 0: keep its exact shape, real colours and material, ' +
    'it is never made of stone, it is large, sharp, brightly lit, completely inside the frame and clearly separated from everything around it. ' +
    `Behind it as a supporting element is a ${stone} sculpture of ${hero.look}, wearing modern sunglasses, slightly softer in focus. ` +
    `The sculpture ${placement(product)}. ` +
    `Plain ${background} studio background, soft side light. No text, no brand logos.`
  )
}
