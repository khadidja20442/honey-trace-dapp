import AppIcon from './AppIcon.jsx'

export default function WalletStatus({ address = null, role = 'Visitor' }) {
  const accountLabel = address ? `${address.slice(0, 6)}…${address.slice(-4)}` : 'Not connected'
  return (
    <div className="wallet-status" aria-label="Wallet status">
      <AppIcon name="wallet" size={20} />
      <div><strong>{accountLabel}</strong><span>{role}</span></div>
    </div>
  )
}
