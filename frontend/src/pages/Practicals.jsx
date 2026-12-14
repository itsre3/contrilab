import { useEffect, useMemo, useState } from 'react'
import { Download, Search, SlidersHorizontal, Users, X, Check, ArrowRight, Upload } from 'lucide-react'
import { getAll, getOne, putOne, deleteOne } from '../data/storage'
import { samplePracticals } from '../data/sampleData'
import { readClabFile } from '../utils/clabPackage'

export default function Practicals({ onOpenWorkspace }) {
  const [tab, setTab] = useState('available')
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('All')
  const [downloads, setDownloads] = useState([])
  const [practicals, setPracticals] = useState(samplePracticals)
  const [selected, setSelected] = useState(null)
  const [startTarget, setStartTarget] = useState(null)
  const [importConflict, setImportConflict] = useState(null)
  const [importMessage, setImportMessage] = useState('')

  useEffect(() => {
    Promise.all([getAll('practicals'), getAll('downloads')]).then(([stored, downloaded]) => {
      if (stored.length) setPracticals(stored)
      setDownloads(downloaded)
    })
  }, [])

  useEffect(() => {
    const listener = (event) => importPackageFile(event.detail)
    window.addEventListener('contrilab:clab-file', listener)
    return () => window.removeEventListener('contrilab:clab-file', listener)
  })

  const downloadedIds = useMemo(() => new Set(downloads.map((item) => item.id)), [downloads])
  const published = practicals.filter((item) => item.status === 'published')
  const visible = published.filter((item) => {
    const matchesQuery = `${item.title} ${item.code}`.toLowerCase().includes(query.toLowerCase())
    const matchesDepartment = department === 'All' || item.department === department
    const matchesTab = tab === 'available' || downloadedIds.has(item.id)
    return matchesQuery && matchesDepartment && matchesTab
  })

  async function toggleDownload(practical) {
    if (downloadedIds.has(practical.id)) {
      await deleteOne('downloads', practical.id)
      setDownloads((items) => items.filter((item) => item.id !== practical.id))
      return
    }
    const packageData = { id: practical.id, downloadedAt: new Date().toISOString(), content: practical }
    await putOne('downloads', packageData)
    setDownloads((items) => [...items, packageData])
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
          setImportConflict({ packageData, existing, incomingRevision, existingRevision })
          return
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
            existing,
            existingRevision: existing?.revision?.number || existing?.version || 1,
            incomingRevision,
            independentChanges: true,
          })
          return
        }
      }

      await applyPackageImport(packageData)
    } catch (error) {
      setImportMessage(error.message || 'The selected package could not be imported.')
    }
  }

  function importPackage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) importPackageFile(file)
  }

  async function applyPackageImport(packageData) {
    const prepared = packageData.experiment.prepared
    await putOne('practicals', {
      ...prepared,
      id: packageData.experiment.stableId,
      revision: packageData.experiment.revision,
      version: packageData.experiment.revision?.number || prepared.version || 1,
      updatedAt: packageData.exportedAt,
    })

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
    setImportConflict(null)
    setImportMessage('Experiment package imported locally.')
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <span className="eyebrow">PRACTICAL LIBRARY</span>
          <h1>Practicals</h1>
          <p>Browse, download and continue laboratory work.</p>
        </div>
        <label className="secondary-button import-package-button">
          <Upload size={16} />
          Import .clab
          <input type="file" accept="*/*" onChange={importPackage} />
        </label>
      </header>

      {importMessage && <div className="inline-notice"><Check size={15} /><span>{importMessage}</span><button onClick={() => setImportMessage('')}>Dismiss</button></div>}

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
            {[...new Set(published.map((item) => item.department))].map((course) => <option key={course}>{course}</option>)}
          </select>
        </label>
      </div>

      {visible.length ? (
        <div className="library-grid">
          {visible.map((item) => (
            <article className="library-card" key={item.id}>
              <div className="library-card-top">
                <span className="course-code">{item.code}</span>
                {downloadedIds.has(item.id) && <span className="offline-badge"><Check size={12} /> Offline</span>}
              </div>
              <h2>{item.title}</h2>
              <p>{item.description}</p>
              <div className="library-meta">
                <span>{item.department}</span>
                <span>{item.duration}</span>
                {item.academicSession && <span>{item.academicSession}</span>}
                <span>v{item.version}</span>
              </div>
              <div className="library-actions">
                <button className="secondary-button" onClick={() => setSelected(item)}>View details</button>
                <button className={downloadedIds.has(item.id) ? 'icon-text-button' : 'icon-text-button accent'} onClick={() => toggleDownload(item)}>
                  {downloadedIds.has(item.id) ? <Check size={16} /> : <Download size={16} />}
                  {downloadedIds.has(item.id) ? 'Downloaded' : 'Download'}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state"><Download size={28} /><h2>No practicals here</h2><p>Download a practical to keep it available offline.</p></div>
      )}

      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setSelected(null)}>
          <section className="modal detail-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header"><div><span className="course-code">{selected.code}</span><h2>{selected.title}</h2></div><button className="icon-button" onClick={() => setSelected(null)}><X size={18} /></button></div>
            <div className="detail-columns">
              <div><h3>Objectives</h3><ul>{selected.objectives.map((text) => <li key={text}>{text}</li>)}</ul></div>
              <div><h3>Equipment & resources</h3><ul>{selected.resources.map((text) => <li key={text}>{text}</li>)}</ul></div>
            </div>
            <div className="safety-note"><strong>Safety</strong>{selected.safety.map((text) => <p key={text}>{text}</p>)}</div>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => toggleDownload(selected)}>{downloadedIds.has(selected.id) ? 'Remove offline copy' : 'Download offline'}</button>
              <button className="primary-button" disabled={!downloadedIds.has(selected.id)} onClick={() => setStartTarget(selected)}>Start practical <ArrowRight size={16} /></button>
            </div>
            {!downloadedIds.has(selected.id) && <p className="form-hint">Download this practical before starting an offline session.</p>}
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
              <button className="primary-button" onClick={() => applyPackageImport(importConflict.packageData)}>Replace local</button>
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
