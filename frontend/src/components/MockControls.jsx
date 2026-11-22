import { ROLE_LABELS } from '../config/domain.js'
import { useMockSession } from '../hooks/useMockSession.js'
import { shortAddress } from '../utils/formatters.js'
import AppIcon from './AppIcon.jsx'

export default function MockControls() {
  const { account, setAccount, accounts, resetDemo, warning } = useMockSession()
  function handleReset() {
    if (window.confirm('Reset the local demo? This removes your demo batches and role changes.')) resetDemo()
  }
  return (
    <div className="mock-controls">
      <div className="mock-controls-copy"><strong><span className="demo-dot" />Demo mode</strong></div>
      <div className="mock-controls-actions"><label htmlFor="demo-actor"><span>Demo actor</span><select id="demo-actor" value={account ?? ''} onChange={(event) => setAccount(event.target.value || null)}><option value="">Visitor — read only</option>{accounts.map((actor) => <option value={actor.address} key={actor.address}>{actor.label} — {ROLE_LABELS[actor.role]} ({shortAddress(actor.address)})</option>)}</select></label><button type="button" className="button button-secondary demo-reset" aria-label="Reset demo data" title="Reset demo data" onClick={handleReset}><AppIcon name="reset" size={17} /></button></div>
      {warning && <p className="mock-storage-warning" role="alert">{warning}</p>}
    </div>
  )
}
