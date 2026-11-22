import PageHeader from '../components/PageHeader.jsx'
import BatchSearch from '../components/BatchSearch.jsx'

export default function TraceabilityPage() {
  return (
    <>
      <PageHeader eyebrow="Open to everyone" title="Trace a batch" description="Enter the batch number printed on your label to open its traceability page." />
      <div className="traceability-grid"><section className="panel trace-search-panel"><span className="badge">Public access</span><h2>A number. A whole journey.</h2><p>No wallet connection is required to open this page.</p><BatchSearch /></section><section className="panel trace-explainer"><h2>What the record will show</h2><ol><li><strong>Origin</strong><span>Hive reference, floral origin, harvest location and date.</span></li><li><strong>Analysis</strong><span>The recorded outcome and supporting certificate.</span></li><li><strong>History</strong><span>Recorded actors, dates, notes and supply chain steps.</span></li></ol></section></div>
    </>
  )
}
