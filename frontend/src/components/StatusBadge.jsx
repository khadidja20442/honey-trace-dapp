import { STATUS_LABELS } from '../config/domain.js'

export default function StatusBadge({ status }) {
  return <span className={`badge batch-status batch-status-${status}`}>{STATUS_LABELS[status] ?? 'Unknown'}</span>
}
