import { useEffect, useMemo, useState } from 'react'
import { Download, Search, SlidersHorizontal, Users, X, Check, ArrowRight, Upload, Cloud, CloudOff, KeyRound } from 'lucide-react'
import { getAll, getOne, putOne, deleteOne } from '../data/storage'
import { clabFileName, readClabFile, validateClabPackage } from '../utils/clabPackage'

export default function Practicals({ onOpenWorkspace }) {
  const [tab, setTab] = useState('available')
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('All')
  const [downloads, setDownloads] = useState([])
  const [practicals, setPracticals] = useState([])
  const [catalogue, setCatalogue] = useState([])
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [downloading, setDownloading] = useState(new Set())
  const [downloadingAll, setDownloadingAll] = useState(false)
  const [catalogueLoading, setCatalogueLoading] = useState(navigator.onLine)
  const [catalogueMessage, setCatalogueMessage] = useState('')
  const [selected, setSelected] = useState(null)
  const [startTarget, setStartTarget] = useState(null)
  const [importConflict, setImportConflict] = useState(null)
  const [importMessage, setImportMessage] = useState('')
  const [showCodeImport, setShowCodeImport] = useState(false)
  const [shareCodeInput, setShareCodeInput] = useState('')
  const [importingCode, setImportingCode] = useState(false)

  useEffect(() => {
    let active = true
    async function loadLocalData() {
      const [stored, downloaded, cached] = await Promise.all([
        getAll('practicals'),
        getAll('downloads'),
        getOne('settings', 'practical-catalogue'),
      ])
      if (!active) return
      setPracticals(stored)
      setDownloads(downloaded)
      setCatalogue(cached?.practicals || [])
    }
    loadLocalData()
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      active = false
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (!isOnline) return
    let active = true
    fetch('/api/shares/catalogue')
      .then(async (response) => {
        if (!response.ok) throw new Error('The online catalogue is unavailable.')
        return response.json()
      })
      .then(async ({ practicals: items = [] }) => {
        await putOne('settings', {
          id: 'practical-catalogue',
          practicals: items,
          fetchedAt: new Date().toISOString(),
        })
        if (active) {
          setCatalogue(items)
          setCatalogueMessage(items.length ? '' : 'The online practical catalogue is empty.')
        }
      })
      .catch(() => {
        if (active) setCatalogueMessage('Catalogue unavailable. Previously cached practicals will appear when available.')
      })
      .finally(() => {
        if (active) setCatalogueLoading(false)
      })
    return () => { active = false }
  }, [isOnline])

  useEffect(() => {
    const listener = (event) => importPackageFile(event.detail)
    window.addEventListener('contrilab:clab-file', listener)
    return () => window.removeEventListener('contrilab:clab-file', listener)
  })

  const downloadedIds = useMemo(() => new Set(downloads.map((item) => item.id)), [downloads])
  const catalogueIds = useMemo(() => new Set(catalogue.map((item) => item.id)), [catalogue])
  const availableItems = [
    ...catalogue.map((item) => ({ ...item, isCatalog: true })),
    ...practicals.filter((item) => item.status === 'published' && !catalogueIds.has(item.id)),
  ]
  const downloadedItems = downloads.map((download) => {
    const content = download.content?.experiment?.prepared || download.content || {}
    const metadata = catalogue.find((item) => item.id === download.id)
    return { ...content, ...metadata, id: download.id, isCatalog: Boolean(metadata), download }
  })
  const published = tab === 'available' ? availableItems : downloadedItems
  const visible = published.filter((item) => {
    const matchesQuery = `${item.title || ''} ${item.code || ''} ${item.description || ''}`.toLowerCase().includes(query.toLowerCase())
    const matchesDepartment = department === 'All' || item.department === department
    return matchesQuery && matchesDepartment
  })

  async function downloadPractical(practical) {
    if (downloadedIds.has(practical.id)) {
      return downloads.find((entry) => entry.id === practical.id)?.content
    }
    if (!isOnline) throw new Error('This practical is not available to download while offline.')
    setDownloading((items) => new Set(items).add(practical.id))
    try {
      const response = await fetch(`/api/shares/package/${encodeURIComponent(practical.id)}/download`)
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error || 'The practical package could not be downloaded.')
      }
      const packageData = validateClabPackage(await response.json())
      if (packageData.experiment.stableId !== practical.id) throw new Error('The downloaded package does not match this catalogue entry.')
      const entry = {
        id: practical.id,
        shareId: practical.shareId,
        filename: practical.filename,
        downloadedAt: new Date().toISOString(),
        content: packageData,
      }
      await putOne('downloads', entry)
      setDownloads((items) => [...items.filter((item) => item.id !== entry.id), entry])
      return packageData
    } finally {
      setDownloading((items) => {
        const next = new Set(items)
        next.delete(practical.id)
        return next
      })
    }
  }

  async function removeDownload(practical) {
    await deleteOne('downloads', practical.id)
    setDownloads((items) => items.filter((item) => item.id !== practical.id))
    setCatalogueMessage(`${practical.title} removed from offline downloads.`)
  }

  async function downloadAndOpen(practical) {
    try {
      const packageData = await downloadPractical(practical)
      const prepared = packageData?.experiment?.prepared || packageData?.prepared
      if (!prepared) throw new Error('The downloaded package does not contain a practical.')
      setSelected({ ...practical, ...prepared, isCatalog: true })
      setCatalogueMessage(`${practical.title} downloaded for offline use.`)
    } catch (error) {
      setCatalogueMessage(error.message || 'The practical could not be downloaded.')
    }
  }

  async function downloadAll() {
    const remaining = catalogue.filter((item) => !downloadedIds.has(item.id))
    setDownloadingAll(true)
    const failures = []
    for (const item of remaining) {
      try {
        await downloadPractical(item)
      } catch {
        failures.push(item.title)
      }
    }
    setDownloadingAll(false)
    setCatalogueMessage(failures.length
      ? `Could not download: ${failures.join(', ')}`
      : remaining.length ? 'All available practicals are downloaded for offline use.' : 'All catalogue practicals are already downloaded.')
  }

  function showDetails(item) {
    const downloaded = downloads.find((entry) => entry.id === item.id)
    const content = downloaded?.content?.experiment?.prepared || downloaded?.content
    setSelected(content && (downloaded || !item.isCatalog)
      ? { ...item, ...content, shareId: item.shareId, isCatalog: item.isCatalog }
      : item)
  }

  async function importPackageFile(file) {
    if (!file) return
    try {
      const packageData = await readClabFile(file)
      const prepared = packageData.experiment.prepared
      const incomingRevision = packageData.experiment.revision?.number || prepared.version || 1
      const existing = await getOne('practicals', packageData.experiment.stableId)

      if (existing) {
        const existingRevision = existing.revision?.number || existing.version || 1
        if (incomingRevision !== existingRevision) {
          setImportConflict({ packageData, filename: file.name, existing, incomingRevision, existingRevision })
          return true
        }
      }

      if (packageData.experiment.working) {
        const existingRecord = await getOne('records', packageData.experiment.working.id)
        if (existingRecord &&
          existingRecord.updatedAt &&
          packageData.experiment.working.updatedAt &&
          existingRecord.updatedAt !== packageData.experiment.working.updatedAt &&
          JSON.stringify(existingRecord) !== JSON.stringify(packageData.experiment.working)) {
          setImportConflict({
            packageData,
            filename: file.name,
            existing,
            existingRevision: existing?.revision?.number || existing?.version || 1,
            incomingRevision,
            independentChanges: true,
          })
          return true
        }
      }

      await applyPackageImport(packageData, file.name)
      return true
    } catch (error) {
      setImportMessage(error.message || 'The selected package could not be imported.')
      return false
    }
  }

  function importPackage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) importPackageFile(file)
  }

  async function applyPackageImport(packageData, filename = null) {
    const prepared = packageData.experiment.prepared
    const packageFilename = filename || clabFileName(prepared)
    const download = {
      id: packageData.experiment.stableId,
      filename: packageFilename,
      downloadedAt: new Date().toISOString(),
      content: packageData,
    }
    await putOne('practicals', {
      ...prepared,
      id: packageData.experiment.stableId,
      revision: packageData.experiment.revision,
      version: packageData.experiment.revision?.number || prepared.version || 1,
      updatedAt: packageData.exportedAt,
    })
    await putOne('downloads', download)

    if (packageData.experiment.working) {
      await putOne('records', {
        ...packageData.experiment.working,
        practicalId: packageData.experiment.stableId,
      })
    }

    setPracticals((items) => [
      { ...prepared, id: packageData.experiment.stableId, revision: packageData.experiment.revision },
      ...items.filter((item) => item.id !== packageData.experiment.stableId),
    ])
    setDownloads((items) => [...items.filter((item) => item.id !== download.id), download])
    setImportConflict(null)
    setImportMessage('Experiment package imported locally.')
  }

  async function importUsingCode() {
    const code = shareCodeInput.trim().toUpperCase()
    if (!/^CLAB-[A-Z0-9]{6}$/.test(code) && !/^[A-Z0-9_-]{12}$/.test(code)) {
      setImportMessage('Enter a valid share code, such as CLAB-7K92PX.')
      return
    }

    setImportingCode(true)
    setImportMessage('')
    try {
      const response = await fetch(`/api/shares/code/${encodeURIComponent(code)}/download`)
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error || 'The practical package could not be downloaded.')
      }
      const blob = await response.blob()
      const disposition = response.headers.get('Content-Disposition') || ''
      const filename = disposition.match(/filename="([^"]+)"/i)?.[1] || 'shared-practical.clab'
      const file = new File([blob], filename, { type: 'application/vnd.contriblab.clab+json' })
      const imported = await importPackageFile(file)
      if (imported) {
        setShowCodeImport(false)
        setShareCodeInput('')
      }
    } catch (error) {
      setImportMessage(error.message || 'The practical could not be imported using this code.')
    } finally {
      setImportingCode(false)
    }
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <span className="eyebrow">PRACTICAL LIBRARY</span>
          <h1>Practicals</h1>
          <p>Browse, download and continue laboratory work.</p>
        </div>
        <div className="practicals-header-actions">
          <button className="secondary-button" disabled={!isOnline || downloadingAll || !catalogue.length} onClick={downloadAll}>
            <Download size={16} /> {downloadingAll ? 'Downloading…' : 'Download all'}
          </button>
          <label className="secondary-button import-package-button">
            <Upload size={16} />
            Import .clab
            <input type="file" accept="*/*" onChange={importPackage} />
          </label>
          <button className="secondary-button" onClick={() => { setImportMessage(''); setShowCodeImport(true) }}>
            <KeyRound size={16} /> Import using code
          </button>
        </div>
      </header>

      {importMessage && <div className="inline-notice"><Check size={15} /><span>{importMessage}</span><button onClick={() => setImportMessage('')}>Dismiss</button></div>}
      {catalogueMessage && <div className="inline-notice"><Cloud size={15} /><span>{catalogueMessage}</span><button onClick={() => setCatalogueMessage('')}>Dismiss</button></div>}
      {catalogueLoading && <div className="inline-notice"><Cloud size={15} /><span>Loading online catalogue...</span></div>}
      {!isOnline && <div className="inline-notice"><CloudOff size={15} /><span>Offline. Cached catalogue details are shown; only downloaded practicals can be opened.</span></div>}

      <div className="segmented" role="tablist">
        <button className={tab === 'available' ? 'active' : ''} onClick={() => setTab('available')}>Available</button>
        <button className={tab === 'downloaded' ? 'active' : ''} onClick={() => setTab('downloaded')}>Downloaded <span>{downloads.length}</span></button>
      </div>

      <div className="toolbar">
        <label className="search-field">
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search practicals" />
        </label>
        <label className="select-field">
          <SlidersHorizontal size={15} />
          <select value={department} onChange={(event) => setDepartment(event.target.value)}>
            <option>All</option>
            {[...new Set(published.map((item) => item.department).filter(Boolean))].map((course) => <option key={course}>{course}</option>)}
          </select>
        </label>
      </div>

      {visible.length ? (
        <div className="library-grid">
          {visible.map((item) => (
            <article className="library-card" key={item.id}>
              <div className="library-card-top">
                <span className="course-code">{item.code || item.department || 'PRACTICAL'}</span>
                {downloadedIds.has(item.id)
                  ? <span className="offline-badge"><Check size={12} /> Offline</span>
                  : item.isCatalog
                    ? <span className="offline-badge"><Cloud size={12} /> Online only</span>
                    : <span className="offline-badge"><Check size={12} /> Local</span>}
              </div>
              <h2>{item.title}</h2>
              <p>{item.description || 'No description available.'}</p>
              <div className="library-meta">
                {item.department && <span>{item.department}</span>}
                {item.duration && <span>{item.duration}</span>}
                {item.academicSession && <span>{item.academicSession}</span>}
                {item.version && <span>v{item.version}</span>}
              </div>
              <div className="library-actions">
                <button className="secondary-button" onClick={() => showDetails(item)}>View details</button>
                {item.isCatalog && <button
                  className={downloadedIds.has(item.id) ? 'icon-text-button' : 'icon-text-button accent'}
                  disabled={!downloadedIds.has(item.id) && (!isOnline || downloading.has(item.id))}
                  onClick={() => downloadedIds.has(item.id)
                    ? setCatalogueMessage(`${item.title} is already downloaded.`)
                    : downloadPractical(item).then(() => setCatalogueMessage(`${item.title} downloaded for offline use.`)).catch((error) => setCatalogueMessage(error.message))}
                >
                  {downloadedIds.has(item.id) ? <Check size={16} /> : <Download size={16} />}
                  {downloadedIds.has(item.id) ? 'Downloaded' : downloading.has(item.id) ? 'Downloading…' : 'Download'}
                </button>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state"><Download size={28} /><h2>{tab === 'downloaded' ? 'No downloads yet' : catalogueLoading ? 'Loading practicals' : 'No practicals available'}</h2><p>{tab === 'downloaded' ? 'Choose a practical from the catalogue to keep it available offline.' : catalogueLoading ? 'Fetching catalogue metadata from the server.' : 'Published practicals from the online catalogue will appear here.'}</p></div>
      )}

      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setSelected(null)}>
          <section className="modal detail-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header"><div><span className="course-code">{selected.code}</span><h2>{selected.title}</h2></div><button className="icon-button" onClick={() => setSelected(null)}><X size={18} /></button></div>
            <p>{selected.description || 'No description available.'}</p>
            <div className="library-meta">
              {selected.department && <span>{selected.department}</span>}
              {selected.duration && <span>{selected.duration}</span>}
              {selected.academicSession && <span>{selected.academicSession}</span>}
              {selected.version && <span>v{selected.version}</span>}
            </div>
            {selected.isCatalog && !downloadedIds.has(selected.id) ? (
              <p className="form-hint">Download this practical to view its objectives, resources and full procedure.</p>
            ) : (
              <>
                <div className="detail-columns">
                  <div><h3>Objectives</h3>{selected.objectives?.length ? <ul>{selected.objectives.map((text) => <li key={text}>{text}</li>)}</ul> : <p>No objectives available.</p>}</div>
                  <div><h3>Equipment & resources</h3>{selected.resources?.length ? <ul>{selected.resources.map((text) => <li key={text}>{text}</li>)}</ul> : <p>No resources available.</p>}</div>
                </div>
                {selected.safety?.length > 0 && <div className="safety-note"><strong>Safety</strong>{selected.safety.map((text) => <p key={text}>{text}</p>)}</div>}
              </>
            )}
            <div className="modal-actions">
              {selected.isCatalog && !downloadedIds.has(selected.id) ? (
                <button className="primary-button" disabled={!isOnline || downloading.has(selected.id)} onClick={() => downloadAndOpen(selected)}>
                  <Download size={16} /> {downloading.has(selected.id) ? 'Downloading…' : 'Download practical'}
                </button>
              ) : (
                <>
                  {selected.isCatalog && <button className="secondary-button" onClick={() => removeDownload(selected)}>Remove offline copy</button>}
                  <button className="primary-button" onClick={() => setStartTarget(selected)}>Start practical <ArrowRight size={16} /></button>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {showCodeImport && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowCodeImport(false)}>
          <section className="modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div><span className="eyebrow">PRACTICAL IMPORT</span><h2>Import using code</h2></div>
              <button className="icon-button" onClick={() => setShowCodeImport(false)} aria-label="Close code import"><X size={18} /></button>
            </div>
            <p>Enter the share code for a .clab practical package.</p>
            <label>Share code
              <input value={shareCodeInput} onChange={(event) => setShareCodeInput(event.target.value)} placeholder="CLAB-7K92PX" autoCapitalize="characters" />
            </label>
            {importMessage && <div className="inline-notice"><CloudOff size={15} /><span>{importMessage}</span></div>}
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setShowCodeImport(false)}>Cancel</button>
              <button className="primary-button" disabled={importingCode || !isOnline} onClick={importUsingCode}>
                <Download size={16} /> {importingCode ? 'Importing…' : 'Download and import'}
              </button>
            </div>
          </section>
        </div>
      )}

      {startTarget && <StartPractical practical={startTarget} onClose={() => setStartTarget(null)} onOpen={onOpenWorkspace} />}
      {importConflict && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setImportConflict(null)}>
          <section className="modal import-conflict-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">PACKAGE CONFLICT</span>
                <h2>This experiment already exists</h2>
              </div>
              <button className="icon-button" onClick={() => setImportConflict(null)}><X size={18} /></button>
            </div>
            <p className="conflict-copy">
              {importConflict.independentChanges
                ? 'Both copies contain independent changes. Replace the local record or keep the existing copy.'
                : `The local copy is revision ${importConflict.existingRevision}. The package contains revision ${importConflict.incomingRevision}. Replace the local copy or keep the existing copy.`}
            </p>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setImportConflict(null)}>Keep local</button>
              <button className="primary-button" onClick={() => applyPackageImport(importConflict.packageData, importConflict.filename)}>Replace local</button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

function StartPractical({ practical, onClose, onOpen }) {
  const [mode, setMode] = useState('team')
  const [groupSize, setGroupSize] = useState(3)
  const [names, setNames] = useState('You, Ada Mensah, Tobi Akin')

  function begin() {
    const list = names.split(',').map((name) => name.trim()).filter(Boolean)
    onOpen(practical, { mode, participants: list, groupSize: mode === 'groups' ? Number(groupSize) : list.length })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header"><div><span className="eyebrow">NEW SESSION</span><h2>Start {practical.title}</h2></div><button className="icon-button" onClick={onClose}><X size={18} /></button></div>
        <div className="choice-grid">
          <button className={`choice-card ${mode === 'team' ? 'active' : ''}`} onClick={() => setMode('team')}><Users size={20} /><strong>Together as one team</strong><span>One shared experiment record.</span></button>
          <button className={`choice-card ${mode === 'groups' ? 'active' : ''}`} onClick={() => setMode('groups')}><Users size={20} /><strong>Split into groups</strong><span>Create smaller working groups.</span></button>
        </div>
        {mode === 'groups' ? (
          <div className="form-grid">
            <label>Target group size<input type="number" min="1" value={groupSize} onChange={(event) => setGroupSize(event.target.value)} /></label>
            <label>Participant names<textarea value={names} onChange={(event) => setNames(event.target.value)} /></label>
          </div>
        ) : (
          <label>Participant names<textarea value={names} onChange={(event) => setNames(event.target.value)} /></label>
        )}
        {mode === 'groups' && Number(groupSize) > 0 && names && (
          <div className="group-preview"><strong>Automatic assignment preview</strong><p>{names.split(',').filter(Boolean).length} participants · groups of up to {groupSize}</p></div>
        )}
        <div className="modal-actions"><button className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" onClick={begin}>Create session <ArrowRight size={16} /></button></div>
      </section>
    </div>
  )
}
