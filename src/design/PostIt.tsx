import type { ReactNode } from 'react'

export function PostIt({ children }: { children: ReactNode }) {
  return (
    <aside className="-rotate-2 bg-highlight p-4 pb-6 font-hand text-2xl leading-tight shadow-[2px_4px_8px_-3px_rgb(74_55_26/0.45)]">
      {children}
    </aside>
  )
}
