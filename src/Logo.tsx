// Знак Tamga: чаша на стержне с кольцом, «высеченная» в камне
export const tamgaPath = 'M88 58Q90 94 119 94Q148 94 150 58M119 94V114M119 114a26 26 0 1 0 0.01 0Z'

export function StoneMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="18 20 202 186" aria-hidden="true">
      <path d="M36 40L130 22L206 46L218 128L188 196L92 204L28 166L20 94Z" fill="#8c857b" />
      <path d="M50 60L72 54M168 172L188 160M46 150L58 162M176 54L190 68" stroke="#6e675e" strokeWidth="3" strokeLinecap="round" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={tamgaPath} stroke="#4a453f" strokeWidth="15" />
        <path d={tamgaPath} stroke="#f1e8d5" strokeWidth="6" />
      </g>
    </svg>
  )
}
