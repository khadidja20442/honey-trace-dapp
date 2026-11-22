import { CREATION_NOTE, ROLES, STATUSES } from '../config/domain.js'

export const MOCK_ACCOUNTS = [
  { address: '0x0000000000000000000000000000000000000001', label: 'Demo admin', initialRole: ROLES.ADMIN },
  { address: '0x0000000000000000000000000000000000000002', label: 'Demo beekeeper', initialRole: ROLES.BEEKEEPER },
  { address: '0x0000000000000000000000000000000000000003', label: 'Demo laboratory', initialRole: ROLES.LABORATORY },
  { address: '0x0000000000000000000000000000000000000004', label: 'Demo processor', initialRole: ROLES.PROCESSOR },
  { address: '0x0000000000000000000000000000000000000005', label: 'Demo distributor', initialRole: ROLES.DISTRIBUTOR },
  { address: '0x0000000000000000000000000000000000000006', label: 'Demo retailer', initialRole: ROLES.RETAILER },
  { address: '0x0000000000000000000000000000000000000007', label: 'Second demo beekeeper', initialRole: ROLES.BEEKEEPER },
]

export const MOCK_ADMIN = MOCK_ACCOUNTS[0].address

export function createInitialMockState(nowSeconds = Math.floor(Date.now() / 1000)) {
  const examples = [
    ['SAI-01', 'Wildflower', 'Saida', '20000', STATUSES.HARVESTED],
    ['BLI-02', 'Orange blossom', 'Blida', '12500', STATUSES.ANALYZED],
    ['TIZ-03', 'Mountain flora', 'Tizi Ouzou', '15000', STATUSES.PACKAGED],
    ['BEJ-04', 'Eucalyptus', 'Bejaia', '18000', STATUSES.DISTRIBUTED],
    ['JIJ-05', 'Forest flora', 'Jijel', '10000', STATUSES.FOR_SALE],
    ['MED-06', 'Rosemary', 'Medea', '8000', STATUSES.REJECTED],
  ]
  const histories = {}
  const batches = examples.map(([hiveId, floralOrigin, location, quantityGrams, status], index) => {
    const id = String(index + 1)
    const harvestedAt = String(Math.max(1, nowSeconds - (10 + index) * 86400))
    const createdBy = MOCK_ACCOUNTS[index === 5 ? 6 : 1].address
    const photoCid = index === 0 ? 'demo-photo-1' : ''
    const certificateCid = status === STATUSES.HARVESTED ? '' : `demo-certificate-${id}`
    const path = status === STATUSES.REJECTED ? [STATUSES.HARVESTED, STATUSES.REJECTED] : Array.from({ length: status + 1 }, (_, n) => n)
    histories[id] = path.map((step, position) => ({
      status: step,
      actor: position === 0 ? createdBy : MOCK_ACCOUNTS[step === STATUSES.REJECTED ? 2 : step + 1].address,
      recordedAt: String(Number(harvestedAt) + position * 3600),
      note: position === 0 ? CREATION_NOTE : step === STATUSES.REJECTED ? 'Sample analysis outside the accepted range.' : 'Sample handling step recorded.',
      documentCid: position === 0 ? photoCid : step === STATUSES.ANALYZED || step === STATUSES.REJECTED ? certificateCid : '',
    }))
    return { id, hiveId, floralOrigin, location, quantityGrams, harvestedAt, createdBy, status, photoCid, certificateCid }
  })
  return { schemaVersion: 1, batches, histories, roles: Object.fromEntries(MOCK_ACCOUNTS.map((actor) => [actor.address, actor.initialRole])) }
}
