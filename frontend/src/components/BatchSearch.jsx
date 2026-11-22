import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { normalizeBatchId } from '../utils/batchId.js'

export default function BatchSearch() {
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  function handleSubmit(event) {
    event.preventDefault()
    const batchId = normalizeBatchId(value)
    if (!batchId) { setError('Enter a valid positive whole batch number.'); return }
    setError('')
    navigate(`/lot/${batchId}`)
  }

  return (
    <form className="batch-search" onSubmit={handleSubmit} noValidate>
      <label htmlFor={inputId}>Batch ID</label>
      <div className="search-row">
        <input id={inputId} type="text" inputMode="numeric" maxLength={78} autoComplete="off" placeholder="Enter batch ID · try 1–6" value={value} onChange={(event) => {setValue(event.target.value); setError('')}} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} />
        <button className="button button-primary" type="submit">Trace batch <span aria-hidden="true">→</span></button>
      </div>
      {error && <p id={errorId} className="form-error" role="alert">{error}</p>}
    </form>
  )
}
