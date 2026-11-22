import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'

export default function NotFoundPage() {
  return <><PageHeader eyebrow="404" title="Page not found" description="This address does not match a HoneyTrace page." /><Link className="button button-primary" to="/">Back to overview</Link></>
}
