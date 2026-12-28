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

// как именно товар оказывается на скульптуре
function placement(product: Product) {
  if (product.category === 'Одежда') return 'is wearing'
  if (product.id === 'taqiya') return 'is wearing on the head'
  if (product.id === 'headphones') return 'wears around the neck'
  if (product.category === 'Аксессуары') return 'wears over the shoulder'
  if (product.id === 'band') return 'wears on the raised wrist'
  // крупные и настольные вещи не держат на весу, они стоят рядом
  if (['togyz', 'speaker', 'charger'].includes(product.id)) return 'sits next to a low stone pedestal, close beside the hand, on which stands'
  return 'holds in the hands, in front of the chest,'
}

export const statuePrompt = (hero: Hero, product: Product) =>
  `A photorealistic white marble sculpture of ${hero.look}. The sculpture ${placement(product)} the real product shown in image 0. ` +
  'The product is not a sculpture and is never made of marble: it keeps the exact shape, real colours and material from image 0 and stands out clearly against the white marble. ' +
  'It is large, sharp, fully visible and the clear focus. ' +
  'Modern sunglasses on the sculpture, contemporary streetwear styling, respectful and dignified pose. ' +
  'Waist-up composition, soft daylight from the side, plain muted sage-grey studio background. No text, no brand logos.'
