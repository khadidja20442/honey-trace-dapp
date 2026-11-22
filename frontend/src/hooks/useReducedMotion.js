import { useSyncExternalStore } from 'react'

const query = '(prefers-reduced-motion: reduce)'
function subscribe(listener) {
  const media = window.matchMedia(query)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
function getSnapshot() { return window.matchMedia(query).matches }

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, getSnapshot, () => true)
}
