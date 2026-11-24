import { ROLE_LABELS, STATUS_LABELS } from '../config/domain.js'

export class ContractServiceError extends Error {
  constructor(code, message, details = {}) { super(message); this.name = 'ContractServiceError'; this.code = code; this.details = details }
}
export function contractError(error, abiInterface) {
  if (error instanceof ContractServiceError) return error
  const nested = error?.info?.error ?? error?.error ?? error?.cause
  const code = error?.code
  if (code === 'ACTION_REJECTED' || Number(code) === 4001 || Number(nested?.code) === 4001) return new ContractServiceError('UserRejected', 'The MetaMask request was cancelled. No confirmed change was recorded.')
  if (Number(code) === -32002 || Number(nested?.code) === -32002) return new ContractServiceError('RequestPending', 'A MetaMask request is already open. Complete or cancel it in the extension.')
  if (code === 'INSUFFICIENT_FUNDS') return new ContractServiceError(code, 'This account does not have enough test ETH to pay the network fee.')
  let parsed = error?.revert
  for (const data of [error?.data, nested?.data, nested?.data?.data, error?.data?.originalError?.data]) {
    if (parsed) break
    if (typeof data === 'string') { try { parsed = abiInterface?.parseError(data) } catch { /* Not ABI-encoded revert data. */ } }
  }
  // ethers Result throws on an out-of-range index, unlike a plain array.
  const args = Array.from(parsed?.args ?? [])
  const messages = {
    Unauthorized: `This action requires the ${ROLE_LABELS[Number(args[1])] ?? 'authorized'} role. Select its assigned MetaMask account.`,
    InvalidAddress: 'Enter a valid non-zero wallet address.',
    InvalidAssignableRole: 'Choose one of the five business roles.',
    AdminRoleProtected: 'The administrator role is protected.',
    RoleNotAssigned: 'This account has no business role to revoke.',
    RoleUnchanged: 'This account already has that role.',
    BatchNotFound: `Batch #${args[0] ?? ''} was not found on this deployment.`,
    InvalidStatus: `This batch must be ${STATUS_LABELS[Number(args[1])]?.toLowerCase() ?? 'in the required state'} before this action. Refresh the records.`,
    InvalidQuantity: 'Quantity must be a positive whole number of grams.',
    InvalidHarvestDate: 'Enter a valid harvest date that is not in the future.',
    EmptyField: `${args[0] ?? 'This field'} is required.`,
  }
  if (parsed && messages[parsed.name]) return new ContractServiceError(parsed.name, messages[parsed.name])
  if (code === 'CALL_EXCEPTION') return new ContractServiceError('ContractReverted', 'The contract rejected this operation. Refresh the records and check the account role and batch status.')
  if (code === 'TRANSACTION_REPLACED') return new ContractServiceError('TransactionCancelled', 'The transaction was cancelled or replaced in MetaMask. Check its activity before submitting again.')
  return new ContractServiceError('RpcUnavailable', 'The blockchain request could not be completed. Check Hardhat, the RPC URL and your network, then refresh. If a transaction hash is shown, check its receipt before retrying.')
}
