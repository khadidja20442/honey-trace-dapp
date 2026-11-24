// Run on a fresh local Hardhat node after deploy-local.js and setup-local-roles.js.
// An EIP-1193 shim forwards to unlocked local test accounts; no private keys are used.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { JsonRpcProvider, Contract, Interface } from 'ethers'
import { createBlockchainContractService } from '../src/services/contractService.js'
import { contractError } from '../src/services/contractErrors.js'
const deployment = JSON.parse(await readFile(new URL('../src/contracts/HoneyTrace.local.json', import.meta.url)))
const rpcUrl = process.env.HONEYTRACE_TEST_RPC || 'http://127.0.0.1:8545'
const rpc = new JsonRpcProvider(rpcUrl, undefined, { cacheTimeout: -1 })
const accounts = (await rpc.send('eth_accounts', [])).map((a) => a.toLowerCase())
let selected = accounts[1], chain = '0x7a69', reject = false, beforeSend = null, sendCount = 0
const injected = { async request({ method, params = [] }) {
  if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [selected]
  if (method === 'eth_chainId') return chain
  if (method === 'eth_sendTransaction') {
    if (reject) throw Object.assign(new Error('User rejected request'), { code: 4001 })
    if (beforeSend) { const callback = beforeSend; beforeSend = null; await callback() }
    sendCount++
  }
  return rpc.send(method, params)
} }
const wallet = () => ({ account: selected, chainId: chain, provider: injected })
const live = createBlockchainContractService({ deployment, rpcUrl, readProvider: rpc, getWallet: wallet })
const publicClient = createBlockchainContractService({ deployment, rpcUrl, readProvider: rpc })
const create = (quantity = '2500') => live.createBatch('SAI-07', 'Wildflower', 'Saida', quantity, String(Math.floor(Date.now() / 1000) - 86400), '')
try {
 await test('live adapter against deployed HoneyTrace', async (t) => {
  await t.test('public reads and assigned role codes need no injected wallet', async () => {
    assert.equal(await publicClient.batchCount(), '0')
    for (let i = 0; i < 6; i++) assert.equal(await publicClient.roles(accounts[i]), i + 1)
    assert.equal(await publicClient.admin(), accounts[0])
    await assert.rejects(publicClient.createBatch('h','f','l','1','1',''), { code: 'WalletRequired' })
    assert.equal(sendCount, 0)
  })
  await t.test('wrong chain, stale account and wrong role never send', async () => {
    chain = '0x1'; await assert.rejects(create(), { code: 'WrongNetwork' }); chain = '0x7a69'
    selected = accounts[2]; await assert.rejects(create(), { code: 'Unauthorized' })
    const stale = createBlockchainContractService({ deployment, readProvider: rpc, getWallet: () => ({ ...wallet(), account: accounts[1] }) })
    await assert.rejects(stale.createBatch('h','f','l','1','1',''), { code: 'WalletChanged' })
    selected = accounts[1]; assert.equal(sendCount, 0)
  })
  await t.test('wallet rejection leaves chain unchanged', async () => {
    reject = true; await assert.rejects(create(), { code: 'UserRejected' }); reject = false
    assert.equal(await publicClient.batchCount(), '0')
    assert.equal(live.getTransactionSnapshot().state, 'failed')
  })
  let id
  await t.test('creation takes its ID from its receipt despite concurrent creation; uint256 stays exact', async () => {
    beforeSend = async () => {
      const raw = new Contract(deployment.address, deployment.abi, await rpc.getSigner(accounts[1]))
      await (await raw.createBatch('OTHER','Other','Other',1,1,'')).wait()
    }
    const states = []
    const stop = live.subscribeTransaction(() => states.push(live.getTransactionSnapshot().state))
    const batch = await create('9007199254740993001'); stop(); id = batch.id
    assert.equal(id, '2'); assert.equal(batch.hiveId, 'SAI-07')
    assert.equal(batch.quantityGrams, '9007199254740993001'); assert.equal(batch.createdBy, accounts[1])
    assert.match(batch.transactionHash, /^0x[0-9a-f]{64}$/)
    assert.deepEqual(states, ['signing','pending','confirmed']); assert.equal(live.getSnapshot(), 1)
  })
  await t.test('accepted five-step flow is readable without wallet', async () => {
    selected = accounts[2]; await live.recordAnalysis(id, true, 'bafy-certificate-test', 'Accepted')
    selected = accounts[3]; await live.recordPackaging(id, 'Packed')
    selected = accounts[4]; await live.recordDistribution(id, 'Delivered')
    selected = accounts[5]; await live.markForSale(id, 'On shelf')
    assert.equal((await publicClient.getBatch(id)).status, 4)
    const history = await publicClient.getHistory(id)
    assert.deepEqual(history.map((e) => e.status), [0,1,2,3,4])
    assert.deepEqual(history.map((e) => e.actor), accounts.slice(1,6))
    assert.ok(history.every((e) => /^\d+$/.test(e.recordedAt)))
    assert.equal((await publicClient.listBatches()).length, 2)
  })
  await t.test('rejection is terminal and custom errors are decoded', async () => {
    selected = accounts[1]; const batch = await create(); selected = accounts[2]
    await assert.rejects(live.recordAnalysis(batch.id, false, '', ' '), { code: 'EmptyField' })
    await live.recordAnalysis(batch.id, false, '', 'Rejected sample'); selected = accounts[3]
    await assert.rejects(live.recordPackaging(batch.id, ''), { code: 'InvalidStatus' })
    assert.deepEqual((await publicClient.getHistory(batch.id)).map((e) => e.status), [0,5])
    await assert.rejects(publicClient.getBatch('99999'), { code: 'BatchNotFound' })
  })
  await t.test('admin assigns and revokes, admin protection remains enforced', async () => {
    selected = accounts[0]; await live.assignRole(accounts[6],4)
    assert.equal(await publicClient.roles(accounts[6]),4)
    await live.revokeRole(accounts[6]); assert.equal(await publicClient.roles(accounts[6]),0)
    await assert.rejects(live.assignRole(accounts[0],2), { code: 'AdminRoleProtected' })
    await assert.rejects(live.assignRole(accounts[1],2), { code: 'RoleUnchanged' })
    await assert.rejects(live.revokeRole(accounts[6]), { code: 'RoleNotAssigned' })
  })
  await t.test('pending guard blocks duplicate submission', async () => {
    selected = accounts[1]
    let release, entered
    const waiting = new Promise((resolve) => { entered = resolve })
    beforeSend = async () => { entered(); await new Promise((resolve) => { release = resolve }) }
    const first = create(); await waiting
    await assert.rejects(create(), { code: 'TransactionPending' }); release(); await first
  })
  await t.test('missing contract, wrong RPC network and offline RPC remain explicit', async () => {
    const missing = createBlockchainContractService({ deployment: { ...deployment, address: accounts[9] }, readProvider: rpc })
    await assert.rejects(missing.listBatches(), { code: 'ContractNotDeployed' })
    const wrong = createBlockchainContractService({ deployment: { ...deployment, chainId: 1 }, readProvider: rpc })
    await assert.rejects(wrong.batchCount(), { code: 'WrongNetwork' })
    const offline = createBlockchainContractService({ deployment, readProvider: { send: async () => { throw new Error('offline') } } })
    await assert.rejects(offline.listBatches(), { code: 'RpcUnavailable' })
  })
  await t.test('nested raw Solidity errors are mapped to useful messages', () => {
    const abi = new Interface(deployment.abi)
    const error = contractError({ info: { error: { data: abi.encodeErrorResult('EmptyField', ['certificateCid']) } } }, abi)
    assert.equal(error.code, 'EmptyField'); assert.match(error.message, /certificateCid/)
  })
 })
} finally { rpc.destroy() }
