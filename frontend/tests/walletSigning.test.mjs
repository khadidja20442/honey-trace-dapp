import test from 'node:test'
import assert from 'node:assert/strict'
import { Interface } from 'ethers'
import { createBlockchainContractService } from '../src/services/contractService.js'

const A = `0x${'a'.repeat(40)}`
const B = `0x${'b'.repeat(40)}`
const ADDRESS = `0x${'1'.repeat(40)}`
const abi = [
  'function roles(address) view returns (uint8)',
  'function createBatch(string,string,string,uint256,uint256,string) returns (uint256)',
]
const iface = new Interface(abi)

function setup(account = B, exposed = [B, A]) {
  const requests = []
  const provider = {
    async request(request) {
      requests.push(request)
      if (request.method === 'eth_accounts') return exposed
      if (request.method === 'eth_chainId') return '0xaa36a7'
      if (request.method === 'eth_getCode') return '0x6000'
      if (request.method === 'eth_call') return iface.encodeFunctionResult('roles', [2])
      if (request.method === 'eth_estimateGas') return '0x186a0'
      if (request.method === 'eth_blockNumber') return '0x1'
      if (request.method === 'eth_sendTransaction') {
        throw Object.assign(new Error('Cancelled at wallet confirmation'), { code: 4001 })
      }
      throw new Error(`Unexpected RPC method: ${request.method}`)
    },
  }
  const service = createBlockchainContractService({
    deployment: { address: ADDRESS, chainId: 11155111, abi },
    readProvider: { send: (method, params) => provider.request({ method, params }) },
    getWallet: () => ({ account, chainId: '0xaa36a7', provider }),
  })
  return { service, requests }
}

test('the wallet confirmation request uses the account displayed by HoneyTrace as its sender', async () => {
  const { service, requests } = setup(B, [B, A])
  await assert.rejects(service.createBatch('H1', 'Wildflower', 'Saida', '1000', '1', ''),
    { code: 'UserRejected' })
  const sent = requests.filter(({ method }) => method === 'eth_sendTransaction')
  assert.equal(sent.length, 1)
  assert.equal(sent[0].params[0].from.toLowerCase(), B)
  assert.equal(sent[0].params[0].to.toLowerCase(), ADDRESS)
})

test('a stale app account is rejected before any transaction reaches the wallet', async () => {
  const { service, requests } = setup(A, [B, A])
  await assert.rejects(service.createBatch('H1', 'Wildflower', 'Saida', '1000', '1', ''),
    { code: 'WalletChanged' })
  assert.equal(requests.filter(({ method }) => method === 'eth_sendTransaction').length, 0)
})
