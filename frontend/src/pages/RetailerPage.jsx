import RoleWorkspace from '../components/RoleWorkspace.jsx'

export default function RetailerPage() {
  return <RoleWorkspace role="Retailer" description="Record when a distributed batch is made available for sale." actionLabel="Mark for sale" taskTitle="Ready for the shelf" expectedStatus="Distributed" emptyTitle="Distributed batches will appear here" tasks={['Review distributed batches.', 'Record the batch as available for sale.', 'Give consumers access to its public history.']} />
}
