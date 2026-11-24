import { useContractSession } from '../hooks/useContractSession.js'

export default function ChainStatus() {
  const { isDemo, wrongNetwork, expectedChainId, roleError, transaction, contractAddress, networkLabel } = useContractSession()
  if (isDemo) return <p className="chain-banner" role="note">Demo data is stored in this browser. Actions in this mode do not submit blockchain transactions.</p>
  return <div className="chain-status">
    {wrongNetwork && <p className="chain-banner form-error" role="alert">Switch MetaMask to chain ID {expectedChainId} to submit transactions. Public records still use the configured RPC network.</p>}
    {roleError && <p className="chain-banner form-error" role="alert">{roleError}</p>}
    {transaction.state !== 'idle' && <div className={`chain-banner${transaction.state === 'failed' ? ' form-error' : ''}`} role={transaction.state === 'failed' ? 'alert' : 'status'}><strong>{transaction.message}</strong>{transaction.hash && <code className="transaction-hash">Transaction: {transaction.hash}</code>}</div>}
    <p className="chain-deployment">Contract <code>{contractAddress || 'Local deployment not generated yet'}</code> · {networkLabel} · Chain {expectedChainId}</p>
  </div>
}
