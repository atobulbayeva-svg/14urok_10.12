// Строка журнала консультанта: что попросила модель и что ответил код
export type FunctionCall = { name: string; args: Record<string, unknown>; count: number; total?: number; error?: string }
