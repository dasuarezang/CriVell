import { useSyncExternalStore } from 'react'

// la pregunta va en la dirección (#contact): así el botón atrás del navegador no se sale de la web
const read = () => window.location.hash.slice(1)

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('hashchange', listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('hashchange', listener)
    window.removeEventListener('popstate', listener)
  }
}

export function go(screen: string) {
  if (screen === read()) return
  window.history.pushState(null, '', `#${screen}`)
  notify()
}

/** Cambia de pregunta sin dejar rastro en el historial. */
export function replace(screen: string) {
  window.history.replaceState(null, '', `#${screen}`)
  notify()
}

export const useRoute = () => useSyncExternalStore(subscribe, read)
