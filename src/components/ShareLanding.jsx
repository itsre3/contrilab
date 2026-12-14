import { useEffect, useState } from 'react'
import { Download, Upload, X } from 'lucide-react'

export default function ShareLanding({ shareId, onImportPackage, onClose }) {
  const [metadata, setMetadata] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetch(`/api/shares/${encodeURIComponent(shareId)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error || 'Share unavailable.')
        return response.json()
      })
      .then((value) => {
        if (active) setMetadata(value)
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Share unavailable.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [shareId])

  async function downloadPackage() {
    setError('')
    const response = await fetch(`/api/shares/${encodeURIComponent(shareId)}/download`)
    if (!response.ok) throw new Error((await response.json()).error || 'Package download failed.')
    const blob = await response.blob()
    const filename = metadata?.filename || 'experiment.clab'
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  async function importPackage() {
    setError('')
    const response = await fetch(`/api/shares/${encodeURIComponent(shareId)}/download`)
    if (!response.ok) throw new Error((await response.json()).error || 'Package download failed.')
    const blob = await response.blob()
    const file = new File([blob], metadata?.filename || 'experiment.clab', {
      type: 'application/vnd.contriblab.clab+json',
    })
    onImportPackage(file)
  }

  return (
    <main className="page-shell share-landing">
      <button className="back-button" onClick={onClose}><X size={17} /> Close</button>
      {loading && <p>Loading shared experiment...</p>}
      {!loading && error && <div className="empty-state"><h2>Share unavailable</h2><p>{error}</p></div>}
      {!loading && metadata && (
        <section className="cloud-landing-card">
          <span className="eyebrow">SHARED EXPERIMENT</span>
          <h1>{metadata.filename.replace(/\.clab$/i, '')}</h1>
          <p>Cloud snapshot · {metadata.fileSize ? `${Math.ceil(metadata.fileSize / 1024)} KB` : 'Package'}</p>
          <div className="modal-actions">
            <button className="secondary-button" onClick={() => downloadPackage().catch((loadError) => setError(loadError.message))}><Download size={16} /> Download</button>
            <button className="primary-button" onClick={() => importPackage().catch((loadError) => setError(loadError.message))}><Upload size={16} /> Import into ContriLab</button>
          </div>
          {error && <p className="conflict-copy">{error}</p>}
        </section>
      )}
    </main>
  )
}
