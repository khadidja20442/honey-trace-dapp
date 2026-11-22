import RoleWorkspace from '../components/RoleWorkspace.jsx'

export default function BeekeeperPage() {
  return <RoleWorkspace role="Beekeeper" description="Record the origin of your honey and keep your harvests organized." actionLabel="Create batch" taskTitle="Start at the hive" emptyTitle="Your harvest records will appear here" tasks={['Add hive, floral origin and harvest location.', 'Record quantity and harvest date.', 'Attach an optional photo to the batch.']} />
}
