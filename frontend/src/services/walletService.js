// Browser-extension connection only: no signatures, transfers or contract calls.
const EMPTY = Object.freeze({ available: false, account: null, chainId: null, checking: false, pending: false, error: '', notice: '' })
const ADDRESS = /^0x[\da-f]{40}$/i

export function normalizeChainId(value) {
  if (typeof value !== 'string' || !/^0x[\da-f]+$/i.test(value) || value.length > 66) throw new Error('MetaMask returned an invalid chain ID.')
  return `0x${BigInt(value).toString(16)}`
}
export function networkLabel(chainId) {
  if (!chainId) return 'Network unavailable'
  const id = BigInt(chainId).toString()
  const labels = { '1': 'Ethereum', '11155111': 'Sepolia', '31337': 'Local network', '1337': 'Local network' }
  return `${labels[id] ?? 'Network'} · ID ${id}`
}
function firstAccount(accounts) {
  if (!Array.isArray(accounts) || !accounts.every((account) => typeof account === 'string' && ADDRESS.test(account))) throw new Error('MetaMask returned invalid account data.')
  return accounts[0] ?? null
}
export function walletErrorMessage(error) {
  const code = Number(error?.code ?? error?.data?.originalError?.code)
  if (code === 4001) return 'Connection request cancelled. You can try again when ready.'
  if (code === -32002) return 'A MetaMask request is already open. Open the extension and complete or cancel it before retrying.'
  if (code === 4100) return 'This site no longer has access to the wallet. Connect again to grant access.'
  if (code === 4900 || code === 4901) return 'MetaMask cannot reach its network. Check the extension, then reload this page.'
  return 'MetaMask could not complete the request. Check the extension and try again.'
}

export function createWalletStore({ targetWindow = typeof window === 'undefined' ? null : window } = {}) {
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
    for (const subscriber of subscribers) subscriber()
  }
  const current = (op, gen) => active && op === operation && gen === generation
  function validProvider(candidate) { return candidate && typeof candidate.request === 'function' }
  function fallbackProvider() {
    const injected = targetWindow?.ethereum
    const candidates = Array.isArray(injected?.providers) ? injected.providers : [injected]
    return candidates.find((item) => validProvider(item) && item.isMetaMask === true) ?? null
  }
  function report(error) {
    const code = Number(error?.code)
    patch({ error: walletErrorMessage(error), ...(code === 4100 || code === 4900 || code === 4901 ? { account: null, chainId: null } : {}) })
  }
  async function refresh() {
    if (!active || !provider || state.pending) return
    const selected = provider
    const op = ++operation
    const gen = generation
    const a = accountsEpoch
    const c = chainEpoch
    patch({ checking: true, error: '', notice: '' })
    const [accounts, chain] = await Promise.allSettled([
      Promise.resolve().then(() => selected.request({ method: 'eth_accounts' })),
      Promise.resolve().then(() => selected.request({ method: 'eth_chainId' })),
    ])
    if (!current(op, gen)) return
    try {
      if (accounts.status === 'fulfilled' && a === accountsEpoch) patch({ account: firstAccount(accounts.value) })
      else if (accounts.status === 'rejected' && a === accountsEpoch) { patch({ account: null }); report(accounts.reason) }
      if (chain.status === 'fulfilled' && c === chainEpoch) patch({ chainId: normalizeChainId(chain.value) })
      else if (chain.status === 'rejected' && c === chainEpoch) patch({ chainId: null, error: 'The wallet network could not be read. Use Retry status or check MetaMask.' })
    } catch { patch({ account: null, chainId: null, error: 'MetaMask returned unexpected connection data. Check the extension and retry.' }) }
    finally { patch({ checking: false }) }
  }
  function selectProvider(candidate) {
    if (!active || !validProvider(candidate) || provider === candidate || state.pending || state.account) return
    removeProviderListeners()
    provider = candidate
    generation += 1
    operation += 1
    accountsEpoch += 1
    chainEpoch += 1
    patch({ available: true, account: null, chainId: null, error: '', notice: '' })
    const handlers = {
      accountsChanged(accounts) {
        accountsEpoch += 1
        try { patch({ account: firstAccount(accounts), error: '', notice: accounts.length ? '' : 'Wallet access removed.' }) }
        catch { patch({ account: null, error: 'MetaMask returned invalid account data.' }) }
      },
      chainChanged(chainId) {
        chainEpoch += 1
        try { patch({ chainId: normalizeChainId(chainId), error: '', notice: '' }) }
        catch { patch({ chainId: null, error: 'MetaMask returned an invalid chain ID.' }) }
      },
      disconnect() {
        operation += 1; accountsEpoch += 1; chainEpoch += 1
        patch({ account: null, chainId: null, pending: false, checking: false, error: 'MetaMask disconnected from its network. Check the extension and reload this page.' })
      },
      connect() { void refresh() },
    }
    for (const [event, handler] of Object.entries(handlers)) candidate.on?.(event, handler)
    removeProviderListeners = () => { for (const [event, handler] of Object.entries(handlers)) candidate.removeListener?.(event, handler) }
    void refresh()
  }
  function findProvider() { if (!provider) selectProvider(fallbackProvider()) }
  async function connect() {
    if (!active || state.pending || state.checking) return
    findProvider()
    if (!provider) { patch({ error: 'MetaMask was not detected in this browser. Install the extension, then reload this page.' }); return }
    const selected = provider
    const op = ++operation
    const gen = generation
    const a = accountsEpoch
    patch({ pending: true, checking: false, error: '', notice: '' })
    try {
      const accounts = firstAccount(await selected.request({ method: 'eth_requestAccounts' }))
      if (!current(op, gen)) return
      if (a === accountsEpoch) patch({ account: accounts })
      if (!state.account) { patch({ notice: 'No account was shared. Select an account in MetaMask to connect.' }); return }
      const c = chainEpoch
      try {
        const chainId = normalizeChainId(await selected.request({ method: 'eth_chainId' }))
        if (current(op, gen) && c === chainEpoch) patch({ chainId })
      } catch {
        if (current(op, gen)) patch({ chainId: null, error: 'Wallet connected, but its network could not be read. Use Retry status.' })
      }
    } catch (error) { if (current(op, gen)) report(error) }
    finally { if (current(op, gen)) patch({ pending: false }) }
  }
  async function disconnect() {
    if (!active || !provider || !state.account || state.pending || state.checking) return
    const selected = provider
    const op = ++operation
    const gen = generation
    patch({ pending: true, error: '', notice: '' })
    try {
      await selected.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] })
      if (current(op, gen)) {
        accountsEpoch += 1
        patch({ account: null, chainId: null, notice: 'Wallet disconnected. Account permission was removed for this site.' })
      }
    } catch (error) {
      if (current(op, gen)) patch({ error: Number(error?.code) === -32601 || Number(error?.code) === 4200 ? 'This extension cannot disconnect here. Remove this site from MetaMask Permissions instead.' : 'Wallet permission could not be removed. Check MetaMask Permissions and try again.' })
    } finally { if (current(op, gen)) patch({ pending: false }) }
  }
  function start() {
    if (active) return () => {}
    active = true
    patch(EMPTY)
    function announced(event) {
      if (event?.detail?.info?.rdns === 'io.metamask') selectProvider(event.detail.provider)
    }
    function initialized() { findProvider() }
    targetWindow?.addEventListener('eip6963:announceProvider', announced)
    targetWindow?.addEventListener('ethereum#initialized', initialized)
    if (targetWindow?.Event) targetWindow.dispatchEvent(new targetWindow.Event('eip6963:requestProvider'))
    findProvider()
    return () => {
      active = false; operation += 1; generation += 1
      removeProviderListeners(); removeProviderListeners = () => {}
      targetWindow?.removeEventListener('eip6963:announceProvider', announced)
      targetWindow?.removeEventListener('ethereum#initialized', initialized)
      provider = null
    }
  }
  return Object.freeze({
    subscribe(listener) { subscribers.add(listener); return () => subscribers.delete(listener) },
    getSnapshot() { return state },
    getServerSnapshot() { return EMPTY },
    getProvider() { return provider },
    start, connect, disconnect, refresh,
    clearMessage() { patch({ error: '', notice: '' }) },
  })
}
