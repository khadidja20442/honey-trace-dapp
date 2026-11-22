import { Link } from 'react-router-dom'
import PageHeader from './PageHeader.jsx'
import { supplyChainSteps } from '../config/navigation.js'

export default function RoleWorkspace({ role, description, actionLabel, taskTitle, tasks, expectedStatus, emptyTitle }) {
  return (
    <>
      <PageHeader eyebrow="Actor workspace" title={role} description={description}>
        <button className="button button-primary" type="button" disabled aria-describedby="workspace-access-note">{actionLabel}</button>
      </PageHeader>
      <div className="workspace-grid">
        <section className="panel workspace-records" aria-labelledby="records-heading">
          <div className="panel-heading"><h2 id="records-heading">{role === 'Administration' ? 'Role assignments' : 'Batch records'}</h2><span className="badge">Not loaded</span></div>
          <div className="empty-state"><span className="empty-mark" aria-hidden="true">{role === 'Administration' ? 'A' : '◇'}</span><h3>{emptyTitle}</h3><p id="workspace-access-note">This workspace preview has no connected account or loaded records. Actions are currently unavailable.</p><Link to="/traceability" className="text-link">Explore public traceability <span aria-hidden="true">→</span></Link></div>
        </section>
        <section className="panel task-panel"><span className="small-label">Your role in the journey</span><h2>{taskTitle}</h2><ul className="task-list">{tasks.map((task) => <li key={task}><span aria-hidden="true">✓</span>{task}</li>)}</ul>{expectedStatus && <div className="expected-state"><span className="small-label">Required batch status</span><strong>{expectedStatus}</strong></div>}</section>
      </div>
      <section className="panel journey-panel"><div className="panel-heading"><h2>Supply chain pathway</h2><span className="text-subtle">Accepted analysis route</span></div><ol className="journey-steps">{supplyChainSteps.map((step, index) => <li key={step}><span className="step-number">{index + 1}</span><span>{step}</span></li>)}</ol><p className="journey-note">Rejected batches remain visible in traceability and cannot continue along this pathway.</p></section>
    </>
  )
}
