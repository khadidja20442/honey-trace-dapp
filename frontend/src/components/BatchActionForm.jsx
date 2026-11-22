import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ROLES, ROLE_LABELS, WORKSPACES } from '../config/domain.js'
import { useMockSession } from '../hooks/useMockSession.js'
import { dateToTimestamp, kilogramsToGrams } from '../utils/formatters.js'

export default function BatchActionForm({ workspace, batches, actionLabel }) {
  const { role, service } = useMockSession()
  const config = WORKSPACES[workspace]
  const allowed = role === config.role
  const [approved, setApproved] = useState(true)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const isCreate = config.role === ROLES.BEEKEEPER
  const isAnalysis = config.role === ROLES.LABORATORY
  const today = new Date().toISOString().slice(0, 10)

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending || !allowed) return
    const form = event.currentTarget
    const fields = new FormData(form)
    setPending(true)
    setFeedback(null)
    try {
      let batch
      if (isCreate) {
        batch = await service.createBatch(fields.get('hiveId'), fields.get('floralOrigin'), fields.get('location'), kilogramsToGrams(fields.get('quantityKg')), dateToTimestamp(fields.get('harvestDate')), fields.get('photoCid'))
      } else {
        if (!fields.get('batchId')) throw new Error('Choose a batch before recording this step.')
        batch = isAnalysis
          ? await service.recordAnalysis(fields.get('batchId'), approved, fields.get('certificateCid'), fields.get('note'))
          : await service[config.method](fields.get('batchId'), fields.get('note'))
      }
      form.reset()
      setApproved(true)
      setFeedback({ success: true, message: `Demo batch #${batch.id} saved locally.`, batchId: batch.id })
    } catch (error) { setFeedback({ success: false, message: error.message }) }
    finally { setPending(false) }
  }

  return (
    <section className="panel mock-action-panel" aria-labelledby="batch-action-heading"><div className="panel-heading"><h2 id="batch-action-heading">{actionLabel}</h2><span className="badge">Local simulation</span></div>
      {!allowed && <p className="mock-access-note">Select a demo {ROLE_LABELS[config.role].toLowerCase()} account in the toolbar to use this form.</p>}
      {!isCreate && allowed && !batches.length && <p className="mock-access-note">No batch is currently eligible for this step.</p>}
      <form className="mock-form" onSubmit={handleSubmit} noValidate>
        <fieldset disabled={!allowed || pending || (!isCreate && !batches.length)}>
          {isCreate ? <div className="mock-form-grid"><label>Hive reference<input name="hiveId" placeholder="e.g. SAI-07" required /></label><label>Floral origin<input name="floralOrigin" placeholder="e.g. Wildflower" required /></label><label>Harvest location<input name="location" placeholder="e.g. Saida" required /></label><label>Quantity (kg)<input name="quantityKg" inputMode="decimal" placeholder="e.g. 2.5" required /></label><label>Harvest date (UTC)<input type="date" name="harvestDate" max={today} defaultValue={today} required /></label><label>Photo reference (optional)<input name="photoCid" placeholder="e.g. demo-photo-7" /></label></div> : <>
            <label>Eligible batch<select name="batchId" defaultValue="" required><option value="">Choose a batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>#{batch.id} — {batch.floralOrigin}, {batch.location}</option>)}</select></label>
            {isAnalysis && <><fieldset className="mock-analysis-choice"><legend>Analysis result</legend><label><input type="radio" name="approved" value="true" checked={approved} onChange={() => setApproved(true)} />Accepted</label><label><input type="radio" name="approved" value="false" checked={!approved} onChange={() => setApproved(false)} />Rejected</label></fieldset><label>Certificate reference {approved ? '(required)' : '(optional)'}<input name="certificateCid" placeholder="e.g. demo-certificate-7" /></label></>}
            <label>{isAnalysis && !approved ? 'Reason for rejection (required)' : 'Note (optional)'}<textarea name="note" rows="2" placeholder="Add a handling note" /></label>
          </>}
          <p className="mock-reference-note">References are demo text only. This form does not upload files to IPFS.</p>
          <button className="button button-primary" type="submit">{pending ? 'Saving locally…' : actionLabel}</button>
        </fieldset>
        {feedback && <p role={feedback.success ? 'status' : 'alert'} className={feedback.success ? 'mock-success' : 'form-error'}>{feedback.message}{feedback.batchId && <> <Link to={`/lot/${feedback.batchId}`}>View batch</Link></>}</p>}
      </form>
    </section>
  )
}
