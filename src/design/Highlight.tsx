import type { ReactNode } from 'react'

export function Highlight({ children }: { children: ReactNode }) {
  return (
    <mark className="bg-transparent box-decoration-clone px-1 text-inherit [background-image:linear-gradient(transparent_45%,var(--color-highlight)_45%_90%,transparent_90%)]">
      {children}
    </mark>
  )
}
