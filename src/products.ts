export type Category = 'Национальные сувениры' | 'Одежда' | 'Посуда' | 'Канцелярия' | 'Аксессуары' | 'Гаджеты'

export type Credit = { author: string; license: string; licenseUrl: string; source: string }

export type Product = {
  id: string
  title: string
  description: string
  category: Category
  price: number
  photo: string
  fit?: 'contain'
  credit?: Credit
}

// Фото для примера: Unsplash (лицензия Unsplash) и Wikimedia Commons (указаны в credit)
export const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=700&h=700&fit=crop&crop=faces,center&q=75&auto=format`
const commons = (path: string) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}`

const bySa4 = { license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' }
const bySa3 = { license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/' }
const publicDomain = { license: 'общественное достояние', licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/' }
const file = (name: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}`

// Опт: от стольки штук одного товара на эту позицию действует скидка
export const WHOLESALE_FROM = 10
export const WHOLESALE_PERCENT = 10
export const lineSum = (price: number, quantity: number) =>
  quantity >= WHOLESALE_FROM ? Math.round((price * quantity * (100 - WHOLESALE_PERCENT)) / 100) : price * quantity

// Меньшие заказы не берём: настройка нанесения логотипа не окупается. Сумма считается после скидки
export const MIN_ORDER = 10_000

// Примерный ассортимент: названия и цены нужно заменить на настоящие
export const products: Product[] = [
  { id: 'togyz', title: 'Тогыз кумалак', description: 'Подарочный игровой набор с вашим знаком', category: 'Национальные сувениры', price: 21000, photo: 'https://upload.wikimedia.org/wikipedia/commons/1/17/Togyzkumalak.jpg',
    credit: { author: 'Erasyl Balkybek', ...publicDomain, source: file('Togyzkumalak.jpg') } },
  { id: 'dombra', title: 'Домбра подарочная', description: 'Декоративная, с гравировкой логотипа', category: 'Национальные сувениры', price: 24000, fit: 'contain', photo: commons('c/c6/Kazakh_Dombra2.png/500px-Kazakh_Dombra2.png'),
    credit: { author: 'Mizu basyo', ...bySa3, source: file('Kazakh_Dombra2.png') } },
  { id: 'taqiya', title: 'Тюбетейка с вышивкой', description: 'Национальный орнамент и ваш знак', category: 'Национальные сувениры', price: 5500, photo: commons('8/88/Tajik_Tubeteika-1.jpg/500px-Tajik_Tubeteika-1.jpg'),
    credit: { author: 'Eugene Zelenko', ...bySa4, source: file('Tajik_Tubeteika-1.jpg') } },
  { id: 'piala', title: 'Пиала с орнаментом', description: 'Керамика в подарочной коробке', category: 'Национальные сувениры', price: 11900, photo: commons('c/cf/%D0%90%D1%81%D1%82%D0%B0%D0%BD%D0%B0%2C_%D0%BD%D0%B0%D1%86%D0%BC%D1%83%D0%B7%D0%B5%D0%B9%2C_%D0%BF%D0%B8%D0%B0%D0%BB%D0%B0_%281%29.jpg/500px-%D0%90%D1%81%D1%82%D0%B0%D0%BD%D0%B0%2C_%D0%BD%D0%B0%D1%86%D0%BC%D1%83%D0%B7%D0%B5%D0%B9%2C_%D0%BF%D0%B8%D0%B0%D0%BB%D0%B0_%281%29.jpg'),
    credit: { author: 'Nikolai Bulykin', ...bySa4, source: file('Астана,_нацмузей,_пиала_(1).jpg') } },
  { id: 'handmade', title: 'Сувенир ручной работы', description: 'Настольный подарок в национальном стиле', category: 'Национальные сувениры', price: 8900, photo: commons('0/0c/%D0%9A%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D0%BA%D0%B8%D0%B9_%D1%81%D1%83%D0%B2%D0%B5%D0%BD%D0%B8%D1%80_%D1%80%D1%83%D1%87%D0%BD%D0%BE%D0%B9_%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D1%8B.jpg/500px-%D0%9A%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D0%BA%D0%B8%D0%B9_%D1%81%D1%83%D0%B2%D0%B5%D0%BD%D0%B8%D1%80_%D1%80%D1%83%D1%87%D0%BD%D0%BE%D0%B9_%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D1%8B.jpg'),
    credit: { author: 'Машка кашка', ...bySa4, source: file('Казахский_сувенир_ручной_работы.jpg') } },
  { id: 'tshirt', title: 'Футболка с логотипом', description: 'Хлопок, печать на груди или спине', category: 'Одежда', price: 4500, photo: unsplash('1581655353564-df123a1eb820') },
  { id: 'sweatshirt', title: 'Свитшот', description: 'Мягкий футер, печать или вышивка', category: 'Одежда', price: 9900, photo: unsplash('1598273542724-f8d6723b0ed9') },
  { id: 'hoodie', title: 'Худи с вышивкой', description: 'Плотный футер, вышивка логотипа', category: 'Одежда', price: 12900, photo: unsplash('1685354218056-cb10c98b8c88') },
  { id: 'cap', title: 'Кепка', description: 'Регулируемый размер, вышивка спереди', category: 'Одежда', price: 3200, photo: unsplash('1521369909029-2afed882baee') },
  { id: 'snapback', title: 'Кепка-снепбэк', description: 'Прямой козырёк, объёмная вышивка', category: 'Одежда', price: 3900, photo: unsplash('1737666636073-f15d9762cf83') },
  { id: 'trucker', title: 'Кепка-тракер', description: 'Сетка сзади, печать или нашивка спереди', category: 'Одежда', price: 3400, photo: unsplash('1678721938524-1a3ee398de2a') },
  { id: 'mug', title: 'Керамическая кружка', description: '330 мл, стойкая печать', category: 'Посуда', price: 2500, photo: unsplash('1650959858546-d09833d5317b') },
  { id: 'bottle', title: 'Термобутылка', description: '500 мл, гравировка логотипа', category: 'Посуда', price: 6800, photo: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=700&h=700&fit=fill&fill=blur&q=75&auto=format' },
  { id: 'notebook', title: 'Блокнот', description: 'Плотная бумага, тиснение на обложке', category: 'Канцелярия', price: 2900, photo: unsplash('1760720962384-e470ee773c1f') },
  { id: 'pen', title: 'Металлическая ручка', description: 'Лазерная гравировка', category: 'Канцелярия', price: 900, photo: unsplash('1546493918-8bcb44f37c8e') },
  { id: 'headphones', title: 'Беспроводные наушники', description: 'Печать логотипа на чашах', category: 'Гаджеты', price: 19900, photo: unsplash('1618366712010-f4ae9c647dcb') },
  { id: 'powerbank', title: 'Пауэрбанк', description: '10 000 мА·ч, УФ-печать', category: 'Гаджеты', price: 9500, photo: unsplash('1760708825913-65a50b3dc39b') },
  { id: 'bodybag', title: 'Боди-бэг', description: 'Носится через плечо, нашивка с логотипом', category: 'Аксессуары', price: 7900, photo: unsplash('1602064493605-8c715aa4deeb') },
  { id: 'sling', title: 'Сумка через плечо', description: 'Компактная, с карманами на молнии', category: 'Аксессуары', price: 6500, photo: unsplash('1794843620165-04dd6c3be5bf') },
  { id: 'speaker', title: 'Портативная колонка', description: 'Беспроводная, гравировка на корпусе', category: 'Гаджеты', price: 8900, photo: unsplash('1582978571763-2d039e56f0c3') },
  { id: 'charger', title: 'Беспроводная зарядка', description: 'Настольная, УФ-печать логотипа', category: 'Гаджеты', price: 6900, photo: unsplash('1591290619618-904f6dd935e3') },
  { id: 'band', title: 'Фитнес-браслет', description: 'Шаги, пульс и уведомления', category: 'Гаджеты', price: 12900, photo: unsplash('1575311373937-040b8e1fd5b6') },
  { id: 'bag', title: 'Сумка-шоппер', description: 'Плотный хлопок, шелкография', category: 'Аксессуары', price: 3500, photo: unsplash('1574365569389-a10d488ca3fb') },
]
