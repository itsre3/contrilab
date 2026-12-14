import { useEffect, useState } from 'react'
import { FileText, CloudOff, CheckCircle2, RotateCcw } from 'lucide-react'
import { getAll, putOne } from '../data/storage'

export default function Submissions({ onOpenRecord }) {
  const [records, setRecords] = useState([])
  const [queue, setQueue] = useState([])
  useEffect(() => {
    Promise.all([getAll('records'), getAll('syncQueue')]).then(([items, pending]) => { setRecords(items); setQueue(pending) })
  }, [])

  async function moveToDraft(record) {
    const next = { ...record, status: 'draft', updatedAt: new Date().toISOString() }
    await putOne('records', next)
    setRecords((items) => items.map((item) => item.id === next.id ? next : item))
  }

  const groups = [
    { key: 'draft', label: 'Drafts', icon: FileText },
    { key: 'pending-sync', label: 'Waiting to sync', icon: CloudOff },
    { key: 'submitted', label: 'Submitted', icon: CheckCircle2 },
  ]
  return (
    <main className="page-shell">
      <header className="page-header"><div><span className="eyebrow">LOCAL RECORDS</span><h1>Submissions</h1><p>Manage saved records and offline synchronization states.</p></div></header>
      {queue.length > 0 && <div className="sync-banner"><CloudOff size={17} /><div><strong>{queue.length} change{queue.length === 1 ? '' : 's'} waiting to sync</strong><p>No server connection is configured. Nothing has been sent externally.</p></div></div>}
      <div className="submission-columns">
        {groups.map(({ key, label, icon: Icon }) => {
          const items = records.filter((record) => record.status === key)
          return (
            <section className="submission-column" key={key}>
              <div className="submission-heading"><Icon size={16} /><h2>{label}</h2><span>{items.length}</span></div>
              {items.length ? items.map((record) => (
                <article className="submission-card" key={record.id}>
                  <div><span className="course-code">{record.mode === 'groups' ? 'GROUP' : 'TEAM'}</span><h3>{record.title}</h3><p>Updated {new Date(record.updatedAt).toLocaleString()}</p></div>
                  <div className="submission-card-actions"><button className="text-button" onClick={() => onOpenRecord(record)}>Open record</button>{key !== 'submitted' && <button className="icon-button" title="Move to draft" onClick={() => moveToDraft(record)}><RotateCcw size={15} /></button>}</div>
                </article>
              )) : <div className="column-empty">No {label.toLowerCase()}</div>}
            </section>
          )
        })}
      </div>
    </main>
  )
}
