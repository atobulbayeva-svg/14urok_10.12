export type Category = 'Одежда' | 'Посуда' | 'Канцелярия' | 'Аксессуары'

export type Product = {
  id: string
  title: string
  description: string
  category: Category
  price: number
  color: string
}

// Примерный ассортимент: названия и цены нужно заменить на настоящие
export const products: Product[] = [
  { id: 'tshirt', title: 'Футболка с логотипом', description: 'Хлопок, печать на груди или спине', category: 'Одежда', price: 4500, color: '#e4ecff' },
  { id: 'hoodie', title: 'Худи с вышивкой', description: 'Плотный футер, вышивка логотипа', category: 'Одежда', price: 12900, color: '#ece8ff' },
  { id: 'cap', title: 'Кепка', description: 'Регулируемый размер, вышивка спереди', category: 'Одежда', price: 3200, color: '#fee2e2' },
  { id: 'mug', title: 'Керамическая кружка', description: '330 мл, стойкая печать', category: 'Посуда', price: 2500, color: '#fef3c7' },
  { id: 'bottle', title: 'Термобутылка', description: '500 мл, гравировка логотипа', category: 'Посуда', price: 6800, color: '#d1fae5' },
  { id: 'notebook', title: 'Блокнот A5', description: 'Твёрдая обложка, тиснение', category: 'Канцелярия', price: 2900, color: '#fde68a' },
  { id: 'pen', title: 'Металлическая ручка', description: 'Лазерная гравировка', category: 'Канцелярия', price: 900, color: '#e5e7eb' },
  { id: 'bag', title: 'Сумка-шоппер', description: 'Плотный хлопок, шелкография', category: 'Аксессуары', price: 3500, color: '#fce7f3' },
  { id: 'powerbank', title: 'Внешний аккумулятор', description: '10 000 мА·ч, УФ-печать', category: 'Аксессуары', price: 9500, color: '#cffafe' },
]
