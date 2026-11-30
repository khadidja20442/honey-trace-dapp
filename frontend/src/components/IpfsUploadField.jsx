import { useId, useLayoutEffect, useRef } from 'react'
import {
  getIpfsFileUrl,
  uploadFileToIpfs,
  validateIpfsFile,
} from '../services/ipfsService.js'

const ACCEPTED_TYPES = {
  'batch-image': 'image/jpeg,image/png,image/webp',
  'analysis-certificate': 'application/pdf,image/jpeg,image/png',
}

export default function IpfsUploadField({
  contextKey,
  kind,
  label,
  uploadLabel,
  value,
  onChange,
  isContextCurrent = () => true,
  disabled = false,
  isDemo = false,
}) {
  const inputId = useId()
  const operationRef = useRef(null)

  const emptyValue = {
    contextKey,
    file: null,
    cid: '',
    uploading: false,
    error: '',
  }

  const current =
    value?.contextKey === contextKey ? value : emptyValue

  const locked = disabled || isDemo || current.uploading

  useLayoutEffect(() => {
    const operation = { busy: false }
    operationRef.current = operation

    return () => {
      if (operationRef.current === operation) {
        operationRef.current = null
      }
    }
  }, [contextKey])

  function handleFileChange(event) {
    const selectedFile = event.currentTarget.files?.[0] ?? null

    // Allow choosing the same file again after an error.
    event.currentTarget.value = ''

    if (locked) return

    if (!selectedFile) {
      onChange(emptyValue)
      return
    }

    try {
      validateIpfsFile(selectedFile, kind)

      // Selecting a new file always clears the previous CID.
      onChange({
        ...emptyValue,
        file: selectedFile,
      })
    } catch (error) {
      onChange({
        ...emptyValue,
        error: error.message || 'The selected file is invalid.',
      })
    }
  }

  async function handleUpload() {
    const operation = operationRef.current

    if (
      locked ||
      !current.file ||
      !operation ||
      operation.busy ||
      !isContextCurrent(contextKey)
    ) {
      return
    }

    operation.busy = true

    const uploadingValue = {
      ...current,
      cid: '',
      uploading: true,
      error: '',
    }

    onChange(uploadingValue)

    function canCommit() {
      return (
        operationRef.current === operation &&
        isContextCurrent(contextKey)
      )
    }

    try {
      const result = await uploadFileToIpfs(current.file, kind)

      if (!canCommit()) return

      onChange({
        ...uploadingValue,
        cid: result.cid,
        uploading: false,
      })
    } catch (error) {
      if (!canCommit()) return

      onChange({
        ...uploadingValue,
        uploading: false,
        error: error.message || 'The upload failed. Please try again.',
      })
    } finally {
      operation.busy = false
    }
  }

  function handleClear() {
    if (locked) return
    onChange(emptyValue)
  }

  let fileUrl = ''

  if (current.cid && !isDemo) {
    try {
      fileUrl = getIpfsFileUrl(current.cid)
    } catch {
      fileUrl = ''
    }
  }

  if (isDemo) {
    return (
      <p className="mock-reference-note">
        Demo mode uses text references only. No files are uploaded.
      </p>
    )
  }

  return (
    <div
      className="mock-ipfs-upload"
      style={{ display: 'grid', gap: '10px', margin: '16px 0' }}
    >
      <label htmlFor={inputId}>
        {label}
        <input
          id={inputId}
          type="file"
          accept={ACCEPTED_TYPES[kind]}
          onChange={handleFileChange}
          disabled={locked}
        />
      </label>

      {current.file && (
        <p className="mock-reference-note">
          Selected file: {current.file.name}
        </p>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <button
          className="button button-primary"
          type="button"
          onClick={handleUpload}
          disabled={locked || !current.file || Boolean(current.cid)}
        >
          {current.uploading ? 'Uploading file…' : uploadLabel}
        </button>

        {(current.file || current.cid) && (
          <button
            className="button"
            type="button"
            onClick={handleClear}
            disabled={locked}
          >
            Clear attachment
          </button>
        )}
      </div>

      <div aria-live="polite">
        {current.uploading && (
          <p className="mock-reference-note">Uploading file…</p>
        )}

        {current.cid && (
          <p className="mock-success">
            File uploaded successfully.
            {fileUrl && (
              <>
                {' '}
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open uploaded file
                </a>
              </>
            )}
          </p>
        )}
      </div>

      {current.error && (
        <p className="form-error" role="alert">
          {current.error}
        </p>
      )}
    </div>
  )
}