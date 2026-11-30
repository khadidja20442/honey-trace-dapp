import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createWalletStore } from '../src/services/walletService.js'

const A = `0x${'a'.repeat(40)}`
const B = `0x${'b'.repeat(40)}`
const tick = () => new Promise((resolve) => setImmediate(resolve))

class Provider extends EventEmitter {
  isMetaMask = true
  accounts = [A, B]
  calls = []
  permissions = async () => []

  async request(request) {
    this.calls.push(request)
    if (request.method === 'eth_accounts') return [...this.accounts]
    if (request.method === 'eth_chainId') return '0xaa36a7'
    if (request.method === 'wallet_requestPermissions') return this.permissions(request)
    throw new Error(`Unexpected method: ${request.method}`)
  }
}

async function setup(saved = B) {
  const provider = new Provider()
  const win = new EventTarget()
  win.ethereum = provider
  win.Event = Event
  win.localStorage = {
    getItem: () => saved,
    setItem() { throw new Error('The app must not persist a separate wallet selection.') },
  }
  const store = createWalletStore({ targetWindow: win })
  const stop = store.start()
  await tick()
  return { provider, store, stop }
}

test('a saved account preference cannot override the account exposed first by MetaMask', async () => {
  const { store, stop } = await setup(B)
  try {
    assert.equal(store.getSnapshot().account, A)
    assert.deepEqual(store.getSnapshot().accounts, [A, B])
  } finally { stop() }
})

test('reordering authorized accounts immediately changes the app account without reconnecting', async () => {
  const { provider, store, stop } = await setup()
  try {
    const count = provider.calls.length
    provider.accounts = [B, A]
    provider.emit('accountsChanged', provider.accounts)
    assert.equal(store.getSnapshot().account, B)
    assert.equal(provider.calls.length, count)
  } finally { stop() }
})

test('managing permissions rereads the site account without promising an extension UI switch', async () => {
  const { provider, store, stop } = await setup()
  try {
    provider.permissions = async (request) => {
      assert.deepEqual(request.params, [{ eth_accounts: {} }])
      provider.accounts = [B]
      return [{ parentCapability: 'eth_accounts' }]
    }
    await store.changeAccounts()
    assert.equal(store.getSnapshot().account, B)
    assert.equal(store.getSnapshot().pending, false)
    assert.equal(store.getSnapshot().error, '')
    assert.match(store.getSnapshot().notice, /uses the account reported by MetaMask/)
    assert.ok(provider.calls.every(({ method }) =>
      ['eth_accounts', 'eth_chainId', 'wallet_requestPermissions'].includes(method)))
  } finally { stop() }
})

test('cancelling a permission update keeps the existing site account usable', async () => {
  const { provider, store, stop } = await setup()
  try {
    provider.permissions = async () => { throw Object.assign(new Error('Rejected'), { code: 4001 }) }
    await store.changeAccounts()
    assert.equal(store.getSnapshot().account, A)
    assert.equal(store.getSnapshot().pending, false)
    assert.match(store.getSnapshot().error, /cancelled/)
  } finally { stop() }
})

test('a late permission refresh cannot replace a newer accountsChanged event', async () => {
  const { provider, store, stop } = await setup()
  try {
    let release
    provider.permissions = async () => {
      const original = provider.request.bind(provider)
      provider.request = (request) => request.method === 'eth_accounts'
        ? new Promise((resolve) => { release = resolve })
        : original(request)
      return []
    }
    const updating = store.changeAccounts()
    await tick()
    provider.accounts = [B]
    provider.emit('accountsChanged', [B])
    release([A])
    await updating
    assert.equal(store.getSnapshot().account, B)
    assert.equal(store.getSnapshot().pending, false)
  } finally { stop() }
})
