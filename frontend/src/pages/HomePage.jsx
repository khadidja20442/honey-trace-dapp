import { Link } from 'react-router-dom'
import BatchSearch from '../components/BatchSearch.jsx'

const checkpoints = [
  { number: '01', title: 'Know the origin', text: 'Follow a batch back to its harvest information and beekeeper.' },
  { number: '02', title: 'Follow the checks', text: 'Read its recorded analysis, handling steps and supporting documents.' },
  { number: '03', title: 'See the journey', text: 'Explore the recorded path from harvest to the retail shelf.' },
]

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy"><p className="eyebrow">The story behind every batch</p><h1>Good honey.<br />A clearer journey.</h1><p className="hero-description">A shared space for beekeepers, laboratories and supply chain partners to record the journey of honey, from hive to shelf.</p><div className="hero-actions"><Link className="button button-primary" to="/traceability">Trace a batch <span aria-hidden="true">→</span></Link><Link className="button button-secondary" to="/beekeeper">Explore workspaces</Link></div><div className="hero-caption"><span className="caption-line" />Origin. Analysis. Every recorded step.</div></div>
        <div className="honey-illustration" aria-hidden="true"><span className="honey-orbit orbit-one" /><span className="honey-orbit orbit-two" /><span className="honey-spark spark-one">✧</span><span className="honey-spark spark-two">✧</span><div className="honey-jar"><div className="jar-lid" /><div className="jar-body"><div className="jar-label"><img src="/honeytrace.svg" width="46" height="46" alt="" /><strong>HoneyTrace</strong><span>From hive to shelf</span><div className="jar-label-line" /><span>ONE SHARED JOURNEY</span></div></div></div><div className="illustration-caption">A little more clarity<br /><strong>in every jar.</strong></div></div>
      </section>
      <section className="overview-grid" aria-label="Traceability benefits">{checkpoints.map((item) => <article className="overview-item" key={item.number}><span className="overview-number">{item.number}</span><h2>{item.title}</h2><p>{item.text}</p></article>)}</section>
      <section className="panel quick-search"><div><p className="eyebrow">Public traceability</p><h2>Have a batch number?</h2><p>Open its traceability page. No wallet is required to browse.</p></div><BatchSearch /></section>
    </>
  )
}
