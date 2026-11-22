import RoleWorkspace from '../components/RoleWorkspace.jsx'

export default function ProcessorPage() {
  return <RoleWorkspace role="Processor" description="Prepare analyzed honey for its next stage in the supply chain." actionLabel="Record packaging" taskTitle="Prepare the batch" expectedStatus="Analyzed" emptyTitle="Batches ready for packaging will appear here" tasks={['Review accepted batches.', 'Record the packaging step.', 'Prepare a traceability label for the batch.']} />
}
