import PageHeader from './PageHeader.jsx'
import { supplyChainSteps } from '../config/navigation.js'
import { ROLES, ROLE_LABELS, WORKSPACES } from '../config/domain.js'
import { useContractSession } from '../hooks/useContractSession.js'
import { useBatches } from '../hooks/useBatches.js'
import BatchTable from './BatchTable.jsx'
import BatchActionForm from './BatchActionForm.jsx'
import AdminRolePanel from './AdminRolePanel.jsx'

export default function RoleWorkspace({ role, description, actionLabel, taskTitle, tasks, expectedStatus, emptyTitle }) {
  const session = useContractSession()
  const { batches, loading, error } = useBatches()
  const admin = role === 'Administration'
  const config = WORKSPACES[role]
  const visible = admin ? [] : config.role === ROLES.BEEKEEPER ? batches.filter((batch) => batch.createdBy.toLowerCase() === session.account?.toLowerCase()) : batches.filter((batch) => batch.status === config.status)

  return <>
    <PageHeader eyebrow={session.isDemo ? "Demo actor workspace" : "Blockchain workspace"} title={role} description={description}><span className="badge">{session.isDemo ? 'Current demo role:' : 'Contract role:'} {ROLE_LABELS[session.role]}</span></PageHeader>
    {admin ? <AdminRolePanel key={`${session.mode}-${session.network}-${session.account ?? 'visitor'}`} /> : <>
      <BatchActionForm key={`${session.mode}-${session.network}-${role}-${session.account ?? 'visitor'}-${session.wrongNetwork}`} workspace={role} batches={visible} actionLabel={actionLabel} />
      <div className="workspace-grid"><section className="panel workspace-records"><div className="panel-heading"><h2>{config.role === ROLES.BEEKEEPER ? (session.isDemo ? 'Your demo batches' : 'Your batches') : (session.isDemo ? 'Eligible demo batches' : 'Eligible batches')}</h2><span className="badge">{loading ? 'Loading…' : `${visible.length} ${session.isDemo ? 'local' : 'blockchain'} records`}</span></div>{loading ? <p role="status" className="mock-loading">Loading batches…</p> : error ? <p role="alert" className="form-error">{error}</p> : <BatchTable batches={visible} emptyTitle={config.role === ROLES.BEEKEEPER && !session.account ? (session.isDemo ? 'Select a demo beekeeper to view their batches' : 'Connect your beekeeper account to view its batches') : emptyTitle} />}</section><section className="panel task-panel"><span className="small-label">Your role in the journey</span><h2>{taskTitle}</h2><ul className="task-list">{tasks.map((task) => <li key={task}><span aria-hidden="true">✓</span>{task}</li>)}</ul>{expectedStatus && <div className="expected-state"><span className="small-label">Required batch status</span><strong>{expectedStatus}</strong></div>}</section></div>
    </>}
    <section className="panel journey-panel"><div className="panel-heading"><h2>Supply chain pathway</h2><span className="text-subtle">Accepted analysis route</span></div><ol className="journey-steps">{supplyChainSteps.map((step, index) => <li key={step}><span className="step-number">{index + 1}</span><span>{step}</span></li>)}</ol><p className="journey-note">Rejected batches remain visible in traceability and cannot continue along this pathway.</p></section>
  </>
}
