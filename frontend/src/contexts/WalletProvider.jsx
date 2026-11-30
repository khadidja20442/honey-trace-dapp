import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import { WalletContext } from '../hooks/useWallet.js'
import { createWalletStore } from '../services/walletService.js'

export default function WalletProvider({ children }) {
  const [store] = useState(() => createWalletStore())

  const state = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  )

  useEffect(() => store.start(), [store])

  const value = useMemo(
    () => ({
      ...state,
      connect: store.connect,
      disconnect: store.disconnect,
      refresh: store.refresh,
      changeAccounts: store.changeAccounts,
      switchNetwork: store.switchNetwork,
      clearMessage: store.clearMessage,
      getProvider: store.getProvider,
      getSnapshot: store.getSnapshot,
    }),
    [state, store],
  )

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  )
}