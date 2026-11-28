import type { ReactNode } from 'react'

export function Sheet({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section
      aria-label={label}
      className="paper relative mx-auto aspect-[210/297] w-full max-w-md rounded-xs p-[8%] shadow-sheet"
    >
      {children}
    </section>
  )
}
