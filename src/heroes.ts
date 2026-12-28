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
// Для светлых товаров фон и чапан тёмные, чтобы товар выделялся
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

// что надето на герое, чтобы он читался как казах и не спорил с товаром
function costume(product: Product) {
  if (product.category === 'Одежда') {
    return product.id === 'taqiya' || ['cap', 'snapback', 'trucker'].includes(product.id)
      ? 'He or she wears a traditional Kazakh chapan robe with ram-horn (koshkar muiz) ornament; the only headwear is the product. '
      : 'The product is the only upper garment; a traditional Kazakh headdress and carved ornament show who the hero is. '
  }
  const tone = light.includes(product.id) ? 'deep navy blue' : 'white marble'
  return `He or she wears a traditional Kazakh chapan robe in ${tone} with ram-horn (koshkar muiz) ornament and a traditional Kazakh headdress. `
}

export function statuePrompt(hero: Hero, product: Product) {
  const background = light.includes(product.id) ? 'deep dark graphite' : 'muted sage-grey'
  return (
    'Commercial product photograph for an online shop. The main subject is the real product from image 0: keep its exact shape, real colours and material, ' +
    'it is never made of stone, it is large, sharp, brightly lit, completely inside the frame and clearly separated from everything around it. ' +
    `Behind it as a supporting element is a white marble sculpture of ${hero.look}. ` +
    'The face is distinctly Kazakh, Central Asian, with high cheekbones and almond-shaped eyes; never European or African. It is a stone sculpture, never a living person. ' +
    costume(product) +
    `Modern black sunglasses on the sculpture. The sculpture ${placement(product)}. ` +
    `Plain ${background} studio background, soft side light. No text, no brand logos.`
  )
}
