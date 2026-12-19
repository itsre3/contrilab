import { useState } from 'react'
import { Check, Cloud, Copy, X } from 'lucide-react'
import { createClabPackage, clabFileName } from '../utils/clabPackage'
import { createCloudShare } from '../utils/cloudSharing'

export default function CloudShareDialog({ practical, workingRecord = null, onClose }) {
  const [status, setStatus] = useState('idle')
  const [shareCode, setShareCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  async function createShare() {
    setStatus('loading')
    setError('')
    try {
      const packageData = createClabPackage({
        practical,
        workingRecord,
        source: workingRecord ? 'local-workspace' : 'prepared-practical',
      })
      const result = await createCloudShare(packageData, clabFileName(practical))
      setShareCode(result.code)
      setStatus('success')
    } catch (shareError) {
      setError(shareError.message || 'Cloud sharing is unavailable.')
      setStatus('error')
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(shareCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Clipboard access is unavailable. Select the code above to copy it.')
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal cloud-share-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">CLOUD SHARE</span>
            <h2>{practical.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close cloud share"><X size={18} /></button>
        </div>

        {status === 'idle' && (
          <p className="conflict-copy">Upload this complete .clab package and share it using a short code.</p>
        )}
        {status === 'loading' && <div className="inline-notice"><Cloud size={15} /><span>Uploading package...</span></div>}
        {status === 'error' && <div className="inline-notice"><X size={15} /><span>{error}</span></div>}
        {status === 'success' && (
          <div className="cloud-share-result">
            <span><Check size={16} /> Package ready to share</span>
            <input readOnly value={shareCode} onFocus={(event) => event.target.select()} aria-label="Practical share code" />
            <button className="secondary-button" onClick={copyCode}><Copy size={15} /> {copied ? 'Copied' : 'Copy code'}</button>
            {error && <p className="form-hint">{error}</p>}
          </div>
        )}

        <div className="modal-actions">
          <button className="secondary-button" onClick={onClose}>Close</button>
          {status !== 'success' && (
            <button className="primary-button" disabled={status === 'loading'} onClick={createShare}>
              <Cloud size={16} /> Create share code
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
