import { createContext, useContext } from 'react'

export const ContractSessionContext = createContext(null)
export function useContractSession() {
  const context = useContext(ContractSessionContext)
  if (!context) throw new Error('The workspace must be inside ContractSessionProvider.')
  return context
}
