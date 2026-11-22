import { Link, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import { normalizeBatchId } from '../utils/batchId.js'

export default function PublicBatchPage() {
  const { id } = useParams()
  const batchId = normalizeBatchId(id)

  if (!batchId) {
    return <><PageHeader eyebrow="Public traceability" title="Invalid batch ID" description="A batch number must be a valid positive whole number." /><Link className="button button-primary" to="/traceability">Search for a batch</Link></>
  }

  return (
    <>
      <PageHeader eyebrow="Public traceability" title={`Batch #${batchId}`} description="A public view of the batch origin, analysis and recorded journey."><span className="badge">Read-only</span></PageHeader>
      <section className="panel batch-preview"><span className="empty-mark" aria-hidden="true">#</span><h2>Batch record not loaded</h2><p>This preview opens the traceability route. It has no connected data source, so the batch information and history are not available yet.</p><p className="text-subtle">The batch number has not been verified against a contract.</p><Link className="button button-secondary" to="/traceability">Search another batch</Link></section>
    </>
  )
}
