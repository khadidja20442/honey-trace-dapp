import { Link } from 'react-router-dom'
import { useContractSession } from '../hooks/useContractSession.js'

export default function ChainStatus() {
  const {
    isDemo,
    wrongNetwork,
    expectedChainId,
    roleStatus,
    roleError,
    transaction,
    networkLabel,
    account,
  } = useContractSession()

  if (isDemo) {
    return (
      <p className="chain-banner" role="note">
        Demo data is stored in this browser. Actions in this
        mode do not submit blockchain transactions.
      </p>
    )
  }

  return (
    <div className="chain-status">
      {wrongNetwork && (
        <p
          className="chain-banner form-error"
          role="alert"
        >
          The app uses {networkLabel} (chain {expectedChainId}).
          {' '}
          Click Switch wallet network and approve the request
          in MetaMask.
        </p>
      )}

      {roleError && (
        <p
          className="chain-banner form-error"
          role="alert"
        >
          {roleError}
        </p>
      )}

      {roleStatus === 'unassigned' && (
        <p className="chain-banner" role="status">
          Connected wallet{' '}

          <code style={{ overflowWrap: 'anywhere' }}>
            {account}
          </code>

          {' '}has no assigned role on {networkLabel}.
          {' '}
          Share this public address with the contract
          administrator. They can grant access from{' '}

          <Link to="/admin">Administration</Link>.

          {' '}You can still read public records.
        </p>
      )}

      {transaction.state !== 'idle' && (
        <div
          className={`chain-banner${
            transaction.state === 'failed'
              ? ' form-error'
              : ''
          }`}
          role={
            transaction.state === 'failed'
              ? 'alert'
              : 'status'
          }
        >
          <strong>{transaction.message}</strong>

          {transaction.hash && (
            <code className="transaction-hash">
              Transaction: {transaction.hash}
            </code>
          )}
        </div>
      )}

    </div>
  )
}