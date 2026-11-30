import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { normalizeBatchId } from '../utils/batchId.js'
import { useBatches } from '../hooks/useBatches.js'
import { useContractSession } from '../hooks/useContractSession.js'
import { STATUS_LABELS } from '../config/domain.js'
import './BatchSearch.css'

export default function BatchSearch() {
  const { mode, network } = useContractSession()

  // Discard the previous choice when the data source or network changes.
  return <BatchSearchForm key={`${mode}:${network}`} />
}

function BatchSearchForm() {
  const inputId = useId()
  const selectId = `${inputId}-select`
  const helpId = `${inputId}-help`
  const errorId = `${inputId}-error`

  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  const { batches, loading, error: listError } = useBatches()
  const navigate = useNavigate()

  const batchId = normalizeBatchId(value)
  const selected = batches.some((batch) => batch.id === batchId)
    ? batchId
    : ''

  const choices = [...batches].sort((a, b) =>
    BigInt(a.id) > BigInt(b.id)
      ? -1
      : BigInt(a.id) < BigInt(b.id)
        ? 1
        : 0,
  )

  function choose(next) {
    setValue(next)
    setError('')
  }

  function handleSubmit(event) {
    event.preventDefault()

    const batchId = normalizeBatchId(value)

    if (!batchId) {
      setError('Enter a valid positive whole batch number.')
      return
    }

    setError('')
    navigate(`/lot/${batchId}`)
  }

  return (
    <form
      className="batch-search"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="batch-picker-field">
        <label htmlFor={selectId}>Choose a batch</label>

        <select
          className="batch-picker-select"
          id={selectId}
          value={selected}
          disabled={loading || Boolean(listError) || !choices.length}
          onChange={(event) => choose(event.target.value)}
          aria-describedby={helpId}
        >
          <option value="">
            {loading
              ? 'Loading batches…'
              : listError
                ? 'Batch list unavailable'
                : !choices.length
                  ? 'No batches available'
                  : 'Select a batch…'}
          </option>

          {choices.map((batch) => (
            <option key={batch.id} value={batch.id}>
              #{batch.id} · {batch.floralOrigin} · {batch.location} ·{' '}
              {STATUS_LABELS[batch.status]}
            </option>
          ))}
        </select>

        <p
          id={helpId}
          className="batch-picker-help"
          role={loading || listError ? 'status' : undefined}
        >
          {loading
            ? 'Reading available batches…'
            : listError
              ? 'The list could not be loaded. You can enter an ID or refresh the records.'
              : !choices.length
                ? 'New batches will appear here after they are created.'
                : 'Choose a batch above, or enter its number below.'}
        </p>
      </div>

      <div className="batch-id-field">
        <label htmlFor={inputId}>Batch ID</label>

        <div className="search-row">
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            maxLength={78}
            autoComplete="off"
            placeholder="Enter batch ID"
            value={value}
            onChange={(event) => choose(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
          />

          <button
            className="button button-primary batch-trace-button"
            type="submit"
          >
            Trace batch <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      {error && (
        <p id={errorId} className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}