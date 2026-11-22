import { useMemo, useState, useSyncExternalStore } from 'react'
import { contractService } from '../services/contractService.js'
import { MockSessionContext } from '../hooks/useMockSession.js'
import { ROLES } from '../config/domain.js'

export default function MockSessionProvider({ children }) {
  const [account, setAccount] = useState(null)
  const revision = useSyncExternalStore(contractService.subscribe, contractService.getSnapshot, contractService.getSnapshot)
  const service = useMemo(() => contractService.forAccount(account), [account])
  const value = useMemo(() => {
    const accounts = contractService.getDemoAccounts()
    return { account, setAccount, service, revision, accounts, role: accounts.find((actor) => actor.address === account)?.role ?? ROLES.NONE, warning: contractService.getWarning(), resetDemo: () => { contractService.resetDemo(); setAccount(null) } }
  }, [account, revision, service])
  return <MockSessionContext.Provider value={value}>{children}</MockSessionContext.Provider>
}
