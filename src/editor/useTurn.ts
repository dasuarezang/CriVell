import { useEffect, useRef } from 'react'

/** Pasa la hoja cuando cambia de plantilla o de estilo, si el sistema admite movimiento. */
export function useTurn<T extends Element>(key: string) {
  const ref = useRef<T>(null)
  const shown = useRef(key)

  useEffect(() => {
    if (shown.current === key) return
    shown.current = key
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    ref.current?.animate?.(
      [
        { transform: 'perspective(1400px) rotateY(-24deg)', opacity: 0.35 },
        { transform: 'perspective(1400px) rotateY(0deg)', opacity: 1 },
      ],
      { duration: 360, easing: 'ease-out' },
    )
  }, [key])

  return ref
}
