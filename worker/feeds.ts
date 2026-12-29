// Чтение RSS и Atom без библиотек и текст статьи по ссылке
export type Item = { title: string; link: string; summary: string; date: number }

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…' }
const decode = (value: string) =>
  value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, name: string) => {
    if (name[0] !== '#') return entities[name.toLowerCase()] ?? all
    const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1))
    return code <= 0x10ffff ? String.fromCodePoint(code) : all
  })

// убирает разметку, в RSS она часто спрятана в CDATA или закодирована
const plain = (value: string) =>
  decode(decode(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

const tag = (block: string, name: string) => new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block)?.[1] ?? ''

export function parseFeed(xml: string): Item[] {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? []
  return blocks.slice(0, 30).map((block) => ({
    title: plain(tag(block, 'title')),
    link: plain(tag(block, 'link')) || (/<link[^>]*href="([^"]+)"/i.exec(block)?.[1] ?? ''),
    summary: (plain(tag(block, 'content:encoded')) || plain(tag(block, 'description')) || plain(tag(block, 'summary'))).slice(0, 2000),
    date: Date.parse(plain(tag(block, 'pubDate') || tag(block, 'published') || tag(block, 'updated'))) || 0,
  })).filter((item) => item.title && /^https?:\/\//.test(item.link))
}

export async function download(url: string) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; TamgaNews/1.0)' }, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const bytes = await res.arrayBuffer()
  const head = new TextDecoder().decode(bytes.slice(0, 500))
  const charset = /charset=([\w-]+)/i.exec(res.headers.get('content-type') ?? '')?.[1] ?? /encoding=["']([\w-]+)/i.exec(head)?.[1] ?? 'utf-8'
  try {
    return new TextDecoder(charset).decode(bytes)
  } catch {
    return new TextDecoder().decode(bytes)
  }
}

// абзацы страницы; если их почти нет, останется анонс из ленты
export function articleText(html: string) {
  const body = html.slice(0, 400_000).replace(/<(script|style|nav|footer|header|aside)[\s>][\s\S]*?<\/\1>/gi, ' ')
  return (body.match(/<p[\s>][\s\S]*?<\/p>/gi) ?? []).map(plain).filter((p) => p.length > 60).join('\n').slice(0, 5000)
}

// одна и та же новость у двух изданий: заголовки почти из тех же слов
export function sameStory(a: string, b: string) {
  const words = (title: string) => new Set(title.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [])
  const x = words(a)
  const y = words(b)
  const common = [...x].filter((word) => y.has(word)).length
  return common > 0 && common / Math.min(x.size, y.size) >= 0.7
}
