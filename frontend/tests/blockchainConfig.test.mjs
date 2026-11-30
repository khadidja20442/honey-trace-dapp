import test from 'node:test'
import assert from 'node:assert/strict'
import { createBlockchainContractService } from '../src/services/contractService.js'

test('missing local deployment produces a setup error without inventing an address', async () => {
  let calls = 0
  const service = createBlockchainContractService({ deployment: { address: null, chainId: 31337, abi: [] }, readProvider: { send: async () => { calls++; return '0x7a69' } } })
  assert.equal(service.address, null)
  await assert.rejects(service.batchCount(), { code: 'ContractNotConfigured' })
  assert.equal(calls, 0)
})

test('missing Sepolia RPC reports the matching public setting', async () => {
  const service = createBlockchainContractService({ deployment: { address: '0x0000000000000000000000000000000000000001', chainId: 11155111, abi: [] }, rpcUrl: '' })
  await assert.rejects(service.batchCount(), (error) => error.code === 'RpcNotConfigured' && error.message.includes('VITE_SEPOLIA_RPC_URL'))
})
