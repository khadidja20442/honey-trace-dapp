import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Link } from 'react-router-dom'
import {
  ROLES,
  ROLE_LABELS,
  WORKSPACES,
} from '../config/domain.js'
import { useContractSession } from '../hooks/useContractSession.js'
import {
  dateToTimestamp,
  kilogramsToGrams,
} from '../utils/formatters.js'
import IpfsUploadField from './IpfsUploadField.jsx'

export default function BatchActionForm({
  workspace,
  batches,
  actionLabel,
}) {
  const {
    role,
    service,
    isDemo,
    writeEnabled,
    account,
    walletChainId,
    network,
  } = useContractSession()

  const config = WORKSPACES[workspace]
  const allowed = writeEnabled && role === config.role
  const isCreate = config.role === ROLES.BEEKEEPER
  const isAnalysis = config.role === ROLES.LABORATORY

  const [approved, setApproved] = useState(true)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [selectedBatchId, setSelectedBatchId] = useState('')
  const [attachment, setAttachment] = useState(null)
  const [formRevision, setFormRevision] = useState(0)

  const [today] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )

  const submittingRef = useRef(false)
  const activeContextRef = useRef(null)

  // Role loading is not a change of wallet identity.
  const sessionContext = useMemo(
    () => ({
      workspace,
      service,
      isDemo,
      account,
      walletChainId,
      network,
    }),

    [
      workspace,
      service,
      isDemo,
      account,
      walletChainId,
      network,
    ],
  )

  const uploadContext = useMemo(
    () => ({
      sessionContext,
      batchId: selectedBatchId,
      revision: formRevision,
    }),

    [
      sessionContext,
      selectedBatchId,
      formRevision,
    ],
  )

  useLayoutEffect(() => {
    activeContextRef.current = uploadContext

    return () => {
      if (activeContextRef.current === uploadContext) {
        activeContextRef.current = null
      }
    }
  }, [uploadContext])

  const currentAttachment =
    attachment?.contextKey === uploadContext
      ? attachment
      : null

  const uploadedCid = currentAttachment?.cid || ''
  const uploading = Boolean(currentAttachment?.uploading)
  const noEligibleBatch = !isCreate && !batches.length

  const formDisabled =
    !allowed || pending || noEligibleBatch

  const visibleFeedback =
    feedback?.context === sessionContext
      ? feedback
      : null

  const isUploadContextCurrent = (context) =>
    activeContextRef.current === context

  function handleBatchChange(event) {
    setSelectedBatchId(event.target.value)
    setAttachment(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (
      pending ||
      submittingRef.current ||
      uploading ||
      !allowed ||
      noEligibleBatch
    ) {
      return
    }

    const form = event.currentTarget
    const fields = new FormData(form)
    const contextAtSubmit = uploadContext

    if (!isUploadContextCurrent(contextAtSubmit)) {
      return
    }

    submittingRef.current = true
    setPending(true)
    setFeedback(null)

    try {
      if (
        !isDemo &&
        currentAttachment?.file &&
        !uploadedCid
      ) {
        throw new Error(
          'Upload the selected file or clear the attachment before submitting.',
        )
      }

      const photoCid = isDemo
        ? String(fields.get('photoCid') || '').trim()
        : uploadedCid

      const certificateCid = isDemo
        ? String(fields.get('certificateCid') || '').trim()
        : uploadedCid

      const note = String(
        fields.get('note') || '',
      ).trim()

      let batch

      if (isCreate) {
        batch = await service.createBatch(
          fields.get('hiveId'),
          fields.get('floralOrigin'),
          fields.get('location'),
          kilogramsToGrams(fields.get('quantityKg')),
          dateToTimestamp(fields.get('harvestDate')),
          photoCid,
        )
      } else {
        const batchId = String(
          fields.get('batchId') || '',
        )

        if (!batchId) {
          throw new Error(
            'Choose a batch before recording this step.',
          )
        }

        if (
          !batches.some(
            (item) => String(item.id) === batchId,
          )
        ) {
          throw new Error(
            'This batch is no longer eligible. Choose another batch.',
          )
        }

        if (isAnalysis) {
          if (approved && !certificateCid) {
            throw new Error(
              isDemo
                ? 'Enter a certificate reference for an accepted analysis.'
                : 'Upload an analysis certificate before accepting the batch.',
            )
          }

          if (!approved && !note) {
            throw new Error(
              'Enter a reason for rejecting the batch.',
            )
          }

          batch = await service.recordAnalysis(
            batchId,
            approved,
            certificateCid,
            note,
          )
        } else {
          batch = await service[config.method](
            batchId,
            note,
          )
        }
      }

      if (!isUploadContextCurrent(contextAtSubmit)) {
        return
      }

      form.reset()
      setApproved(true)
      setSelectedBatchId('')
      setAttachment(null)
      setFormRevision((n) => n + 1)

      setFeedback({
        context: sessionContext,
        success: true,

        message: isDemo
          ? `Demo batch #${batch.id} saved locally.`
          : batch.refreshWarning ||
            `Batch${
              batch.id ? ` #${batch.id}` : ''
            } confirmed on the blockchain.`,

        batchId: batch.id,
      })
    } catch (error) {
      if (isUploadContextCurrent(contextAtSubmit)) {
        setFeedback({
          context: sessionContext,
          success: false,

          message:
            error.message ||
            'The operation could not be completed.',
        })
      }
    } finally {
      submittingRef.current = false
      setPending(false)
    }
  }

  return (
    <section
      className="panel mock-action-panel"
      aria-labelledby="batch-action-heading"
    >
      <div className="panel-heading">
        <h2 id="batch-action-heading">
          {actionLabel}
        </h2>

        <span className="badge">
          {isDemo
            ? 'Local simulation'
            : 'Blockchain transaction'}
        </span>
      </div>

      {!allowed && (
        <p className="mock-access-note">
          {isDemo
            ? `Select a demo ${
                ROLE_LABELS[config.role].toLowerCase()
              } account in the toolbar to use this form.`
            : `Connect an assigned ${
                ROLE_LABELS[config.role].toLowerCase()
              } account on the selected network. Wait for role loading and pending transactions to finish.`}
        </p>
      )}

      {!isCreate && allowed && !batches.length && (
        <p className="mock-access-note">
          No batch is currently eligible for this step.
        </p>
      )}

      <form
        className="mock-form"
        onSubmit={handleSubmit}
        noValidate
      >
        <fieldset disabled={formDisabled}>
          {isCreate ? (
            <>
              <div className="mock-form-grid">
                <label>
                  Hive reference
                  <input
                    name="hiveId"
                    placeholder="e.g. SAI-07"
                    required
                  />
                </label>

                <label>
                  Floral origin
                  <input
                    name="floralOrigin"
                    placeholder="e.g. Wildflower"
                    required
                  />
                </label>

                <label>
                  Harvest location
                  <input
                    name="location"
                    placeholder="e.g. Saida"
                    required
                  />
                </label>

                <label>
                  Quantity (kg)
                  <input
                    name="quantityKg"
                    inputMode="decimal"
                    placeholder="e.g. 2.5"
                    required
                  />
                </label>

                <label>
                  Harvest date (UTC)
                  <input
                    type="date"
                    name="harvestDate"
                    max={today}
                    defaultValue={today}
                    required
                  />
                </label>

                <label>
                  Photo CID (optional)

                  {isDemo ? (
                    <input
                      key="demo-photo"
                      name="photoCid"
                      placeholder="Demo photo reference"
                    />
                  ) : (
                    <input
                      key="chain-photo"
                      name="photoCid"
                      value={uploadedCid}
                      readOnly
                      placeholder="Filled automatically after upload"
                    />
                  )}
                </label>
              </div>

              <IpfsUploadField
                contextKey={uploadContext}
                kind="batch-image"
                label="Batch photo (optional)"
                uploadLabel="Upload photo"
                value={attachment}
                onChange={setAttachment}
                isContextCurrent={isUploadContextCurrent}
                disabled={formDisabled}
                isDemo={isDemo}
              />
            </>
          ) : (
            <>
              <label>
                Eligible batch

                <select
                  name="batchId"
                  value={selectedBatchId}
                  onChange={handleBatchChange}
                  required
                >
                  <option value="">
                    Choose a batch
                  </option>

                  {batches.map((batch) => (
                    <option
                      key={batch.id}
                      value={batch.id}
                    >
                      #{batch.id} — {batch.floralOrigin},
                      {' '}{batch.location}
                    </option>
                  ))}
                </select>
              </label>

              {isAnalysis && (
                <>
                  <fieldset className="mock-analysis-choice">
                    <legend>Analysis result</legend>

                    <label>
                      <input
                        type="radio"
                        name="approved"
                        value="true"
                        checked={approved}
                        onChange={() => setApproved(true)}
                      />
                      Accepted
                    </label>

                    <label>
                      <input
                        type="radio"
                        name="approved"
                        value="false"
                        checked={!approved}
                        onChange={() => setApproved(false)}
                      />
                      Rejected
                    </label>
                  </fieldset>

                  <IpfsUploadField
                    contextKey={uploadContext}
                    kind="analysis-certificate"
                    label={`Analysis certificate ${
                      approved
                        ? '(required)'
                        : '(optional)'
                    }`}
                    uploadLabel="Upload certificate"
                    value={attachment}
                    onChange={setAttachment}
                    isContextCurrent={isUploadContextCurrent}
                    disabled={
                      formDisabled || !selectedBatchId
                    }
                    isDemo={isDemo}
                  />

                  <label>
                    Certificate CID
                    {' '}
                    {approved
                      ? '(required)'
                      : '(optional)'}

                    {isDemo ? (
                      <input
                        key="demo-certificate"
                        name="certificateCid"
                        placeholder="Demo certificate reference"
                      />
                    ) : (
                      <input
                        key="chain-certificate"
                        name="certificateCid"
                        value={uploadedCid}
                        readOnly
                        placeholder="Filled automatically after upload"
                      />
                    )}
                  </label>
                </>
              )}

              <label>
                {isAnalysis && !approved
                  ? 'Reason for rejection (required)'
                  : 'Note (optional)'}

                <textarea
                  name="note"
                  rows="2"
                  placeholder="Add a handling note"
                />
              </label>
            </>
          )}

          <p className="mock-reference-note">
            {isDemo
              ? 'References are demo text only. No files are uploaded.'
              : isCreate || isAnalysis
                ? 'Upload the attachment first. The MetaMask transaction records its IPFS CID on the blockchain.'
                : 'Confirm this supply-chain step in MetaMask.'}
          </p>

          <button
            className="button button-primary"
            type="submit"
            disabled={formDisabled || uploading}
          >
            {uploading
              ? 'Uploading file…'
              : pending
                ? isDemo
                  ? 'Saving locally…'
                  : 'Confirming transaction…'
                : actionLabel}
          </button>
        </fieldset>

        {visibleFeedback && (
          <p
            role={
              visibleFeedback.success
                ? 'status'
                : 'alert'
            }
            className={
              visibleFeedback.success
                ? 'mock-success'
                : 'form-error'
            }
          >
            {visibleFeedback.message}

            {visibleFeedback.batchId && (
              <>
                {' '}
                <Link
                  to={`/lot/${visibleFeedback.batchId}`}
                >
                  View batch
                </Link>
              </>
            )}
          </p>
        )}
      </form>
    </section>
  )
}