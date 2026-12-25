import type { ReactNode } from 'react'

const body = { fill: '#fff', stroke: '#1c1b22', strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const line = { ...body, fill: 'none' } as const
const dark = { ...body, fill: '#1c1b22' } as const

function Logo({ x, y, r = 13 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="var(--accent)" />
      <path d={`M0 ${-r * 0.55} L${r * 0.16} ${-r * 0.16} L${r * 0.55} 0 L${r * 0.16} ${r * 0.16} L0 ${r * 0.55} L${-r * 0.16} ${r * 0.16} L${-r * 0.55} 0 L${-r * 0.16} ${-r * 0.16}Z`} fill="#fff" />
    </g>
  )
}

const art: Record<string, ReactNode> = {
  tshirt: (
    <>
      <path {...body} d="M62 34 L84 26 Q100 40 116 26 L138 34 L166 60 L148 80 L136 70 V140 H64 V70 L52 80 L34 60Z" />
      <Logo x={100} y={80} />
    </>
  ),
  hoodie: (
    <>
      <path {...body} d="M68 44 Q72 14 100 14 Q128 14 132 44 L152 56 L170 122 L146 128 L136 92 V142 H64 V92 L54 128 L30 122 L48 56Z" />
      <path {...line} d="M76 42 Q100 70 124 42 M92 58 V78 M108 58 V78 M76 142 L84 114 H116 L124 142" />
      <Logo x={100} y={96} r={11} />
    </>
  ),
  cap: (
    <>
      <path {...body} d="M50 104 Q48 46 104 46 Q154 46 154 104Z" />
      <path {...dark} d="M50 104 H154 Q190 106 186 120 Q150 112 50 116Z" />
      <path {...line} d="M104 46 V40" />
      <Logo x={104} y={78} r={15} />
    </>
  ),
  mug: (
    <>
      <path {...line} strokeWidth={9} d="M132 64 H144 Q164 66 162 88 Q160 110 132 112" />
      <path {...body} d="M56 44 H134 V122 Q134 138 118 138 H72 Q56 138 56 122Z" />
      <Logo x={95} y={92} r={18} />
    </>
  ),
  bottle: (
    <>
      <rect {...dark} x="86" y="12" width="28" height="22" rx="5" />
      <path {...body} d="M88 34 H112 Q128 46 128 62 V134 Q128 144 118 144 H82 Q72 144 72 134 V62 Q72 46 88 34Z" />
      <Logo x={100} y={94} r={16} />
    </>
  ),
  notebook: (
    <>
      <rect {...body} x="60" y="22" width="86" height="118" rx="8" />
      <rect {...dark} x="60" y="22" width="14" height="118" rx="4" />
      <path {...line} d="M128 22 V140" />
      <Logo x={101} y={72} r={16} />
    </>
  ),
  pen: (
    <g transform="rotate(42 100 80)">
      <path {...body} d="M90 26 H110 V118 L100 144 L90 118Z" />
      <rect {...dark} x="90" y="14" width="20" height="26" rx="5" />
      <path {...line} d="M110 26 H118 V70" />
      <Logo x={100} y={82} r={8} />
    </g>
  ),
  bag: (
    <>
      <path {...line} strokeWidth={6} d="M76 62 Q76 20 100 20 Q124 20 124 62" />
      <path {...body} d="M52 58 H148 L156 142 H44Z" />
      <Logo x={100} y={100} r={20} />
    </>
  ),
  powerbank: (
    <>
      <path {...line} d="M128 38 Q166 20 166 64 V92" />
      <rect {...body} x="68" y="24" width="64" height="116" rx="14" />
      <path {...line} d="M86 122 h4 M98 122 h4 M110 122 h4" />
      <Logo x={100} y={72} r={17} />
    </>
  ),
}

export function ProductArt({ id }: { id: string }) {
  return (
    <svg className="art" viewBox="0 0 200 160" aria-hidden="true">
      <ellipse cx="100" cy="150" rx="58" ry="5" fill="#1c1b22" opacity="0.1" />
      {art[id]}
    </svg>
  )
}
