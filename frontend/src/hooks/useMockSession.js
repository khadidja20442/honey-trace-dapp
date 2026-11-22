import { createContext, useContext } from 'react'

export const MockSessionContext = createContext(null)
export function useMockSession() {
  const context = useContext(MockSessionContext)
  if (!context) throw new Error('The mock workspace must be inside MockSessionProvider.')
  return context
}
