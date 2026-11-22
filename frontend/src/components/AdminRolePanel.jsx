import { useState } from 'react'
import { ROLES, ROLE_LABELS } from '../config/domain.js'
import { useMockSession } from '../hooks/useMockSession.js'
import { MOCK_ADMIN } from '../mock/lots.js'

export default function AdminRolePanel() {
  const { role, accounts, service } = useMockSession()
  const allowed = role === ROLES.ADMIN
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)
  async function run(action) {
    if (pending) return
    setPending(true); setFeedback(null)
    try { await action(); setFeedback({ success: true, message: 'Demo role assignment saved locally.' }) }
    catch (error) { setFeedback({ success: false, message: error.message }) }
    finally { setPending(false) }
  }
  function handleSubmit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    void run(() => service.assignRole(String(fields.get('account')).trim(), Number(fields.get('role'))))
  }
  return <section className="panel"><div className="panel-heading"><h2>Demo role assignments</h2><span className="badge">Local simulation</span></div>{!allowed && <p className="mock-access-note">Select the demo admin account to change business roles.</p>}
    <form className="mock-form" onSubmit={handleSubmit} noValidate><fieldset disabled={!allowed || pending}><div className="mock-form-grid"><label>Wallet address<input name="account" placeholder="0x…" autoComplete="off" required /></label><label>Business role<select name="role" defaultValue="2">{ROLE_LABELS.slice(2).map((label, n) => <option key={label} value={n + 2}>{label}</option>)}</select></label></div><button className="button button-primary" type="submit">Assign role</button></fieldset></form>
    {feedback && <p role={feedback.success ? 'status' : 'alert'} className={feedback.success ? 'mock-success' : 'form-error'}>{feedback.message}</p>}
    <div className="mock-table-wrap"><table className="mock-table"><thead><tr><th scope="col">Demo account</th><th scope="col">Current role</th><th scope="col">Action</th></tr></thead><tbody>{accounts.map((actor) => <tr key={actor.address}><td>{actor.label}<code className="mock-address">{actor.address}</code></td><td>{ROLE_LABELS[actor.role]}</td><td><button className="button button-secondary" type="button" disabled={!allowed || pending || actor.address === MOCK_ADMIN || actor.role === ROLES.NONE} onClick={() => void run(() => service.revokeRole(actor.address))}>Revoke role</button></td></tr>)}</tbody></table></div>
  </section>
}
