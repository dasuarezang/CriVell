import type { ReactNode } from 'react'

export function PostIt({ children }: { children: ReactNode }) {
  return (
    <aside className="-rotate-2 bg-highlight p-4 pb-6 font-hand text-2xl leading-tight shadow-sheet [clip-path:polygon(-20%_-20%,120%_-20%,120%_calc(100%-22px),calc(100%-22px)_120%,-20%_120%)]">
      {children}
    </aside>
  )
}
