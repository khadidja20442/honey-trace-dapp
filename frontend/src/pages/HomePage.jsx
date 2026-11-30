import { Link } from 'react-router-dom'
import BatchSearch from '../components/BatchSearch.jsx'
import AppIcon from '../components/AppIcon.jsx'
import { useContractSession } from '../hooks/useContractSession.js'
import { useBatches } from '../hooks/useBatches.js'

const stages = [
  { label: 'Harvested', icon: 'hive' },
  { label: 'Analyzed', icon: 'lab' },
  { label: 'Packaged', icon: 'jar' },
  { label: 'Distributed', icon: 'truck' },
  { label: 'For sale', icon: 'store' },
]

export default function HomePage() {
  const { batches, loading, error } = useBatches()
  const { isDemo } = useContractSession()
  return <div className="home-page">
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow hero-enter">From hive to shelf</p>
        <h1 id="hero-title"><span className="hero-title-line hero-enter"><span className="golden-word">Golden</span> honey.</span><span className="hero-title-line hero-enter">A clear origin.</span></h1>
        <p className="hero-description hero-enter">Follow every recorded step of your honey.</p>
        <div className="hero-actions hero-enter"><Link className="button button-primary" to="/traceability">Trace a batch <AppIcon name="arrow" size={17} /></Link><Link className="button button-secondary" to="/beekeeper">Explore workspaces</Link></div>
      </div>
    </section>
    <section className="home-search hero-enter" aria-labelledby="home-search-heading"><h2 id="home-search-heading">Find your batch</h2><BatchSearch /></section>
    <section className="home-journey" aria-label="Accepted supply chain pathway"><ol>{stages.map((stage, index) => <li key={stage.label} style={{ '--step': index }}><div className="home-stage"><AppIcon name={stage.icon} size={44} /><span>{stage.label}</span></div></li>)}</ol></section>
    {error && <p role="alert" className="chain-banner form-error">{error}</p>}
    <section className="home-facts" aria-label="Traceability overview"><div><AppIcon name="layers" /><span>{loading ? 'Loading batches…' : error ? 'Records unavailable' : `${batches.length} ${isDemo ? 'demo' : 'blockchain'} batches`}</span></div><div><AppIcon name="route" /><span>5 supply stages</span></div><div><AppIcon name="shield" /><span>Public traceability</span></div></section>
  </div>
}
