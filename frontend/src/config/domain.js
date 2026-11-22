export const ROLES = Object.freeze({ NONE: 0, ADMIN: 1, BEEKEEPER: 2, LABORATORY: 3, PROCESSOR: 4, DISTRIBUTOR: 5, RETAILER: 6 })
export const STATUSES = Object.freeze({ HARVESTED: 0, ANALYZED: 1, PACKAGED: 2, DISTRIBUTED: 3, FOR_SALE: 4, REJECTED: 5 })
export const ROLE_LABELS = ['Visitor', 'Administrator', 'Beekeeper', 'Laboratory', 'Processor', 'Distributor', 'Retailer']
export const STATUS_LABELS = ['Harvested', 'Analyzed', 'Packaged', 'Distributed', 'For sale', 'Rejected']
export const UINT256_MAX = (1n << 256n) - 1n
export const CREATION_NOTE = 'Création du lot'

export const WORKSPACES = {
  Beekeeper: { role: ROLES.BEEKEEPER },
  Laboratory: { role: ROLES.LABORATORY, status: STATUSES.HARVESTED },
  Processor: { role: ROLES.PROCESSOR, status: STATUSES.ANALYZED, method: 'recordPackaging' },
  Distributor: { role: ROLES.DISTRIBUTOR, status: STATUSES.PACKAGED, method: 'recordDistribution' },
  Retailer: { role: ROLES.RETAILER, status: STATUSES.DISTRIBUTED, method: 'markForSale' },
}
