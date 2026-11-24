import { ROLE_LABELS } from '../config/domain.js'
import { useContractSession } from '../hooks/useContractSession.js'
import { shortAddress } from '../utils/formatters.js'
import AppIcon from './AppIcon.jsx'

export default function NetworkControls() {
  const session = useContractSession()
  const { isDemo, account, accounts, role, roleLoading, transactionPending } = session
  return <div className="mock-controls">
    <div className="mock-controls-actions">
      <label htmlFor="data-source"><span>Data source</span><select id="data-source" value={session.mode} disabled={transactionPending} onChange={(event) => session.setMode(event.target.value)}><option value="blockchain">Blockchain · ID {session.expectedChainId}</option><option value="mock">Demo · local simulation</option></select></label>
      {isDemo ? <><label htmlFor="demo-actor"><span>Demo actor</span><select id="demo-actor" value={account ?? ''} onChange={(event) => session.setAccount(event.target.value || null)}><option value="">Visitor — read only</option>{accounts.map((actor) => <option value={actor.address} key={actor.address}>{actor.label} — {ROLE_LABELS[actor.role]} ({shortAddress(actor.address)})</option>)}</select></label><button className="button button-secondary demo-reset" type="button" title="Reset demo data" aria-label="Reset demo data" onClick={() => { if (window.confirm('Reset the local demo? This does not change the blockchain.')) session.resetDemo() }}><AppIcon name="reset" size={17} /></button></> : <><label htmlFor="chain-network"><span>Network</span><select id="chain-network" value={session.network} disabled={transactionPending} onChange={(event) => session.setNetwork(event.target.value)}>{Object.entries(session.networks).map(([name, config]) => <option key={name} value={name}>{config.label}</option>)}</select></label><div className="chain-role"><span>Contract role</span><strong>{roleLoading ? 'Reading role…' : ROLE_LABELS[role]}</strong></div><button className="button button-secondary demo-reset" type="button" disabled={transactionPending} aria-label="Refresh blockchain records" title="Refresh blockchain records" onClick={session.refresh}><AppIcon name="reset" size={17} /></button></>}
    </div>
    {session.warning && <p className="mock-storage-warning" role="alert">{session.warning}</p>}
  </div>
}
