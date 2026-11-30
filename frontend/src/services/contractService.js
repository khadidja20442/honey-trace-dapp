import {
  BrowserProvider,
  Contract,
  FetchRequest,
  Interface,
  JsonRpcProvider,
  getAddress,
  ZeroAddress,
} from 'ethers'

import {
  ROLES,
  ROLE_LABELS,
  UINT256_MAX,
} from '../config/domain.js'

import {
  ContractServiceError,
  contractError,
} from './contractErrors.js'

const fail = (code, message) => {
  throw new ContractServiceError(code, message)
}

const optional = (value) =>
  typeof value === 'string' ? value.trim() : ''

function required(value, field) {
  if (!optional(value)) {
    fail('EmptyField', `${field} is required.`)
  }

  return value.trim()
}

function uint(value, name = 'Batch ID', positive = true) {
  const text =
    typeof value === 'bigint'
      ? String(value)
      : typeof value === 'string'
        ? value.trim()
        : Number.isSafeInteger(value)
          ? String(value)
          : ''

  if (
    text.length > 78 ||
    !/^\d+$/.test(text) ||
    BigInt(text) > UINT256_MAX ||
    BigInt(text) < (positive ? 1n : 0n)
  ) {
    fail(
      'InvalidInput',
      `${name} must be a valid ${
        positive ? 'positive ' : ''
      }whole number.`,
    )
  }

  return BigInt(text).toString()
}

function address(value, nonzero = false) {
  try {
    const result = getAddress(value)

    if (nonzero && result === ZeroAddress) {
      throw new Error('Zero address')
    }

    return result.toLowerCase()
  } catch {
    return fail(
      'InvalidAddress',
      'Enter a valid non-zero wallet address.',
    )
  }
}

export function normalizeBatch(batch) {
  return {
    id: String(batch.id),
    hiveId: batch.hiveId,
    floralOrigin: batch.floralOrigin,
    location: batch.location,
    quantityGrams: String(batch.quantityGrams),
    harvestedAt: String(batch.harvestedAt),
    createdBy: batch.createdBy.toLowerCase(),
    status: Number(batch.status),
    photoCid: batch.photoCid,
    certificateCid: batch.certificateCid,
  }
}

export function normalizeHistory(entries) {
  return entries.map((entry) => ({
    status: Number(entry.status),
    actor: entry.actor.toLowerCase(),
    recordedAt: String(entry.recordedAt),
    note: entry.note,
    documentCid: entry.documentCid,
  }))
}

export function createBlockchainContractService({
  deployment,
  rpcUrl,
  getWallet = () => ({}),
  readProvider: suppliedProvider,
} = {}) {
  const chainId = Number(deployment?.chainId)

  const target = deployment?.address
    ? address(deployment.address, true)
    : null

  if (
    !Number.isSafeInteger(chainId) ||
    chainId <= 0 ||
    !Array.isArray(deployment?.abi)
  ) {
    fail(
      'InvalidDeployment',
      'Deploy HoneyTrace to generate a valid HoneyTrace.json file.',
    )
  }

  const iface = new Interface(deployment.abi)
  let provider = suppliedProvider

  function rpc() {
    if (!rpcUrl && !provider) {
      fail(
        'RpcNotConfigured',
        `Set ${
          chainId === 31337
            ? 'VITE_LOCAL_RPC_URL'
            : 'VITE_SEPOLIA_RPC_URL'
        } for the selected network and restart the frontend.`,
      )
    }

    if (!provider) {
      const request = new FetchRequest(rpcUrl)
      request.timeout = 8000

      provider = new JsonRpcProvider(
        request,
        undefined,
        { cacheTimeout: -1 },
      )
    }

    return provider
  }

  async function checkNetwork(candidate) {
    if (!target) {
      fail(
        'ContractNotConfigured',
        'Run deploy-local.js and setup-local-roles.js with --network localhost, then restart the frontend.',
      )
    }

    const actual = BigInt(
      await candidate.send('eth_chainId', []),
    )

    if (actual !== BigInt(chainId)) {
      fail(
        'WrongNetwork',
        `Expected chain ID ${chainId}, but the RPC is on chain ID ${actual}.`,
      )
    }

    const code = await candidate.send(
      'eth_getCode',
      [target, 'latest'],
    )

    if (!code || code === '0x' || code === '0x0') {
      fail(
        'ContractNotDeployed',
        'HoneyTrace is not deployed at this address. Check the selected network and deployment. For Local, run deploy-local.js and setup-local-roles.js, then restart the frontend.',
      )
    }
  }

  let revision = 0
  let inFlight = false

  let transaction = Object.freeze({
    state: 'idle',
    hash: '',
    message: '',
  })

  const listeners = new Set()
  const txListeners = new Set()

  const refresh = () => {
    revision += 1

    for (const listener of listeners) {
      listener()
    }
  }

  const setTransaction = (value) => {
    transaction = Object.freeze(value)

    for (const listener of txListeners) {
      listener()
    }
  }

  async function read(callback) {
    try {
      const readProvider = rpc()

      await checkNetwork(readProvider)

      return await callback(
        new Contract(
          target,
          deployment.abi,
          readProvider,
        ),
      )
    } catch (error) {
      throw contractError(error, iface)
    }
  }

  function snapshot() {
    const wallet = getWallet()

    if (!wallet.account || !wallet.provider) {
      fail(
        'WalletRequired',
        'Connect MetaMask with an assigned account before submitting a transaction.',
      )
    }

    if (
      !wallet.chainId ||
      BigInt(wallet.chainId) !== BigInt(chainId)
    ) {
      fail(
        'WrongNetwork',
        `Switch MetaMask to chain ID ${chainId} before submitting a transaction.`,
      )
    }

    return {
      ...wallet,
      account: address(wallet.account),
    }
  }

  async function assertWallet(captured) {
  const current = snapshot()

  if (
    current.account !== captured.account ||
    current.provider !== captured.provider
  ) {
    fail(
      'WalletChanged',
      'The selected wallet changed. Review the form and submit again.',
    )
  }

  const [actualChain, accounts] = await Promise.all([
    captured.provider.request({
      method: 'eth_chainId',
    }),

    captured.provider.request({
      method: 'eth_accounts',
    }),
  ])

  if (BigInt(actualChain) !== BigInt(chainId)) {
    fail(
      'WrongNetwork',
      `Switch MetaMask to chain ID ${chainId} before submitting a transaction.`,
    )
  }

  if (
    !Array.isArray(accounts) ||
    !accounts[0] ||
    address(accounts[0]) !== captured.account
  ) {
    fail(
      'WalletChanged',
      'The wallet account changed. Refresh the connection and review the form before submitting.',
    )
  }
}

  async function write(
    method,
    args,
    expectedRole,
    resultFor,
  ) {
    if (inFlight) {
      fail(
        'TransactionPending',
        'Wait for the current transaction to finish before submitting another.',
      )
    }

    inFlight = true

    let browser
    let hash = ''

    try {
      const wallet = snapshot()

      setTransaction({
        state: 'signing',
        hash,
        message:
          'Review and confirm the transaction in MetaMask.',
      })

      await assertWallet(wallet)
      await checkNetwork(rpc())

      browser = new BrowserProvider(
        wallet.provider,
        'any',
        { cacheTimeout: -1 },
      )

      await checkNetwork(browser)

      const signer = await browser.getSigner(
        wallet.account,
      )

      const contract = new Contract(
        target,
        deployment.abi,
        signer,
      )

      if (
        Number(await contract.roles(wallet.account)) !==
        expectedRole
      ) {
        fail(
          'Unauthorized',
          `This action requires the ${
            ROLE_LABELS[expectedRole].toLowerCase()
          } role assigned by the contract.`,
        )
      }

      await assertWallet(wallet)

      const tx = await contract[method](...args)
      hash = tx.hash

      setTransaction({
        state: 'pending',
        hash,
        message:
          'Transaction submitted. Waiting for blockchain confirmation…',
      })

      let receipt

      try {
        receipt = await tx.wait(1)
      } catch (error) {
        if (
          error.code === 'TRANSACTION_REPLACED' &&
          !error.cancelled &&
          error.receipt
        ) {
          receipt = error.receipt
        } else {
          throw error
        }
      }

      if (!receipt || receipt.status !== 1) {
        fail(
          'TransactionFailed',
          'The transaction was mined but did not succeed.',
        )
      }

      hash = receipt.hash

      setTransaction({
        state: 'confirmed',
        hash,
        message:
          'Transaction confirmed on the blockchain.',
      })

      refresh()

      try {
        return {
          ...await resultFor(receipt),
          transactionHash: hash,
        }
      } catch {
        return {
          transactionHash: hash,
          refreshWarning:
            'The transaction is confirmed. Refresh to load its updated record.',
        }
      }
    } catch (error) {
      const normalized = contractError(error, iface)

      setTransaction({
        state: 'failed',
        hash,
        message: normalized.message,
      })

      throw normalized
    } finally {
      inFlight = false

      if (browser) {
        browser.destroy()
      }
    }
  }

  const service = {
    mode: 'blockchain',
    chainId,
    address: target,

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    getSnapshot: () => revision,

    subscribeTransaction(listener) {
      txListeners.add(listener)
      return () => txListeners.delete(listener)
    },

    getTransactionSnapshot: () => transaction,

    refresh,

    async roles(account) {
      return read(async (contract) =>
        Number(await contract.roles(address(account))),
      )
    },

    async admin() {
      return read(async (contract) =>
        (await contract.admin()).toLowerCase(),
      )
    },

    async batchCount() {
      return read(async (contract) =>
        String(await contract.batchCount()),
      )
    },

    async getBatch(id) {
      return read(async (contract) =>
        normalizeBatch(
          await contract.getBatch(uint(id)),
        ),
      )
    },

    async getHistory(id) {
      return read(async (contract) =>
        normalizeHistory(
          await contract.getHistory(uint(id)),
        ),
      )
    },

    async listBatches() {
      return read(async (contract) => {
        const count = await contract.batchCount()
        const batches = []

        for (
          let start = 1n;
          start <= count;
          start += 20n
        ) {
          const ids = []

          for (
            let id = start;
            id <= count && id < start + 20n;
            id++
          ) {
            ids.push(id)
          }

          batches.push(
            ...await Promise.all(
              ids.map(async (id) =>
                normalizeBatch(
                  await contract.getBatch(id),
                ),
              ),
            ),
          )
        }

        return batches
      })
    },

    async createBatch(
      hiveId,
      floralOrigin,
      location,
      quantityGrams,
      harvestedAt,
      photoCid,
    ) {
      const args = [
        required(hiveId, 'Hive reference'),
        required(floralOrigin, 'Floral origin'),
        required(location, 'Harvest location'),
        uint(quantityGrams, 'Quantity'),
        uint(harvestedAt, 'Harvest date'),
        optional(photoCid),
      ]

      if (
        BigInt(args[4]) >
        BigInt(Math.floor(Date.now() / 1000))
      ) {
        fail(
          'InvalidHarvestDate',
          'The harvest date cannot be in the future.',
        )
      }

      return write(
        'createBatch',
        args,
        ROLES.BEEKEEPER,

        async (receipt) => {
          for (const log of receipt.logs) {
            if (
              log.address.toLowerCase() !== target
            ) {
              continue
            }

            let event

            try {
              event = iface.parseLog(log)
            } catch {
              continue
            }

            if (event?.name === 'BatchCreated') {
              const id = String(event.args.batchId)

              try {
                return await service.getBatch(id)
              } catch {
                return {
                  id,
                  refreshWarning:
                    'Transaction confirmed. Refresh to load the batch details.',
                }
              }
            }
          }

          fail(
            'MissingEvent',
            'Transaction confirmed. Refresh the batch list to find its record.',
          )
        },
      )
    },

    async recordAnalysis(
      id,
      approved,
      certificateCid,
      note,
    ) {
      if (typeof approved !== 'boolean') {
        fail(
          'InvalidAnalysis',
          'Choose accepted or rejected.',
        )
      }

      const batchId = uint(id)

      const certificate = approved
        ? required(certificateCid, 'Certificate CID')
        : optional(certificateCid)

      const analysisNote = approved
        ? optional(note)
        : required(note, 'Reason for rejection')

      return write(
        'recordAnalysis',
        [batchId, approved, certificate, analysisNote],
        ROLES.LABORATORY,
        () => service.getBatch(batchId),
      )
    },

    async recordPackaging(id, note) {
      const batchId = uint(id)

      return write(
        'recordPackaging',
        [batchId, optional(note)],
        ROLES.PROCESSOR,
        () => service.getBatch(batchId),
      )
    },

    async recordDistribution(id, note) {
      const batchId = uint(id)

      return write(
        'recordDistribution',
        [batchId, optional(note)],
        ROLES.DISTRIBUTOR,
        () => service.getBatch(batchId),
      )
    },

    async markForSale(id, note) {
      const batchId = uint(id)

      return write(
        'markForSale',
        [batchId, optional(note)],
        ROLES.RETAILER,
        () => service.getBatch(batchId),
      )
    },

    async assignRole(account, role) {
      const recipient = address(account, true)

      if (
        !Number.isInteger(role) ||
        role < 2 ||
        role > 6
      ) {
        fail(
          'InvalidAssignableRole',
          'Choose one of the five business roles.',
        )
      }

      return write(
        'assignRole',
        [recipient, role],
        ROLES.ADMIN,

        async () => ({
          account: recipient,
          role: await service.roles(recipient),
        }),
      )
    },

    async revokeRole(account) {
      const recipient = address(account, true)

      return write(
        'revokeRole',
        [recipient],
        ROLES.ADMIN,

        async () => ({
          account: recipient,
          role: await service.roles(recipient),
        }),
      )
    },
  }

  return Object.freeze(service)
}