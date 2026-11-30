// Wallet permissions only. No transaction signing or private keys here.

const EMPTY = Object.freeze({
  available: false,
  accounts: Object.freeze([]),
  account: null,
  chainId: null,
  checking: false,
  pending: false,
  error: '',
  notice: '',
})

const ADDRESS = /^0x[\da-f]{40}$/i

export function normalizeChainId(value) {
  if (
    typeof value !== 'string' ||
    !/^0x[\da-f]+$/i.test(value) ||
    value.length > 66
  ) {
    throw new Error('MetaMask returned an invalid chain ID.')
  }

  return `0x${BigInt(value).toString(16)}`
}

export function networkLabel(chainId) {
  if (!chainId) return 'Network unavailable'

  const id = BigInt(chainId).toString()

  const labels = {
    '1': 'Ethereum',
    '11155111': 'Sepolia',
    '31337': 'Local network',
    '1337': 'Local network',
  }

  return `${labels[id] ?? 'Network'} · ID ${id}`
}

function accountList(value) {
  if (
    !Array.isArray(value) ||
    !value.every(
      (account) =>
        typeof account === 'string' &&
        ADDRESS.test(account),
    )
  ) {
    throw new Error('MetaMask returned invalid account data.')
  }

  return Object.freeze([
    ...new Set(value.map((account) => account.toLowerCase())),
  ])
}

const errorCode = (error) =>
  Number(error?.code ?? error?.data?.originalError?.code)

export function walletErrorMessage(error) {
  const code = errorCode(error)

  if (code === 4001) {
    return 'Wallet request cancelled. You can try again when ready.'
  }

  if (code === -32002) {
    return 'A MetaMask request is already open. Complete or cancel it in the extension.'
  }

  if (code === 4100) {
    return 'Wallet permission is missing. Use Manage connected accounts.'
  }

  if (code === 4900 || code === 4901) {
    return 'MetaMask cannot reach its network. Check the extension and retry status.'
  }

  if (code === -32601 || code === 4200) {
    return 'This request is unsupported. Manage the site accounts or network in MetaMask.'
  }

  return 'MetaMask could not complete the request. Check the extension and try again.'
}

export function createWalletStore({
  targetWindow =
    typeof window === 'undefined' ? null : window,
} = {}) {
  let state = EMPTY
  let provider = null
  let active = false
  let operation = 0
  let generation = 0
  let accountsEpoch = 0
  let chainEpoch = 0
  let removeProviderListeners = () => {}

  const subscribers = new Set()

  function patch(values) {
    state = Object.freeze({ ...state, ...values })

    for (const listener of subscribers) {
      listener()
    }
  }

  const current = (op, gen) =>
    active &&
    op === operation &&
    gen === generation

  function applyAccounts(raw) {
    const accounts = accountList(raw)

    // This is the site's account, not the account displayed in the extension UI.
    patch({ accounts, account: accounts[0] ?? null })
  }

  function report(error) {
    patch({
      error: walletErrorMessage(error),

      ...([4100, 4900, 4901].includes(errorCode(error))
        ? {
            accounts: EMPTY.accounts,
            account: null,
            chainId: null,
          }
        : {}),
    })
  }

  async function readConnection(selected, op, gen) {
    const a = accountsEpoch
    const c = chainEpoch

    const [accounts, chain] = await Promise.allSettled([
      Promise.resolve().then(() =>
        selected.request({ method: 'eth_accounts' }),
      ),

      Promise.resolve().then(() =>
        selected.request({ method: 'eth_chainId' }),
      ),
    ])

    if (!current(op, gen)) return

    try {
      if (
        accounts.status === 'fulfilled' &&
        a === accountsEpoch
      ) {
        applyAccounts(accounts.value)
      } else if (
        accounts.status === 'rejected' &&
        a === accountsEpoch
      ) {
        patch({
          accounts: EMPTY.accounts,
          account: null,
        })

        report(accounts.reason)
      }

      if (
        chain.status === 'fulfilled' &&
        c === chainEpoch
      ) {
        patch({
          chainId: normalizeChainId(chain.value),
        })
      } else if (
        chain.status === 'rejected' &&
        c === chainEpoch
      ) {
        patch({
          chainId: null,
          error:
            'The wallet network could not be read. Use Retry status.',
        })
      }
    } catch {
      patch({
        accounts: EMPTY.accounts,
        account: null,
        chainId: null,
        error:
          'MetaMask returned unexpected connection data. Retry status.',
      })
    }
  }

  async function refresh() {
    if (!active || !provider || state.pending) return

    const selected = provider
    const op = ++operation
    const gen = generation

    patch({
      checking: true,
      error: '',
      notice: '',
    })

    try {
      await readConnection(selected, op, gen)
    } finally {
      if (current(op, gen)) {
        patch({ checking: false })
      }
    }
  }

  function selectProvider(candidate) {
    if (
      !active ||
      !candidate?.request ||
      provider === candidate ||
      state.pending ||
      state.account
    ) {
      return
    }

    removeProviderListeners()
    provider = candidate

    generation++
    operation++
    accountsEpoch++
    chainEpoch++

    patch({
      available: true,
      accounts: EMPTY.accounts,
      account: null,
      chainId: null,
      error: '',
      notice: '',
    })

    const handlers = {
      accountsChanged(accounts) {
        accountsEpoch++

        try {
          applyAccounts(accounts)

          patch({
            error: '',
            notice: accounts.length
              ? ''
              : 'Wallet access removed.',
          })
        } catch {
          patch({
            accounts: EMPTY.accounts,
            account: null,
            error: 'MetaMask returned invalid account data.',
          })
        }
      },

      chainChanged(chainId) {
        chainEpoch++

        try {
          patch({
            chainId: normalizeChainId(chainId),
            error: '',
            notice: '',
          })
        } catch {
          patch({
            chainId: null,
            error: 'MetaMask returned an invalid chain ID.',
          })
        }
      },

      disconnect() {
        operation++
        accountsEpoch++
        chainEpoch++

        patch({
          accounts: EMPTY.accounts,
          account: null,
          chainId: null,
          pending: false,
          checking: false,
          error:
            'MetaMask disconnected from its network. Check the extension and retry status.',
        })
      },

      connect() {
        void refresh()
      },
    }

    for (const [event, handler] of Object.entries(handlers)) {
      candidate.on?.(event, handler)
    }

    removeProviderListeners = () => {
      for (const [event, handler] of Object.entries(handlers)) {
        candidate.removeListener?.(event, handler)
      }
    }

    void refresh()
  }

  function findProvider() {
    if (provider) return

    const injected = targetWindow?.ethereum

    const candidates = Array.isArray(injected?.providers)
      ? injected.providers
      : [injected]

    selectProvider(
      candidates.find(
        (item) =>
          typeof item?.request === 'function' &&
          item.isMetaMask === true,
      ),
    )
  }

  async function connect() {
    if (!active || state.pending || state.checking) return

    findProvider()

    if (!provider) {
      patch({
        error:
          'MetaMask was not detected in this browser. Install it, then reload.',
      })

      return
    }

    const selected = provider
    const op = ++operation
    const gen = generation
    const a = accountsEpoch

    patch({
      pending: true,
      checking: false,
      error: '',
      notice: '',
    })

    try {
      const accounts = await selected.request({
        method: 'eth_requestAccounts',
      })

      if (!current(op, gen)) return

      if (a === accountsEpoch) {
        applyAccounts(accounts)
      }

      if (!state.account) {
        patch({
          notice:
            'No account was shared. Select an account in MetaMask to connect.',
        })

        return
      }

      const c = chainEpoch

      try {
        const chainId = normalizeChainId(
          await selected.request({
            method: 'eth_chainId',
          }),
        )

        if (current(op, gen) && c === chainEpoch) {
          patch({ chainId })
        }
      } catch {
        if (current(op, gen)) {
          patch({
            chainId: null,
            error:
              'Wallet connected, but its network could not be read. Use Retry status.',
          })
        }
      }
    } catch (error) {
      if (current(op, gen)) {
        report(error)
      }
    } finally {
      if (current(op, gen)) {
        patch({ pending: false })
      }
    }
  }

  async function changeAccounts() {
    if (
      !active ||
      !provider ||
      state.pending ||
      state.checking
    ) {
      return
    }

    const selected = provider
    const op = ++operation
    const gen = generation

    patch({
      pending: true,
      error: '',
      notice: '',
    })

    try {
      await selected.request({
        method: 'wallet_requestPermissions',
        params: [{ eth_accounts: {} }],
      })

      if (!current(op, gen)) return

      await readConnection(selected, op, gen)

      if (current(op, gen) && !state.error) {
        patch({
          notice:
            'Connected accounts updated. HoneyTrace now uses the account reported by MetaMask.',
        })
      }
    } catch (error) {
      if (current(op, gen)) {
        patch({
          error: walletErrorMessage(error),
        })
      }
    } finally {
      if (current(op, gen)) {
        patch({ pending: false })
      }
    }
  }

  async function switchNetwork(configuration) {
    if (
      !active ||
      !provider ||
      state.pending ||
      state.checking
    ) {
      return
    }

    let chainId

    try {
      chainId = normalizeChainId(configuration?.chainId)
    } catch {
      patch({
        error:
          'The requested network configuration is invalid.',
      })

      return
    }

    const selected = provider
    const op = ++operation
    const gen = generation

    patch({
      pending: true,
      error: '',
      notice: '',
    })

    try {
      try {
        await selected.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId }],
        })
      } catch (error) {
        if (!current(op, gen)) return

        if (errorCode(error) !== 4902) {
          throw error
        }

        if (
          !configuration.chainName ||
          !configuration.rpcUrls?.length
        ) {
          throw new Error('Missing network details.')
        }

        await selected.request({
          method: 'wallet_addEthereumChain',
          params: [configuration],
        })

        if (!current(op, gen)) return

        await selected.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId }],
        })
      }

      if (!current(op, gen)) return

      await readConnection(selected, op, gen)

      if (
        current(op, gen) &&
        state.chainId === chainId &&
        !state.error
      ) {
        patch({
          notice:
            `Wallet network updated: ${networkLabel(chainId)}.`,
        })
      }
    } catch (error) {
      if (current(op, gen)) {
        patch({
          error: walletErrorMessage(error),
        })
      }
    } finally {
      if (current(op, gen)) {
        patch({ pending: false })
      }
    }
  }

  async function disconnect() {
    if (
      !active ||
      !provider ||
      !state.account ||
      state.pending ||
      state.checking
    ) {
      return
    }

    const selected = provider
    const op = ++operation
    const gen = generation

    patch({
      pending: true,
      error: '',
      notice: '',
    })

    try {
      await selected.request({
        method: 'wallet_revokePermissions',
        params: [{ eth_accounts: {} }],
      })

      if (current(op, gen)) {
        accountsEpoch++

        patch({
          accounts: EMPTY.accounts,
          account: null,
          chainId: null,
          notice:
            'Wallet disconnected. Account permission was removed for this site.',
        })
      }
    } catch (error) {
      if (current(op, gen)) {
        patch({
          error: [-32601, 4200].includes(errorCode(error))
            ? 'This extension cannot disconnect here. Remove this site from MetaMask Permissions instead.'
            : 'Wallet permission could not be removed. Check MetaMask Permissions and try again.',
        })
      }
    } finally {
      if (current(op, gen)) {
        patch({ pending: false })
      }
    }
  }

  function start() {
    if (active) return () => {}

    active = true

    patch(EMPTY)

    function announced(event) {
      if (event?.detail?.info?.rdns === 'io.metamask') {
        selectProvider(event.detail.provider)
      }
    }

    function initialized() {
      findProvider()
    }

    targetWindow?.addEventListener(
      'eip6963:announceProvider',
      announced,
    )

    targetWindow?.addEventListener(
      'ethereum#initialized',
      initialized,
    )

    if (targetWindow?.Event) {
      targetWindow.dispatchEvent(
        new targetWindow.Event('eip6963:requestProvider'),
      )
    }

    findProvider()

    return () => {
      active = false
      operation++
      generation++

      removeProviderListeners()
      removeProviderListeners = () => {}

      targetWindow?.removeEventListener(
        'eip6963:announceProvider',
        announced,
      )

      targetWindow?.removeEventListener(
        'ethereum#initialized',
        initialized,
      )

      provider = null
    }
  }

  return Object.freeze({
    subscribe(listener) {
      subscribers.add(listener)
      return () => subscribers.delete(listener)
    },

    getSnapshot() {
      return state
    },

    getServerSnapshot() {
      return EMPTY
    },

    getProvider() {
      return provider
    },

    start,
    connect,
    disconnect,
    refresh,
    changeAccounts,
    switchNetwork,

    clearMessage() {
      patch({
        error: '',
        notice: '',
      })
    },
  })
}