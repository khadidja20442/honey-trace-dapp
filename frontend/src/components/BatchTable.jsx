import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge.jsx'
import { formatDate, formatKilograms } from '../utils/formatters.js'

export default function BatchTable({ batches, emptyTitle }) {
  if (!batches.length) return <div className="empty-state"><span className="empty-mark" aria-hidden="true">◇</span><h3>{emptyTitle}</h3><p>Try another demo actor or continue a batch from the previous workspace.</p><Link className="text-link" to="/traceability">Explore public traceability</Link></div>
  return <div className="mock-table-wrap"><table className="mock-table"><thead><tr><th scope="col">Batch</th><th scope="col">Origin</th><th scope="col">Quantity</th><th scope="col">Harvest</th><th scope="col">Status</th></tr></thead><tbody>{batches.map((batch) => <tr key={batch.id}><td><Link className="text-link" to={`/lot/${batch.id}`}>#{batch.id}</Link><small>{batch.hiveId}</small></td><td>{batch.floralOrigin}<small>{batch.location}</small></td><td>{formatKilograms(batch.quantityGrams)}</td><td>{formatDate(batch.harvestedAt)}</td><td><StatusBadge status={batch.status} /></td></tr>)}</tbody></table></div>
}
