import AppIcon from './AppIcon.jsx'
import { useContractSession } from '../hooks/useContractSession.js'
import { useWallet } from '../hooks/useWallet.js'
import { networkLabel } from '../services/walletService.js'

export default function WalletStatus() {
  const { account, chainId, available, checking, pending, error, notice, connect, disconnect, refresh, clearMessage } = useWallet()
  const { isDemo, transactionPending } = useContractSession()
  const busy = pending || checking || transactionPending
  const accountLabel = account ? `${account.slice(0, 6)}…${account.slice(-4)}` : 'Not connected'
  return <div className="wallet-widget" aria-label="Wallet connection">
    <div className={`wallet-status${account ? ' wallet-connected' : ''}`} aria-label="Wallet status">
      <AppIcon name="wallet" size={20} />
      <div className="wallet-summary"><strong title={account ?? undefined}>{accountLabel}</strong><span>{account ? networkLabel(chainId) : 'MetaMask'}</span></div>
      <button className={`button wallet-button ${account ? 'button-secondary' : 'button-primary'}`} type="button" disabled={busy} onClick={() => void (account ? disconnect() : connect())}>{checking ? 'Checking…' : pending ? 'Waiting…' : account ? 'Disconnect' : 'Connect wallet'}</button>
    </div>
    {account && <small className="wallet-scope-note">{isDemo ? 'Wallet connected · demo roles stay separate' : 'Wallet connected · roles are read from the contract'}</small>}
    {(error || notice) && <div className="wallet-message"><p role={error ? 'alert' : 'status'}>{error || notice}</p><div className="wallet-message-actions">{!available && <a href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer">Install MetaMask</a>}{available && error && <button type="button" disabled={busy} onClick={() => void refresh()}>Retry status</button>}<button type="button" onClick={clearMessage}>Dismiss</button></div></div>}
  </div>
}
