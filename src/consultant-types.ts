// Черновик заказа: цены и сумму посчитал код по каталогу
export type Draft = { items: { title: string; price: number; quantity: number; sum: number }[]; total: number }

// Строка журнала консультанта: что попросила модель и что ответил код
export type FunctionCall = { name: string; args: Record<string, unknown>; count: number; total?: number; error?: string }
