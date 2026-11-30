import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import BatchDocuments from '../components/BatchDocuments.jsx'
import BatchQrCode from '../components/BatchQrCode.jsx'
import { normalizeBatchId } from '../utils/batchId.js'
import { useContractSession } from '../hooks/useContractSession.js'
import {
  formatDate,
  formatKilograms,
  historyNote,
} from '../utils/formatters.js'
import { STATUSES, STATUS_LABELS } from '../config/domain.js'

export default function PublicBatchPage() {
  const { id } = useParams()
  const batchId = normalizeBatchId(id)
  const { service, revision, isDemo } = useContractSession()
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!batchId) return undefined

    let active = true

    Promise.all([
      service.getBatch(batchId),
      service.getHistory(batchId),
    ])
      .then(([batch, history]) => {
        if (active) {
          setResult({
            batchId,
            revision,
            service,
            batch,
            history,
          })
        }
      })
      .catch((error) => {
        if (active) {
          setResult({
            batchId,
            revision,
            service,
            error,
          })
        }
      })

    return () => {
      active = false
    }
  }, [batchId, revision, service])

  if (!batchId) {
    return (
      <>
        <PageHeader
          eyebrow="Public traceability"
          title="Invalid batch ID"
          description="A batch number must be a valid positive whole number."
        />

        <Link
          className="button button-primary"
          to="/traceability"
        >
          Search for a batch
        </Link>
      </>
    )
  }

  const ready =
    result?.batchId === batchId &&
    result.revision === revision &&
    result.service === service

  return (
    <>
      <PageHeader
        eyebrow={
          isDemo
            ? 'Public demo traceability'
            : 'Public blockchain traceability'
        }
        title={`Batch #${batchId}`}
        description={
          isDemo
            ? 'Local sample data — not a verified blockchain record.'
            : 'Records read directly from the deployed contract. No wallet connection is required.'
        }
      >
        <span className="badge">Read-only</span>
      </PageHeader>

      {!ready ? (
        <p role="status" className="mock-loading">
          Loading recorded history…
        </p>
      ) : result.error ? (
        <section className="panel batch-preview">
          <h2>
            {result.error.code === 'BatchNotFound'
              ? 'Batch not found'
              : 'Record unavailable'}
          </h2>

          <p role="alert">{result.error.message}</p>

          <Link
            className="button button-secondary"
            to="/traceability"
          >
            Search another batch
          </Link>
        </section>
      ) : (
        <>
          {result.batch.status === STATUSES.REJECTED && (
            <div className="mock-rejected" role="note">
              Rejected batch: it cannot continue to packaging,
              distribution or sale.
            </div>
          )}

          <section className="panel">
            <div className="panel-heading">
              <h2>Batch details</h2>
              <StatusBadge status={result.batch.status} />
            </div>

            <dl className="mock-batch-details">
              <div>
                <dt>Hive reference</dt>
                <dd>{result.batch.hiveId}</dd>
              </div>

              <div>
                <dt>Floral origin</dt>
                <dd>{result.batch.floralOrigin}</dd>
              </div>

              <div>
                <dt>Harvest location</dt>
                <dd>{result.batch.location}</dd>
              </div>

              <div>
                <dt>Quantity</dt>
                <dd>
                  {formatKilograms(result.batch.quantityGrams)}
                </dd>
              </div>

              <div>
                <dt>Harvest date</dt>
                <dd>{formatDate(result.batch.harvestedAt)}</dd>
              </div>

              <div className="mock-detail-wide">
                <dt>Created by</dt>
                <dd>
                  <code>{result.batch.createdBy}</code>
                </dd>
              </div>
            </dl>

            <BatchDocuments
              photoCid={result.batch.photoCid}
              certificateCid={result.batch.certificateCid}
              isDemo={isDemo}
            />
          </section>

          <section className="panel mock-history-panel">
            <div className="panel-heading">
              <h2>Recorded journey</h2>

              <span className="badge">
                {result.history.length}{' '}
                {isDemo ? 'local' : 'recorded'} steps
              </span>
            </div>

            <ol className="mock-timeline">
              {result.history.map((entry, index) => (
                <li key={`${result.batch.id}-${index}`}>
                  <span
                    className="mock-timeline-dot"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>

                  <div>
                    <h3>{STATUS_LABELS[entry.status]}</h3>

                    <p>{historyNote(entry.note)}</p>

                    <span>
                      {formatDate(entry.recordedAt, true)}
                    </span>

                    <code>{entry.actor}</code>

                    {entry.documentCid && (
                      <small>
                        Document reference:{' '}
                        <code>{entry.documentCid}</code>
                      </small>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <BatchQrCode batchId={result.batch.id} />

          <Link
            className="button button-secondary"
            to="/traceability"
          >
            Search another batch
          </Link>
        </>
      )}
    </>
  )
}