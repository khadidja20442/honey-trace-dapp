import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import { useWallet } from '../hooks/useWallet.js'
import { ContractSessionContext } from '../hooks/useContractSession.js'
import { createBlockchainContractService } from '../services/contractService.js'
import { contractService as mockService } from '../services/mockContractService.js'
import {
  blockchainNetworks,
  defaultNetwork,
} from '../config/blockchain.js'
import { ROLES } from '../config/domain.js'

const NETWORK_KEY = 'honeytrace.selected-network.v1'

function initialNetwork(clients) {
  try {
    const requestedNetwork = new URLSearchParams(
      window.location.search,
    ).get('network')

    if (
      requestedNetwork &&
      Object.hasOwn(clients, requestedNetwork)
    ) {
      return requestedNetwork
    }

    const saved = window.localStorage.getItem(NETWORK_KEY)

    if (saved && Object.hasOwn(clients, saved)) {
      return saved
    }
  } catch {
    // Browser storage is optional.
  }

  return Object.hasOwn(clients, defaultNetwork)
    ? defaultNetwork
    : Object.keys(clients)[0]
}

function sameChain(actual, expected) {
  try {
    return (
      actual != null &&
      BigInt(actual) === BigInt(expected)
    )
  } catch {
    return false
  }
}

export default function ContractSessionProvider({ children }) {
  const wallet = useWallet()
  const { getSnapshot, getProvider } = wallet

  const [clients] = useState(() =>
    Object.fromEntries(
      Object.entries(blockchainNetworks).map(
        ([name, config]) => [
          name,
          createBlockchainContractService({
            ...config,

            getWallet: () => ({
              ...getSnapshot(),
              provider: getProvider(),
            }),
          }),
        ],
      ),
    ),
  )

  const [network, setSelectedNetwork] = useState(() =>
    initialNetwork(clients),
  )

  const [mode, setMode] = useState('blockchain')
  const [demoAccount, setDemoAccount] = useState(null)
  const [roleResults, setRoleResults] = useState(null)
  const [manualRevision, setManualRevision] = useState(0)

  const live = clients[network]
  const networkLabel = blockchainNetworks[network].label

  const liveRevision = useSyncExternalStore(
    live.subscribe,
    live.getSnapshot,
    live.getSnapshot,
  )

  const mockRevision = useSyncExternalStore(
    mockService.subscribe,
    mockService.getSnapshot,
    mockService.getSnapshot,
  )

  const transaction = useSyncExternalStore(
    live.subscribeTransaction,
    live.getTransactionSnapshot,
    live.getTransactionSnapshot,
  )

  const transactionPending = [
    'signing',
    'pending',
  ].includes(transaction.state)

  const isDemo = mode === 'mock'

  const wrongNetwork = Boolean(
    wallet.account &&
    !sameChain(wallet.chainId, live.chainId),
  )

  const accountsKey = wallet.accounts.join(',')

  const key = [
    network,
    wallet.chainId ?? '',
    accountsKey,
    liveRevision,
    manualRevision,
  ].join(':')

  useEffect(() => {
    if (!accountsKey || wrongNetwork || isDemo) {
      return undefined
    }

    const addresses = accountsKey.split(',')
    let active = true

    const message =
      `Could not read the role on ${networkLabel}. ` +
      'Check the RPC connection and contract deployment, then refresh.'

    const timer = window.setTimeout(() => {
      if (!active) return

      active = false

      setRoleResults((previous) => {
        const items =
          previous?.key === key
            ? { ...previous.items }
            : {}

        for (const address of addresses) {
          if (!items[address]) {
            items[address] = {
              role: ROLES.NONE,
              error: message,
            }
          }
        }

        return { key, items }
      })
    }, 15000)

    const requests = addresses.map(async (address) => {
      let result

      try {
        result = {
          role: await live.roles(address),
          error: '',
        }
      } catch (error) {
        result = {
          role: ROLES.NONE,
          error: error.message || message,
        }
      }

      if (!active) return

      setRoleResults((previous) => ({
        key,

        items: {
          ...(previous?.key === key
            ? previous.items
            : {}),

          [address]: result,
        },
      }))
    })

    Promise.all(requests).then(() => {
      window.clearTimeout(timer)
    })

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [
    accountsKey,
    wrongNetwork,
    isDemo,
    live,
    key,
    networkLabel,
  ])

  const walletAccountRoles =
    roleResults?.key === key
      ? roleResults.items
      : {}

  const selectedRole = walletAccountRoles[wallet.account]

  const roleLoading =
    !isDemo &&
    Boolean(wallet.account) &&
    !wrongNetwork &&
    !selectedRole

  const roleError =
    !isDemo && !wrongNetwork
      ? selectedRole?.error || ''
      : ''

  const service = useMemo(
    () =>
      isDemo
        ? mockService.forAccount(demoAccount)
        : live,
    [isDemo, demoAccount, live],
  )

  const accounts = isDemo
    ? mockService.getDemoAccounts()
    : []

  const role = isDemo
    ? accounts.find(
        (actor) => actor.address === demoAccount,
      )?.role ?? ROLES.NONE
    : !wrongNetwork && !roleError
      ? selectedRole?.role ?? ROLES.NONE
      : ROLES.NONE

  const roleStatus = isDemo
    ? 'demo'
    : !wallet.account
      ? 'disconnected'
      : wrongNetwork
        ? 'wrong-network'
        : roleLoading
          ? 'loading'
          : roleError
            ? 'error'
            : role === ROLES.NONE
              ? 'unassigned'
              : 'ready'

  let warning = isDemo
    ? mockService.getWarning()
    : ''

  if (roleStatus === 'wrong-network') {
    warning =
      `The app uses ${networkLabel}. ` +
      'Use Switch wallet network and confirm the request in MetaMask.'
  }

  if (roleStatus === 'unassigned') {
    warning =
      `This wallet is connected to ${networkLabel}, ` +
      'but has no role on this contract. ' +
      'The contract administrator must assign a role to this wallet. ' +
      'Account names in MetaMask do not grant roles.'
  }

  function setNetwork(next) {
    if (
      transactionPending ||
      wallet.pending ||
      wallet.checking ||
      !Object.hasOwn(clients, next)
    ) {
      return
    }

    try {
      window.localStorage.setItem(NETWORK_KEY, next)
    } catch {
      // Keep the current session usable.
    }

    setSelectedNetwork(next)
  }

  function switchWalletNetwork() {
    if (
      isDemo ||
      transactionPending ||
      wallet.pending ||
      wallet.checking
    ) {
      return
    }

    const config = blockchainNetworks[network]

    if (!config.rpcUrl) return

    return wallet.switchNetwork({
      chainId: `0x${BigInt(live.chainId).toString(16)}`,
      chainName: networkLabel,
      rpcUrls: [config.rpcUrl],

      nativeCurrency: {
        name:
          live.chainId === 11155111
            ? 'Sepolia Ether'
            : 'Ether',
        symbol: 'ETH',
        decimals: 18,
      },

      ...(live.chainId === 11155111
        ? {
            blockExplorerUrls: [
              'https://sepolia.etherscan.io',
            ],
          }
        : {}),
    })
  }

  const value = {
    mode,
    isDemo,
    network,
    networkLabel,
    networks: blockchainNetworks,

    account: isDemo
      ? demoAccount
      : wallet.account,

    walletChainId: wallet.chainId,
    walletAccountRoles,
    roleStatus,
    role,
    roleLoading,
    roleError,
    accounts,
    service,
    transaction,
    transactionPending,
    wrongNetwork,

    expectedChainId: live.chainId,
    contractAddress: live.address,

    writeEnabled:
      isDemo ||
      Boolean(
        wallet.account &&
        !wallet.checking &&
        !wallet.pending &&
        !wrongNetwork &&
        !roleLoading &&
        !roleError &&
        !transactionPending,
      ),

    revision:
      (isDemo ? mockRevision : liveRevision) +
      manualRevision,

    warning,
    setAccount: setDemoAccount,
    setNetwork,
    switchWalletNetwork,

    setMode(next) {
      if (!transactionPending && !wallet.pending) {
        setMode(
          next === 'mock'
            ? 'mock'
            : 'blockchain',
        )
      }
    },

    resetDemo() {
      mockService.resetDemo()
      setDemoAccount(null)
    },

    refresh() {
      setManualRevision((n) => n + 1)

      if (!isDemo) {
        live.refresh()
      }
    },
  }

  return (
    <ContractSessionContext.Provider value={value}>
      {children}
    </ContractSessionContext.Provider>
  )
}