import { getIpfsFileUrl } from '../services/ipfsService.js'

function AttachmentLink({
  cid,
  label,
  buttonLabel,
  emptyMessage,
  isDemo,
}) {
  const reference = typeof cid === 'string' ? cid.trim() : ''

  if (!reference) {
    return (
      <span className="mock-reference-note">
        {emptyMessage}
      </span>
    )
  }

  if (isDemo) {
    return (
      <span className="mock-reference-note">
        {label}: demo reference only.
      </span>
    )
  }

  let url

  try {
    url = getIpfsFileUrl(reference)
  } catch {
    return (
      <span className="form-error">
        {label} unavailable.
      </span>
    )
  }

  return (
    <a
      className="button button-secondary"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {buttonLabel}
    </a>
  )
}

export default function BatchDocuments({
  photoCid,
  certificateCid,
  isDemo,
}) {
  return (
    <section
      className="mock-documents"
      aria-label="Batch attachments"
    >
      <strong>Attachments</strong>

      <div className="chain-actions">
        <AttachmentLink
          cid={photoCid}
          label="Photo"
          buttonLabel="View photo"
          emptyMessage="No photo attached."
          isDemo={isDemo}
        />

        <AttachmentLink
          cid={certificateCid}
          label="Certificate"
          buttonLabel="View certificate"
          emptyMessage="No certificate attached."
          isDemo={isDemo}
        />
      </div>
    </section>
  )
}