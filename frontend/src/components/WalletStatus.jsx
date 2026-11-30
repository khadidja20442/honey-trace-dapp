import AppIcon from './AppIcon.jsx'
import { useContractSession } from '../hooks/useContractSession.js'
import { useWallet } from '../hooks/useWallet.js'
import { networkLabel } from '../services/walletService.js'

export default function WalletStatus() {
  const wallet = useWallet()
  const session = useContractSession()

  const {
    account,
    chainId,
    available,
    checking,
    pending,
    error,
  } = wallet

  const busy =
    pending ||
    checking ||
    session.transactionPending

  const accountLabel = account
    ? `${account.slice(0, 6)}…${account.slice(-4)}`
    : 'Not connected'

  return (
    <div
      className="wallet-widget"
      aria-label="Wallet connection"
    >
      <div
        className={`wallet-status${
          account ? ' wallet-connected' : ''
        }`}
      >
        <AppIcon name="wallet" size={20} />

        <div className="wallet-summary">
          <strong title={account ?? undefined}>
            {accountLabel}
          </strong>

          <span>
            {account
              ? networkLabel(chainId).split(' · ID ')[0]
              : 'MetaMask'}
          </span>
        </div>

        {account && (
          <button
            className="button button-secondary wallet-button"
            type="button"
            disabled={busy}
            aria-label="Manage connected accounts"
            title="Manage connected accounts"
            onClick={() => void wallet.changeAccounts()}
          >
            Accounts
          </button>
        )}

        <button
          className={`button wallet-button ${
            account
              ? 'button-secondary'
              : 'button-primary'
          }`}
          type="button"
          disabled={busy}
          onClick={() =>
            void (
              account
                ? wallet.disconnect()
                : wallet.connect()
            )
          }
        >
          {checking
            ? 'Checking…'
            : pending
              ? 'Waiting…'
              : account
                ? 'Disconnect'
                : 'Connect wallet'}
        </button>
      </div>

      {error && (
        <div className="wallet-message">
          <p role="alert">{error}</p>

          <div className="wallet-message-actions">
            {!available && (
              <a
                href="https://metamask.io/download/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Install MetaMask
              </a>
            )}

            {available && error && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void wallet.refresh()
                }
              >
                Retry status
              </button>
            )}

            <button
              type="button"
              onClick={wallet.clearMessage}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}