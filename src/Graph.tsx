import type { ReactNode } from 'react'

// Граф из прямоугольников и стрелок; на стрелке написано, что изменилось
export const Arrow = ({ children }: { children?: ReactNode }) => (
  <div className="flex flex-col items-center gap-1 py-1 text-center">
    <span aria-hidden className="h-4 w-px bg-foreground/40" />
    {children && <div className="max-w-full rounded-md border border-dashed px-2 py-1 text-xs break-words">{children}</div>}
    <span aria-hidden className="-mt-1 text-sm leading-none text-foreground/60">▼</span>
  </div>
)

export const Node = ({ title, children }: { title?: ReactNode; children?: ReactNode }) => (
  <div className="flex w-full flex-col gap-2 rounded-xl border bg-card p-3 text-sm break-words">
    {title && <strong>{title}</strong>}
    {children}
  </div>
)

export type GraphBranch = { title: ReactNode; steps: { key: string; edge?: ReactNode; node: ReactNode }[] }

// Две ветки рядом, на телефоне тоже: так видно, что они растут из одного места
export const Branches = ({ branches }: { branches: GraphBranch[] }) => (
  <div className="grid grid-cols-2 items-start gap-3 border-t border-foreground/40 pt-1">
    {branches.map((branch, i) => (
      <div key={i} className="flex min-w-0 flex-col items-center">
        <p className="text-center text-sm font-semibold">{branch.title}</p>
        {branch.steps.map((step) => (
          <div key={step.key} className="flex w-full min-w-0 flex-col items-center">
            <Arrow>{step.edge}</Arrow>
            {step.node}
          </div>
        ))}
      </div>
    ))}
  </div>
)
