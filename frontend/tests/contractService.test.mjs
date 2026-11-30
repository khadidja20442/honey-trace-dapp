import test from 'node:test'
import assert from 'node:assert/strict'
import { createMockContractService, MOCK_STORAGE_KEY } from '../src/services/mockContractService.js'
import { MOCK_ACCOUNTS, MOCK_ADMIN } from '../src/mock/lots.js'
import { CREATION_NOTE, ROLES, STATUSES, UINT256_MAX } from '../src/config/domain.js'
import { dateToTimestamp, kilogramsToGrams } from '../src/utils/formatters.js'

const NOW = 1800000000
const addr = (n) => MOCK_ACCOUNTS[n].address
function memoryStorage() {
  const values = new Map()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), values }
}
function setup(storage = memoryStorage()) {
  const service = createMockContractService({ storage, now: () => NOW })
  return { service, storage, bee: service.forAccount(addr(1)), lab: service.forAccount(addr(2)), processor: service.forAccount(addr(3)), distributor: service.forAccount(addr(4)), retailer: service.forAccount(addr(5)), admin: service.forAccount(MOCK_ADMIN) }
}
const create = (bee, quantity = '2500') => bee.createBatch('TEST-07', 'Wildflower', 'Saida', quantity, String(NOW - 86400), '')

test('public clients read all six sample states and consistent histories without an account', async () => {
  const { service } = setup()
  assert.equal(await service.batchCount(), '6')
  for (let n = 1; n <= 6; n++) {
    const batch = await service.getBatch(String(n))
    assert.equal(batch.status, n === 6 ? STATUSES.REJECTED : n - 1)
    const history = await service.getHistory(String(n))
    assert.equal(history.length, n === 6 ? 2 : n)
    assert.equal(history.at(-1).status, batch.status)
    assert.equal(history[0].actor, batch.createdBy)
  }
  assert.equal(await service.roles('0x0000000000000000000000000000000000000000'), ROLES.NONE)
})

test('a complete new accepted batch has five authorized history steps and unchanged origin data', async () => {
  const { service, bee, lab, processor, distributor, retailer } = setup()
  const batch = await create(bee)
  assert.equal(batch.id, '7')
  assert.equal((await service.getHistory(batch.id))[0].note, CREATION_NOTE)
  await lab.recordAnalysis(batch.id, true, 'demo-certificate-7', 'Accepted sample')
  await processor.recordPackaging(batch.id, 'Packed')
  await distributor.recordDistribution(batch.id, 'Sent to retailer')
  await retailer.markForSale(batch.id, 'On shelf')
  const final = await service.getBatch(batch.id)
  assert.equal(final.status, STATUSES.FOR_SALE)
  assert.equal(final.quantityGrams, '2500')
  assert.equal(final.createdBy, addr(1))
  assert.equal(final.certificateCid, 'demo-certificate-7')
  const history = await service.getHistory(batch.id)
  assert.deepEqual(history.map((entry) => entry.status), [0, 1, 2, 3, 4])
  assert.deepEqual(history.map((entry) => entry.actor), [1, 2, 3, 4, 5].map(addr))
  assert.ok(history.every((entry) => entry.recordedAt === String(NOW)))
})

test('rejection requires a reason and permanently blocks later workflow steps', async () => {
  const { service, bee, lab, processor } = setup()
  const batch = await create(bee)
  await assert.rejects(lab.recordAnalysis(batch.id, false, '', ''), { code: 'EmptyField' })
  assert.equal((await service.getHistory(batch.id)).length, 1)
  await lab.recordAnalysis(batch.id, false, '', 'Rejected sample')
  await assert.rejects(processor.recordPackaging(batch.id, ''), { code: 'InvalidStatus' })
  await assert.rejects(lab.recordAnalysis(batch.id, true, 'demo-cert', ''), { code: 'InvalidStatus' })
  assert.equal((await service.getHistory(batch.id)).length, 2)
  assert.equal((await service.getBatch(batch.id)).status, STATUSES.REJECTED)
})

test('visitor and wrong-role writes fail without changing records or role assignments', async () => {
  const { service, bee, admin } = setup()
  const before = await service.listBatches()
  const rejected = [
    service.createBatch('h', 'f', 'l', '1', '1', ''),
    service.recordAnalysis('1', true, 'demo-cert', ''),
    service.recordPackaging('2', ''), service.recordDistribution('3', ''), service.markForSale('4', ''),
    service.assignRole(addr(1), ROLES.PROCESSOR), service.revokeRole(addr(1)),
    bee.recordAnalysis('1', true, 'demo-cert', ''), create(admin),
  ]
  await Promise.all(rejected.map((promise) => assert.rejects(promise, { code: 'Unauthorized' })))
  assert.deepEqual(await service.listBatches(), before)
  assert.equal(await service.roles(addr(1)), ROLES.BEEKEEPER)
})

test('creation validates fields, safe integer inputs, quantity bounds and harvest dates atomically', async () => {
  const { service, bee } = setup()
  await assert.rejects(bee.createBatch(' ', 'f', 'l', '1', '1', ''), { code: 'EmptyField' })
  for (const value of ['0', '-1', '1.5', '1e3', (UINT256_MAX + 1n).toString(), Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(create(bee, value), { code: 'InvalidQuantity' })
  }
  await assert.rejects(bee.createBatch('h', 'f', 'l', '1', String(NOW + 1), ''), { code: 'InvalidHarvestDate' })
  await assert.rejects(bee.createBatch('h', 'f', 'l', '1', '0', ''), { code: 'InvalidHarvestDate' })
  assert.equal(await service.batchCount(), '6')
  assert.equal((await create(bee)).id, '7')
})

test('analysis acceptance requires a certificate and steps cannot be skipped or repeated', async () => {
  const { service, lab, processor, distributor, retailer } = setup()
  await assert.rejects(lab.recordAnalysis('1', true, '', ''), { code: 'EmptyField' })
  await assert.rejects(processor.recordPackaging('1', ''), { code: 'InvalidStatus' })
  await assert.rejects(retailer.markForSale('1', ''), { code: 'InvalidStatus' })
  await distributor.recordDistribution('3', '')
  const count = (await service.getHistory('3')).length
  await assert.rejects(distributor.recordDistribution('3', ''), { code: 'InvalidStatus' })
  assert.equal((await service.getHistory('3')).length, count)
})

test('admin can assign and revoke a business role, with authorization taking effect immediately', async () => {
  const { service, admin } = setup()
  const target = '0x0000000000000000000000000000000000000008'
  await admin.assignRole(target, ROLES.DISTRIBUTOR)
  await service.forAccount(target).recordDistribution('3', '')
  await admin.revokeRole(target)
  assert.equal(await service.roles(target), ROLES.NONE)
  await assert.rejects(service.forAccount(target).recordDistribution('3', ''), { code: 'Unauthorized' })
  assert.equal((await service.getHistory('3')).at(-1).actor, target)
})

test('admin protection, zero targets, unchanged roles and invalid role assignment are enforced', async () => {
  const { admin } = setup()
  await assert.rejects(admin.assignRole(MOCK_ADMIN, ROLES.BEEKEEPER), { code: 'AdminRoleProtected' })
  await assert.rejects(admin.revokeRole(MOCK_ADMIN), { code: 'AdminRoleProtected' })
  await assert.rejects(admin.assignRole(`0x${'0'.repeat(40)}`, ROLES.BEEKEEPER), { code: 'InvalidAddress' })
  for (const role of [ROLES.NONE, ROLES.ADMIN, 7, '2']) await assert.rejects(admin.assignRole(addr(1), role), { code: 'InvalidAssignableRole' })
  await assert.rejects(admin.assignRole(addr(1), ROLES.BEEKEEPER), { code: 'RoleUnchanged' })
  await admin.revokeRole(addr(1))
  await assert.rejects(admin.revokeRole(addr(1)), { code: 'RoleNotAssigned' })
})

test('unknown or invalid IDs fail explicitly and returned records cannot mutate the store', async () => {
  const { service } = setup()
  for (const id of ['0', '99999', '-1', 'abc', (UINT256_MAX + 1n).toString()]) {
    await assert.rejects(service.getBatch(id), { code: 'BatchNotFound' })
    await assert.rejects(service.getHistory(id), { code: 'BatchNotFound' })
  }
  const batch = await service.getBatch('1'); batch.location = 'Modified outside service'
  const history = await service.getHistory('1'); history.push({})
  assert.equal((await service.getBatch('1')).location, 'Saida')
  assert.equal((await service.getHistory('1')).length, 1)
})

test('records and role assignments survive reconstruction from browser-like storage', async () => {
  const { bee, admin, storage } = setup()
  const batch = await create(bee)
  await admin.assignRole(addr(6), ROLES.LABORATORY)
  const reopened = setup(storage).service
  assert.equal(await reopened.batchCount(), '7')
  assert.equal((await reopened.getBatch(batch.id)).quantityGrams, '2500')
  assert.equal(await reopened.roles(addr(6)), ROLES.LABORATORY)
})

test('corrupt storage and failed persistence have an explicit recoverable in-memory state', async () => {
  const storage = memoryStorage()
  storage.setItem(MOCK_STORAGE_KEY, '{broken json')
  const recovered = setup(storage)
  assert.equal(await recovered.service.batchCount(), '6')
  assert.match(recovered.service.getWarning(), /could not be read/)
  const failing = setup({ getItem: () => null, setItem: () => { throw new Error('Quota exceeded') } })
  await create(failing.bee)
  assert.equal(await failing.service.batchCount(), '7')
  assert.match(failing.service.getWarning(), /could not be saved/)
})

test('quantities retain uint256 precision and concurrent local creations get unique IDs', async () => {
  const { bee, service } = setup()
  const large = await create(bee, UINT256_MAX.toString())
  assert.equal(large.quantityGrams, UINT256_MAX.toString())
  const batches = await Promise.all(Array.from({ length: 10 }, () => create(bee)))
  assert.equal(new Set(batches.map((batch) => batch.id)).size, 10)
  assert.equal(await service.batchCount(), '17')
})

test('reset restores samples while preserving unrelated browser storage', async () => {
  const { bee, service, storage, admin } = setup()
  storage.setItem('unrelated-key', 'keep me')
  await create(bee)
  await admin.revokeRole(addr(1))
  service.resetDemo()
  assert.equal(await service.batchCount(), '6')
  assert.equal(await service.roles(addr(1)), ROLES.BEEKEEPER)
  assert.equal(storage.getItem('unrelated-key'), 'keep me')
})

test('kilogram conversion is exact and invalid calendar dates do not roll over', () => {
  assert.equal(kilogramsToGrams('2.5'), '2500')
  assert.equal(kilogramsToGrams('0.001'), '1')
  assert.equal(kilogramsToGrams('9007199254740993.001'), '9007199254740993001')
  for (const value of ['0', '-1', '1.0001', '1e3', '2,5']) assert.throws(() => kilogramsToGrams(value))
  assert.equal(dateToTimestamp('2026-11-22'), String(Date.UTC(2026, 10, 22) / 1000))
  assert.throws(() => dateToTimestamp('2026-02-31'))
})
