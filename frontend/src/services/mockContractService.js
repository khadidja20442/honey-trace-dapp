import { CREATION_NOTE, ROLE_LABELS, ROLES, STATUSES, STATUS_LABELS, UINT256_MAX } from '../config/domain.js'
import { createInitialMockState, MOCK_ACCOUNTS, MOCK_ADMIN } from '../mock/lots.js'

export const MOCK_STORAGE_KEY = 'honeytrace.mock.v1'
const clone = (value) => JSON.parse(JSON.stringify(value))
const ADDRESS = /^0x[0-9a-fA-F]{40}$/
const ZERO_ADDRESS = `0x${'0'.repeat(40)}`

export class ContractServiceError extends Error {
  constructor(code, message, details = {}) { super(message); this.name = 'ContractServiceError'; this.code = code; this.details = details }
}

function fail(code, message, details) { throw new ContractServiceError(code, message, details) }
function uint(value, code, message, positive = true) {
  const text = typeof value === 'bigint' ? value.toString() : typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : ''
  if (text.length > 78 || !/^\d+$/.test(text)) fail(code, message)
  const n = BigInt(text)
  if (n > UINT256_MAX || n < (positive ? 1n : 0n)) fail(code, message)
  return n.toString()
}
function address(value) {
  if (typeof value !== 'string' || !ADDRESS.test(value)) fail('InvalidAddress', 'Enter a valid wallet address.')
  return value.toLowerCase()
}
function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) fail('EmptyField', `${field} is required.`, { field })
  return value.trim()
}
function optional(value) { return typeof value === 'string' ? value.trim() : '' }

function validState(value) {
  if (!value || value.schemaVersion !== 1 || !Array.isArray(value.batches) || !value.histories || !value.roles || value.roles[MOCK_ADMIN] !== ROLES.ADMIN) return false
  try {
    if (!Object.entries(value.roles).every(([account, role]) => ADDRESS.test(account) && account === account.toLowerCase() && Number.isInteger(role) && role >= 0 && role <= 6 && (role !== ROLES.ADMIN || account === MOCK_ADMIN))) return false
    return value.batches.every((batch, index) => {
      if (batch.id !== String(index + 1) || !ADDRESS.test(batch.createdBy) || !Number.isInteger(batch.status) || !STATUS_LABELS[batch.status]) return false
      uint(batch.quantityGrams, 'InvalidQuantity', 'Invalid saved quantity.')
      uint(batch.harvestedAt, 'InvalidHarvestDate', 'Invalid saved date.')
      if (!['hiveId', 'floralOrigin', 'location'].every((field) => typeof batch[field] === 'string' && batch[field].trim())) return false
      if (typeof batch.photoCid !== 'string' || typeof batch.certificateCid !== 'string') return false
      const history = value.histories[batch.id]
      const path = batch.status === STATUSES.REJECTED ? [0, 5] : Array.from({ length: batch.status + 1 }, (_, n) => n)
      return Array.isArray(history) && history.length === path.length && history.every((entry, n) => {
        uint(entry.recordedAt, 'InvalidHarvestDate', 'Invalid saved date.')
        return entry.status === path[n] && ADDRESS.test(entry.actor) && typeof entry.note === 'string' && typeof entry.documentCid === 'string'
      })
    })
  } catch { return false }
}

export function createMockContractService({ storage: suppliedStorage, now = () => Math.floor(Date.now() / 1000), storageKey = MOCK_STORAGE_KEY } = {}) {
  let storage = suppliedStorage
  let warning = ''
  if (storage === undefined) {
    try { storage = typeof window !== 'undefined' ? window.localStorage : null } catch { storage = null }
  }
  if (!storage) warning = 'Browser storage is unavailable. Demo changes stay in this tab only.'
  let state = createInitialMockState(now())
  if (storage) {
    try {
      const raw = storage.getItem(storageKey)
      if (raw) {
        const saved = JSON.parse(raw)
        if (validState(saved)) state = saved
        else warning = 'Saved demo data is incompatible. Fresh sample data is shown.'
      }
    } catch { warning = 'Saved demo data could not be read. Fresh sample data is shown.' }
  }
  let revision = 0
  const listeners = new Set()
  const notify = () => { revision += 1; for (const listener of listeners) listener() }
  function save(next) {
    if (storage) {
      try { storage.setItem(storageKey, JSON.stringify(next)); warning = '' }
      catch { warning = 'Demo changes could not be saved. They stay in this tab only.' }
    }
    state = next
    notify()
  }
  function mutate(callback) {
    const next = clone(state)
    const result = callback(next)
    save(next)
    return clone(result)
  }
  function roleOf(data, account) { return account ? data.roles[account] ?? ROLES.NONE : ROLES.NONE }
  function assertRole(data, account, expected) {
    if (roleOf(data, account) !== expected) fail('Unauthorized', `Select a demo ${ROLE_LABELS[expected].toLowerCase()} account for this action.`, { caller: account, expectedRole: expected })
  }
  function batchOf(data, batchId) {
    const id = uint(batchId, 'BatchNotFound', 'Batch not found.')
    const batch = data.batches.find((item) => item.id === id)
    if (!batch) fail('BatchNotFound', `Batch #${id} was not found.`, { batchId: id })
    return batch
  }
  function addStep(data, batch, actor, status, note, documentCid = '') {
    batch.status = status
    data.histories[batch.id].push({ status, actor, recordedAt: String(now()), note, documentCid })
    return batch
  }
  function assertStatus(batch, expected) {
    if (batch.status !== expected) fail('InvalidStatus', `This batch must be ${STATUS_LABELS[expected].toLowerCase()} before this action.`, { batchId: batch.id, expected, actual: batch.status })
  }

  function clientFor(accountValue = null) {
    const account = accountValue ? address(accountValue) : null
    function transition(batchId, note, role, previous, nextStatus) {
      return mutate((data) => {
        assertRole(data, account, role)
        const batch = batchOf(data, batchId)
        assertStatus(batch, previous)
        return addStep(data, batch, account, nextStatus, optional(note))
      })
    }
    return Object.freeze({
      mode: 'mock',
      async roles(target) { return roleOf(state, address(target)) },
      async batchCount() { return String(state.batches.length) },
      async getBatch(batchId) { return clone(batchOf(state, batchId)) },
      async getHistory(batchId) { const batch = batchOf(state, batchId); return clone(state.histories[batch.id]) },
      async listBatches() { return clone(state.batches) },

      async assignRole(target, role) {
        return mutate((data) => {
          assertRole(data, account, ROLES.ADMIN)
          const recipient = address(target)
          if (recipient === ZERO_ADDRESS) fail('InvalidAddress', 'The zero address cannot receive a role.')
          if (recipient === MOCK_ADMIN) fail('AdminRoleProtected', 'The demo administrator role is protected.')
          if (!Number.isInteger(role) || role < 2 || role > 6) fail('InvalidAssignableRole', 'Choose one of the five business roles.')
          if (roleOf(data, recipient) === role) fail('RoleUnchanged', 'This account already has that role.')
          data.roles[recipient] = role
          return { account: recipient, role }
        })
      },
      async revokeRole(target) {
        return mutate((data) => {
          assertRole(data, account, ROLES.ADMIN)
          const recipient = address(target)
          if (recipient === ZERO_ADDRESS) fail('InvalidAddress', 'The zero address cannot have a role revoked.')
          if (recipient === MOCK_ADMIN) fail('AdminRoleProtected', 'The demo administrator role is protected.')
          if (roleOf(data, recipient) === ROLES.NONE) fail('RoleNotAssigned', 'This account has no business role to revoke.')
          data.roles[recipient] = ROLES.NONE
          return { account: recipient, role: ROLES.NONE }
        })
      },
      async createBatch(hiveId, floralOrigin, location, quantityGrams, harvestedAt, photoCid) {
        return mutate((data) => {
          assertRole(data, account, ROLES.BEEKEEPER)
          const quantity = uint(quantityGrams, 'InvalidQuantity', 'Quantity must be a positive whole number of grams.')
          const date = uint(harvestedAt, 'InvalidHarvestDate', 'Enter a valid harvest date.')
          if (BigInt(date) > BigInt(now())) fail('InvalidHarvestDate', 'The harvest date cannot be in the future.')
          const id = String(data.batches.length + 1)
          const batch = { id, hiveId: required(hiveId, 'hiveId'), floralOrigin: required(floralOrigin, 'floralOrigin'), location: required(location, 'location'), quantityGrams: quantity, harvestedAt: date, createdBy: account, status: STATUSES.HARVESTED, photoCid: optional(photoCid), certificateCid: '' }
          data.batches.push(batch)
          data.histories[id] = []
          return addStep(data, batch, account, STATUSES.HARVESTED, CREATION_NOTE, batch.photoCid)
        })
      },
      async recordAnalysis(batchId, approved, certificateCid, note) {
        return mutate((data) => {
          assertRole(data, account, ROLES.LABORATORY)
          const batch = batchOf(data, batchId)
          assertStatus(batch, STATUSES.HARVESTED)
          if (typeof approved !== 'boolean') fail('InvalidAnalysis', 'Choose accepted or rejected.')
          const certificate = approved ? required(certificateCid, 'certificateCid') : optional(certificateCid)
          const analysisNote = approved ? optional(note) : required(note, 'note')
          batch.certificateCid = certificate
          return addStep(data, batch, account, approved ? STATUSES.ANALYZED : STATUSES.REJECTED, analysisNote, certificate)
        })
      },
      async recordPackaging(batchId, note) { return transition(batchId, note, ROLES.PROCESSOR, STATUSES.ANALYZED, STATUSES.PACKAGED) },
      async recordDistribution(batchId, note) { return transition(batchId, note, ROLES.DISTRIBUTOR, STATUSES.PACKAGED, STATUSES.DISTRIBUTED) },
      async markForSale(batchId, note) { return transition(batchId, note, ROLES.RETAILER, STATUSES.DISTRIBUTED, STATUSES.FOR_SALE) },
    })
  }

  const readOnlyClient = clientFor()
  return Object.freeze({
    ...readOnlyClient,
    forAccount: clientFor,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
    getSnapshot() { return revision },
    getWarning() { return warning },
    getDemoAccounts() {
      const known = new Map(MOCK_ACCOUNTS.map((item) => [item.address, item.label]))
      return [...new Set([...known.keys(), ...Object.keys(state.roles)])].map((account) => ({ address: account, label: known.get(account) ?? 'Custom demo account', role: roleOf(state, account) }))
    },
    resetDemo() { save(createInitialMockState(now())) },
  })
}

export const contractService = createMockContractService()
