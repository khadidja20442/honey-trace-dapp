import { QRCodeSVG } from 'qrcode.react'
import { useContractSession } from '../hooks/useContractSession.js'

export default function BatchQrCode({ batchId }) {
  const { isDemo, network } = useContractSession()

  if (isDemo || network !== 'sepolia') {
    return null
  }

  const url = new URL(
    `/lot/${encodeURIComponent(batchId)}`,
    window.location.origin,
  )

  url.searchParams.set('network', 'sepolia')

  return (
    <section className="panel batch-qr-card">
      <div>
        <h2>Batch QR code</h2>
        <p>Scan to trace this batch.</p>
      </div>

      <div className="batch-qr-image">
        <QRCodeSVG
          value={url.href}
          size={192}
          level="M"
          marginSize={4}
          bgColor="#ffffff"
          fgColor="#17150f"
          title={`Trace batch #${batchId}`}
        />
      </div>
    </section>
  )
}