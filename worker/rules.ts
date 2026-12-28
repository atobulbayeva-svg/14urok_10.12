// Файлы, которые хозяин правит сам: по одной записи на строке
import questionsFile from '../check-questions.txt?raw'
import rulesFile from '../common-rules.txt?raw'

const lines = (file: string) => file.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))

export const questions = lines(questionsFile)
export const rules = lines(rulesFile).join(' ')
