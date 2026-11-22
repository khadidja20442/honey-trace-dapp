import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createWalletStore, normalizeChainId, networkLabel } from '../src/services/walletService.js'
const A = `0x${'a'.repeat(40)}`, B = `0x${'b'.repeat(40)}`
const tick = () => new Promise((resolve) => setImmediate(resolve))
function deferred() { let resolve; const promise = new Promise((r) => { resolve = r }); return { promise, resolve } }
class FakeProvider extends EventEmitter {
  isMetaMask = true; accounts = []; chainId = '0xaa36a7'; calls = []; handlers = {}
  async request(payload) {
    this.calls.push(payload)
    if (this.handlers[payload.method]) return this.handlers[payload.method](payload)
    if (payload.method === 'eth_accounts') return [...this.accounts]
    if (payload.method === 'eth_chainId') return this.chainId
    if (payload.method === 'eth_requestAccounts') { this.accounts = [A]; this.emit('accountsChanged', this.accounts); return [...this.accounts] }
    if (payload.method === 'wallet_revokePermissions') { this.accounts = []; this.emit('accountsChanged', []); return null }
    throw Object.assign(new Error('Unsupported method'), { code: -32601 })
  }
}
function target(ethereum) { const win = new EventTarget(); win.Event = Event; win.ethereum = ethereum; return win }
async function setup(provider = new FakeProvider()) {
  const win = target(provider), store = createWalletStore({ targetWindow: win }), stop = store.start()
  await tick(); return { store, provider, win, stop }
}
function announce(win, provider, rdns = 'io.metamask') {
  const event = new Event('eip6963:announceProvider')
  Object.defineProperty(event, 'detail', { value: { info: { rdns }, provider } }); win.dispatchEvent(event)
}
test('missing MetaMask gives a clear error without fabricating account access', async () => {
  const { store, stop } = await setup(null)
  assert.equal(store.getSnapshot().available, false); await store.connect()
  assert.match(store.getSnapshot().error, /not detected/); assert.equal(store.getSnapshot().account, null); stop()
})
test('authorized account restoration is silent and never requests new permission', async () => {
  const p = new FakeProvider(); p.accounts = [A]
  const { store, stop } = await setup(p)
  assert.equal(store.getSnapshot().account, A); assert.equal(store.getSnapshot().chainId, '0xaa36a7')
  assert.deepEqual(p.calls.map((x) => x.method).sort(), ['eth_accounts', 'eth_chainId']); stop()
})
test('explicit connection requests only account permission and reads network data', async () => {
  const { store, provider, stop } = await setup(); await store.connect()
  assert.equal(store.getSnapshot().account, A); assert.equal(store.getSnapshot().pending, false)
  assert.equal(networkLabel(store.getSnapshot().chainId), 'Sepolia · ID 11155111')
  assert.ok(provider.calls.every(({ method }) => ['eth_accounts', 'eth_chainId', 'eth_requestAccounts'].includes(method))); stop()
})
test('account and network events update state without a permission prompt or reload', async () => {
  const { store, provider, stop } = await setup(); await store.connect(); const count = provider.calls.length
  provider.emit('accountsChanged', [B]); provider.emit('chainChanged', '0x7a69')
  assert.equal(store.getSnapshot().account, B); assert.equal(networkLabel(store.getSnapshot().chainId), 'Local network · ID 31337')
  assert.equal(provider.calls.length, count); provider.emit('accountsChanged', []); assert.equal(store.getSnapshot().account, null); stop()
})
test('rejected and pending requests recover without a false connected state', async () => {
  const { store, provider, stop } = await setup()
  provider.handlers.eth_requestAccounts = async () => { throw { code: 4001 } }; await store.connect()
  assert.equal(store.getSnapshot().account, null); assert.match(store.getSnapshot().error, /cancelled/)
  provider.handlers.eth_requestAccounts = async () => { throw { code: -32002 } }; await store.connect()
  assert.match(store.getSnapshot().error, /already open/); assert.equal(store.getSnapshot().pending, false)
  delete provider.handlers.eth_requestAccounts; await store.connect(); assert.equal(store.getSnapshot().account, A); stop()
})
test('rapid repeated clicks produce just one outstanding account request', async () => {
  const { store, provider, stop } = await setup(), gate = deferred()
  provider.handlers.eth_requestAccounts = () => gate.promise
  const connecting = store.connect(); await store.connect(); await store.connect()
  assert.equal(provider.calls.filter((x) => x.method === 'eth_requestAccounts').length, 1)
  gate.resolve([A]); await connecting; assert.equal(store.getSnapshot().account, A); stop()
})
test('disconnect revokes the actual account permission instead of only hiding the address', async () => {
  const { store, provider, stop } = await setup(); await store.connect(); await store.disconnect()
  assert.deepEqual(provider.calls.at(-1), { method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] })
  assert.equal(store.getSnapshot().account, null); assert.equal(store.getSnapshot().chainId, null)
  await store.refresh(); assert.equal(store.getSnapshot().account, null); stop()
})
test('unsupported revocation keeps real connection state and explains manual removal', async () => {
  const { store, provider, stop } = await setup(); await store.connect()
  provider.handlers.wallet_revokePermissions = async () => { throw { code: -32601 } }; await store.disconnect()
  assert.equal(store.getSnapshot().account, A); assert.match(store.getSnapshot().error, /Permissions/)
  assert.equal(store.getSnapshot().pending, false); stop()
})
test('EIP-6963 finds MetaMask when another wallet owns window.ethereum', async () => {
  const other = new FakeProvider(); other.isMetaMask = false
  const { store, win, stop } = await setup(other), p = new FakeProvider()
  announce(win, other, 'com.other.wallet'); assert.equal(store.getSnapshot().available, false)
  announce(win, p); await tick(); await store.connect()
  assert.equal(store.getProvider(), p); assert.equal(other.calls.length, 0); assert.equal(store.getSnapshot().account, A); stop()
})
test('legacy provider arrays and late extension initialization are supported', async () => {
  const other = new FakeProvider(); other.isMetaMask = false; const p = new FakeProvider()
  const first = await setup({ providers: [other, p] }); assert.equal(first.store.getProvider(), p); first.stop()
  const second = await setup(null); second.win.ethereum = p; second.win.dispatchEvent(new Event('ethereum#initialized'))
  await tick(); assert.equal(second.store.getProvider(), p); second.stop()
})
test('slow initialization cannot overwrite more recent wallet events', async () => {
  const p = new FakeProvider(), accounts = deferred(), chain = deferred()
  p.handlers.eth_accounts = () => accounts.promise; p.handlers.eth_chainId = () => chain.promise
  const store = createWalletStore({ targetWindow: target(p) }), stop = store.start(); await tick()
  p.emit('accountsChanged', [B]); p.emit('chainChanged', '0x1'); accounts.resolve([A]); chain.resolve('0xaa36a7'); await tick()
  assert.equal(store.getSnapshot().account, B); assert.equal(store.getSnapshot().chainId, '0x1'); assert.equal(store.getSnapshot().checking, false); stop()
})
test('revocation or network disconnect prevents late connection responses restoring access', async () => {
  const { store, provider, stop } = await setup(); let gate = deferred()
  provider.handlers.eth_requestAccounts = () => gate.promise
  let connecting = store.connect(); provider.emit('accountsChanged', []); gate.resolve([A]); await connecting
  assert.equal(store.getSnapshot().account, null)
  gate = deferred(); connecting = store.connect(); provider.emit('disconnect', { code: 4900 }); gate.resolve([A]); await connecting
  assert.equal(store.getSnapshot().account, null); assert.equal(store.getSnapshot().pending, false); assert.match(store.getSnapshot().error, /disconnected/); stop()
})
test('failed network reads retain genuine account access and allow a status retry', async () => {
  const { store, provider, stop } = await setup()
  provider.handlers.eth_chainId = async () => { throw { code: -32603 } }; await store.connect()
  assert.equal(store.getSnapshot().account, A); assert.equal(store.getSnapshot().chainId, null); assert.match(store.getSnapshot().error, /network/)
  delete provider.handlers.eth_chainId; await store.refresh(); assert.equal(store.getSnapshot().chainId, '0xaa36a7'); assert.equal(store.getSnapshot().error, ''); stop()
})
test('cleanup removes only owned listeners and ignores pending work, including after restart', async () => {
  const { store, provider, stop } = await setup(), external = () => {}, gate = deferred()
  provider.on('accountsChanged', external); provider.handlers.eth_requestAccounts = () => gate.promise
  const connecting = store.connect(); stop()
  assert.equal(provider.listenerCount('accountsChanged'), 1); assert.equal(provider.listenerCount('chainChanged'), 0)
  gate.resolve([A]); await connecting; const stopAgain = store.start(); await tick()
  assert.equal(store.getSnapshot().pending, false); assert.equal(store.getProvider(), provider); stopAgain()
  assert.equal(provider.listeners('accountsChanged')[0], external)
})
test('chain IDs retain integer precision and malformed provider responses are rejected', async () => {
  assert.equal(normalizeChainId('0x000AA36A7'), '0xaa36a7'); assert.match(networkLabel('0x20000000000001'), /9007199254740993/)
  for (const bad of ['1', '0xno', '', null, '0x' + 'f'.repeat(65)]) assert.throws(() => normalizeChainId(bad))
  const { store, provider, stop } = await setup(); provider.emit('accountsChanged', ['bad address']); assert.equal(store.getSnapshot().account, null)
  provider.emit('chainChanged', 'oops'); assert.equal(store.getSnapshot().chainId, null); assert.match(store.getSnapshot().error, /invalid chain/); stop()
})
