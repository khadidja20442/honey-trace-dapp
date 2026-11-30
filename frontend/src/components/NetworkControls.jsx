import { ROLE_LABELS } from '../config/domain.js'
import { useContractSession } from '../hooks/useContractSession.js'
import { useWallet } from '../hooks/useWallet.js'
import { shortAddress } from '../utils/formatters.js'
import AppIcon from './AppIcon.jsx'
import './NetworkControls.css'

function SelectField({ id, label, icon, children, ...props }) {
  return (
    <label className="network-control-field" htmlFor={id}>
      <span>{label}</span>
      <span className="network-select">
        <AppIcon name={icon} size={17} className="network-select-icon" />
        <select id={id} {...props}>{children}</select>
        <svg className="network-select-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </label>
  )
}

export default function NetworkControls() {
  const session = useContractSession()
  const wallet = useWallet()
  const { isDemo, account, accounts, role, roleStatus, transactionPending } = session
  const busy = transactionPending || wallet.pending || wallet.checking
  const labels = {
    disconnected: 'Connect wallet',
    'wrong-network': 'Wrong wallet network',
    loading: 'Reading role…',
    error: 'Role unavailable',
    unassigned: 'No assigned role',
  }

  return (
    <div className="mock-controls network-controls">
      <div className="mock-controls-actions network-controls-actions">
        <SelectField id="data-source" label="Data source" icon="layers"
          value={session.mode} disabled={busy}
          onChange={(event) => session.setMode(event.target.value)}>
          <option value="blockchain">Blockchain</option>
          <option value="mock">Demo mode</option>
        </SelectField>

        {isDemo ? (
          <SelectField id="demo-actor" label="Demo actor" icon="hive"
            value={account ?? ''} disabled={busy}
            onChange={(event) => session.setAccount(event.target.value || null)}>
            <option value="">Visitor — read only</option>
            {accounts.map((actor) => (
              <option value={actor.address} key={actor.address}>
                {actor.label} — {ROLE_LABELS[actor.role]} ({shortAddress(actor.address)})
              </option>
            ))}
          </SelectField>
        ) : (
          <>
            <SelectField id="chain-network" label="Network" icon="route"
              value={session.network} disabled={busy}
              onChange={(event) => session.setNetwork(event.target.value)}>
              {Object.entries(session.networks).map(([name, config]) => (
                <option key={name} value={name}>{config.label}</option>
              ))}
            </SelectField>

            <div className="chain-role network-role">
              <span>Contract role</span>
              <strong>
                <span className="network-role-dot" aria-hidden="true" />
                {labels[roleStatus] || ROLE_LABELS[role]}
              </strong>
            </div>
          </>
        )}

        <button className="button button-secondary demo-reset network-refresh"
          type="button" disabled={busy}
          aria-label={isDemo ? 'Reset demo data' : 'Refresh blockchain records'}
          title={isDemo ? 'Reset demo data' : 'Refresh blockchain records'}
          onClick={() => {
            if (!isDemo) session.refresh()
            else if (window.confirm('Reset the local demo? This does not change the blockchain.')) session.resetDemo()
          }}>
          <AppIcon name="reset" size={18} />
        </button>

        {!isDemo && session.wrongNetwork && (
          <button className="button button-primary network-switch" type="button"
            disabled={busy || !session.networks[session.network].rpcUrl}
            onClick={() => void session.switchWalletNetwork()}>
            Switch wallet network
          </button>
        )}
      </div>
      {session.warning && <p className="mock-storage-warning" role="alert">{session.warning}</p>}
    </div>
  )
}
