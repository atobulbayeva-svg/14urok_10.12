import type { ReactNode } from 'react'
import { tamgaPath } from './Logo.tsx'

const body = { fill: '#fff', stroke: '#2b2926', strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const line = { ...body, fill: 'none' } as const
const dark = { ...body, fill: '#2b2926' } as const

function Logo({ x, y, r = 13 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="var(--accent)" />
      <path d={tamgaPath} transform={`scale(${(r * 1.4) / 108}) translate(-119 -112)`} fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" />
    </g>
  )
}

const art: Record<string, ReactNode> = {
  taqiya: (
    <>
      <path {...body} d="M46 112 Q48 46 100 38 Q152 46 154 112 Q100 128 46 112Z" />
      <path {...line} d="M48 92 Q100 108 152 92 M100 38 V30" />
      <path {...line} d="M58 103 l7 -6 l7 8 l7 -6 l7 8 l7 -6 l7 7 l7 -7 l7 6 l7 -8 l7 6 l7 -8 l7 6" strokeWidth={2} />
      <Logo x={100} y={70} r={15} />
    </>
  ),
  yurt: (
    <>
      <path {...body} d="M42 78 Q56 46 88 34 H112 Q144 46 158 78Z" />
      <path {...body} d="M46 78 H154 V138 H46Z" />
      <path {...dark} d="M90 34 Q100 20 110 34Z" />
      <path {...line} d="M46 92 H154 M72 46 L62 78 M128 46 L138 78 M56 92 l10 14 l10 -14 M124 92 l10 14 l10 -14" />
      <path {...dark} d="M86 138 V108 Q100 98 114 108 V138Z" />
      <Logo x={100} y={62} r={12} />
    </>
  ),
  dombra: (
    <g transform="rotate(38 100 80)">
      <rect {...dark} x="94" y="6" width="12" height="80" rx="3" />
      <path {...body} d="M100 70 C128 84 136 108 130 126 C124 146 108 150 100 150 C92 150 76 146 70 126 C64 108 72 84 100 70Z" />
      <path {...line} d="M97 14 V132 M103 14 V132 M88 132 H112" strokeWidth={1.5} />
      <Logo x={100} y={108} r={13} />
    </g>
  ),
  piala: (
    <>
      <path {...body} d="M34 70 H118 Q114 116 90 122 H62 Q38 116 34 70Z" />
      <path {...body} d="M104 96 H176 Q172 132 154 136 H126 Q108 132 104 96Z" />
      <path {...line} d="M38 84 H114 M64 122 V130 H88 V122" />
      <Logo x={76} y={101} r={11} />
      <Logo x={140} y={116} r={9} />
    </>
  ),
  felt: (
    <>
      <rect {...body} x="42" y="36" width="116" height="100" rx="10" />
      <path {...line} d="M42 46 L100 84 L158 46" />
      <path {...line} d="M52 122 q8 -12 16 0 q8 12 16 0 q8 -12 16 0 q8 12 16 0 q8 -12 16 0 q8 12 16 0" />
      <Logo x={100} y={84} r={14} />
    </>
  ),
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
      <ellipse cx="100" cy="150" rx="58" ry="5" fill="#2b2926" opacity="0.1" />
      {art[id]}
    </svg>
  )
}
