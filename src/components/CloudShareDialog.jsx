import { useState } from 'react'
import { Check, Cloud, Copy, X } from 'lucide-react'
import { createClabPackage, clabFileName } from '../utils/clabPackage'
import { createCloudShare } from '../utils/cloudSharing'

export default function CloudShareDialog({ practical, workingRecord = null, onClose }) {
  const [status, setStatus] = useState('idle')
  const [shareUrl, setShareUrl] = useState('')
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
      setShareUrl(result.shareUrl)
      setStatus('success')
    } catch (shareError) {
      setError(shareError.message || 'Cloud sharing is unavailable.')
      setStatus('error')
    }
  }

  async function copyLink() {
    await navigator.clipboard?.writeText(shareUrl)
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
          <p className="conflict-copy">Create an online snapshot of this package. Offline device sharing remains available separately.</p>
        )}
        {status === 'loading' && <div className="inline-notice"><Cloud size={15} /><span>Uploading package...</span></div>}
        {status === 'error' && <div className="inline-notice"><X size={15} /><span>{error}</span></div>}
        {status === 'success' && (
          <div className="cloud-share-result">
            <span><Check size={16} /> Package uploaded and share link ready</span>
            <input readOnly value={shareUrl} onFocus={(event) => event.target.select()} />
            <button className="secondary-button" onClick={copyLink}><Copy size={15} /> Copy link</button>
          </div>
        )}

        <div className="modal-actions">
          <button className="secondary-button" onClick={onClose}>Close</button>
          {status !== 'success' && (
            <button className="primary-button" disabled={status === 'loading'} onClick={createShare}>
              <Cloud size={16} /> Upload to cloud
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
