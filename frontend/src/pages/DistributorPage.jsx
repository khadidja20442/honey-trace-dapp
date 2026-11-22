import RoleWorkspace from '../components/RoleWorkspace.jsx'

export default function DistributorPage() {
  return <RoleWorkspace role="Distributor" description="Keep the distribution step connected to each packaged batch." actionLabel="Record distribution" taskTitle="Continue the journey" expectedStatus="Packaged" emptyTitle="Packaged batches will appear here" tasks={['Review packaged batches.', 'Record distribution and an optional note.', 'Keep a traceable record of the handling step.']} />
}
