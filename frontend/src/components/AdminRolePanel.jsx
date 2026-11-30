import { useState } from 'react'
import { ROLES, ROLE_LABELS } from '../config/domain.js'
import { useContractSession } from '../hooks/useContractSession.js'
import { MOCK_ADMIN } from '../mock/lots.js'

export default function AdminRolePanel() {
  const { role, accounts, service, isDemo, writeEnabled } = useContractSession()
  const allowed = writeEnabled && role === ROLES.ADMIN
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [lookup, setLookup] = useState(null)
  async function run(action, message) {
    if (pending) return
    setPending(true); setFeedback(null)
    try {
      const result = await action()
      setLookup(null)
      setFeedback({ success: true, message: result.refreshWarning || message })
    } catch (error) { setFeedback({ success: false, message: error.message }) }
    finally { setPending(false) }
  }
  function handleSubmit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const account = String(fields.get('account')).trim()
    const action = event.nativeEvent.submitter?.value || 'assign'
    if (action === 'lookup') {
      setPending(true); setFeedback(null)
      service.roles(account).then((foundRole) => setLookup({ account, role: foundRole })).catch((error) => { setLookup(null); setFeedback({ success: false, message: error.message }) }).finally(() => setPending(false))
      return
    }
    if (!allowed) return
    void run(() => action === 'revoke' ? service.revokeRole(account) : service.assignRole(account, Number(fields.get('role'))), isDemo ? 'Demo role assignment saved locally.' : 'Role change confirmed on the blockchain.')
  }
  return <section className="panel"><div className="panel-heading"><h2>{isDemo ? 'Demo role assignments' : 'Contract role assignments'}</h2><span className="badge">{isDemo ? 'Local simulation' : 'Blockchain transaction'}</span></div>
    {!allowed && <p className="mock-access-note">{isDemo ? 'Select the demo admin account to change business roles.' : 'Connect the deployer account on the configured network to assign or revoke roles. Public role lookup does not require a wallet.'}</p>}
    <form className="mock-form" onSubmit={handleSubmit} noValidate><fieldset disabled={pending}><div className="mock-form-grid"><label>Wallet address<input name="account" placeholder="0x…" autoComplete="off" required /></label><label>Business role<select name="role" defaultValue="2" disabled={!allowed}>{ROLE_LABELS.slice(2).map((label, n) => <option key={label} value={n + 2}>{label}</option>)}</select></label></div><div className="chain-actions"><button className="button button-primary" type="submit" name="action" value="assign" disabled={!allowed}>Assign role</button><button className="button button-secondary" type="submit" name="action" value="revoke" disabled={!allowed}>Revoke role</button><button className="button button-secondary" type="submit" name="action" value="lookup">Check role</button></div></fieldset></form>
    {lookup && <p role="status">Role for <code className="mock-address">{lookup.account}</code>: <strong>{ROLE_LABELS[lookup.role]}</strong></p>}
    {feedback && <p role={feedback.success ? 'status' : 'alert'} className={feedback.success ? 'mock-success' : 'form-error'}>{feedback.message}</p>}
    {isDemo && <div className="mock-table-wrap"><table className="mock-table"><thead><tr><th scope="col">Demo account</th><th scope="col">Current role</th><th scope="col">Action</th></tr></thead><tbody>{accounts.map((actor) => <tr key={actor.address}><td>{actor.label}<code className="mock-address">{actor.address}</code></td><td>{ROLE_LABELS[actor.role]}</td><td><button className="button button-secondary" type="button" disabled={!allowed || pending || actor.address === MOCK_ADMIN || actor.role === ROLES.NONE} onClick={() => void run(() => service.revokeRole(actor.address), 'Demo role assignment saved locally.')}>Revoke role</button></td></tr>)}</tbody></table></div>}
  </section>
}
