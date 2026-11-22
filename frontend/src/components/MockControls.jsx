import { ROLE_LABELS } from '../config/domain.js'
import { useMockSession } from '../hooks/useMockSession.js'
import { shortAddress } from '../utils/formatters.js'

export default function MockControls() {
  const { account, setAccount, accounts, resetDemo, warning } = useMockSession()
  function handleReset() {
    if (window.confirm('Reset the local demo? This removes your demo batches and role changes.')) resetDemo()
  }
  return (
    <div className="mock-controls">
      <div className="mock-controls-copy"><strong>Demo mode</strong><span>Local sample data · no blockchain transactions or wallet signatures.</span><small>Try sample batch IDs 1–6. New records stay in this browser.</small></div>
      <div className="mock-controls-actions"><label htmlFor="demo-actor">Demo actor<select id="demo-actor" value={account ?? ''} onChange={(event) => setAccount(event.target.value || null)}><option value="">Visitor — read only</option>{accounts.map((actor) => <option value={actor.address} key={actor.address}>{actor.label} — {ROLE_LABELS[actor.role]} ({shortAddress(actor.address)})</option>)}</select></label><button type="button" className="button button-secondary" onClick={handleReset}>Reset demo data</button></div>
      {warning && <p className="mock-storage-warning" role="alert">{warning}</p>}
    </div>
  )
}
