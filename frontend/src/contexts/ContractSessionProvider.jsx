import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useWallet } from '../hooks/useWallet.js'
import { ContractSessionContext } from '../hooks/useContractSession.js'
import { createBlockchainContractService } from '../services/contractService.js'
import { contractService as mockService } from '../services/mockContractService.js'
import { blockchainNetworks, defaultNetwork } from '../config/blockchain.js'
import { ROLES } from '../config/domain.js'

export default function ContractSessionProvider({ children }) {
  const wallet = useWallet()
  const { getSnapshot, getProvider } = wallet
  const [clients] = useState(() => Object.fromEntries(Object.entries(blockchainNetworks).map(([name, config]) => [name, createBlockchainContractService({ ...config, getWallet: () => ({ ...getSnapshot(), provider: getProvider() }) })])))
  const [network, setNetwork] = useState(defaultNetwork)
  const live = clients[network]
  const [mode, setMode] = useState('blockchain')
  const [demoAccount, setDemoAccount] = useState(null)
  const [roleResult, setRoleResult] = useState(null)
  const [manualRevision, setManualRevision] = useState(0)
  const liveRevision = useSyncExternalStore(live.subscribe, live.getSnapshot, live.getSnapshot)
  const mockRevision = useSyncExternalStore(mockService.subscribe, mockService.getSnapshot, mockService.getSnapshot)
  const transaction = useSyncExternalStore(live.subscribeTransaction, live.getTransactionSnapshot, live.getTransactionSnapshot)
  const transactionPending = ['signing', 'pending'].includes(transaction.state)
  const isDemo = mode === 'mock'
  const wrongNetwork = Boolean(wallet.account && (!wallet.chainId || BigInt(wallet.chainId) !== BigInt(live.chainId)))
  const key = `${network}:${wallet.account ?? ''}:${wallet.chainId ?? ''}:${liveRevision}`

  useEffect(() => {
    if (!wallet.account || wrongNetwork || isDemo) return undefined
    let active = true
    live.roles(wallet.account)
      .then((role) => { if (active) setRoleResult({ key, role, error: '' }) })
      .catch((error) => { if (active) setRoleResult({ key, role: ROLES.NONE, error: error.message }) })
    return () => { active = false }
  }, [wallet.account, wrongNetwork, isDemo, live, key])

  const service = useMemo(() => isDemo ? mockService.forAccount(demoAccount) : live, [isDemo, demoAccount, live])
  const accounts = isDemo ? mockService.getDemoAccounts() : []
  const roleLoading = !isDemo && Boolean(wallet.account) && !wrongNetwork && roleResult?.key !== key
  const roleError = !isDemo && roleResult?.key === key ? roleResult.error : ''
  const role = isDemo ? accounts.find((actor) => actor.address === demoAccount)?.role ?? ROLES.NONE : !wrongNetwork && roleResult?.key === key ? roleResult.role : ROLES.NONE
  const value = {
    mode, isDemo, network, networkLabel: blockchainNetworks[network].label, networks: blockchainNetworks, account: isDemo ? demoAccount : wallet.account?.toLowerCase() ?? null,
    role, roleLoading, roleError, accounts, service, transaction, transactionPending,
    wrongNetwork, expectedChainId: live.chainId, contractAddress: live.address,
    writeEnabled: isDemo || Boolean(wallet.account && !wallet.checking && !wallet.pending && !wrongNetwork && !roleLoading && !roleError && !transactionPending),
    revision: (isDemo ? mockRevision : liveRevision) + manualRevision,
    warning: isDemo ? mockService.getWarning() : '',
    setAccount: setDemoAccount,
    setNetwork(next) { if (!transactionPending && Object.hasOwn(clients, next)) setNetwork(next) },
    setMode(next) { if (!transactionPending) setMode(next === 'mock' ? 'mock' : 'blockchain') },
    resetDemo() { mockService.resetDemo(); setDemoAccount(null) },
    refresh() { if (isDemo) setManualRevision((n) => n + 1); else live.refresh() },
  }
  return <ContractSessionContext.Provider value={value}>{children}</ContractSessionContext.Provider>
}
