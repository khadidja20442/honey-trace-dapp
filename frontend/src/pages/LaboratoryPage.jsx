import RoleWorkspace from '../components/RoleWorkspace.jsx'

export default function LaboratoryPage() {
  return <RoleWorkspace role="Laboratory" description="Review harvested batches and record the outcome of their analysis." actionLabel="Record analysis" taskTitle="Make the analysis visible" expectedStatus="Harvested" emptyTitle="Batches awaiting analysis will appear here" tasks={['Record an accepted or rejected analysis.', 'Attach a certificate for accepted analysis.', 'Provide a reason when rejecting a batch.']} />
}
