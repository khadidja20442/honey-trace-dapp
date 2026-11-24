import { useEffect, useState } from 'react'
import { useContractSession } from './useContractSession.js'

export function useBatches() {
  const { service, revision } = useContractSession()
  const [result, setResult] = useState(null)
  useEffect(() => {
    let active = true
    service.listBatches().then((batches) => { if (active) setResult({ service, revision, batches, error: '' }) }).catch((error) => { if (active) setResult({ service, revision, batches: [], error: error.message }) })
    return () => { active = false }
  }, [service, revision])
  if (!result || result.service !== service || result.revision !== revision) return { batches: [], loading: true, error: '' }
  return { ...result, loading: false }
}
