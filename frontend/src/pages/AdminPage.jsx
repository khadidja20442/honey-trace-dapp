import RoleWorkspace from '../components/RoleWorkspace.jsx'

export default function AdminPage() {
  return <RoleWorkspace role="Administration" description="Manage the roles of supply chain participants." actionLabel="Manage roles" taskTitle="The right access" emptyTitle="Account role assignments will appear here" tasks={['Assign a business role to a wallet address.', 'Revoke a business role when needed.', 'Keep administrator access protected.']} />
}
