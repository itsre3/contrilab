import { useEffect, useState } from 'react'
import { GitBranch, CheckCircle2, Clock3 } from 'lucide-react'
import { getAll } from '../data/storage'

export default function Contributions({ onOpenRecord }) {
  const [records, setRecords] = useState([])
  const [serverContributions, setServerContributions] = useState([])
  const [contributorCount, setContributorCount] = useState(0)
  useEffect(() => {
    getAll('records').then(setRecords)
    fetch('/api/shares/contributors')
      .then(async (response) => response.ok ? response.json() : { contributorCount: 0, contributions: [] })
      .then((value) => {
        setContributorCount(value.contributorCount || 0)
        setServerContributions(value.contributions || [])
      })
      .catch(() => {
        setContributorCount(0)
        setServerContributions([])
      })
  }, [])
  const mine = records.filter((record) => record.participants?.includes('You'))
  return (
    <main className="page-shell">
      <header className="page-header"><div><span className="eyebrow">PARTICIPATION</span><h1>My Contributions</h1><p>Your practical activity and shared records.</p></div></header>
      <div className="contribution-summary">
        <div><GitBranch size={20} /><strong>{mine.length}</strong><span>Practical records</span></div>
        <div><GitBranch size={20} /><strong>{contributorCount}</strong><span>Contributing installations</span></div>
        <div><CheckCircle2 size={20} /><strong>{mine.filter((item) => item.status === 'submitted').length}</strong><span>Submitted</span></div>
        <div><Clock3 size={20} /><strong>{mine.filter((item) => item.status !== 'submitted').length}</strong><span>In progress</span></div>
      </div>
      <section className="activity-section">
        <div className="section-heading"><div><h2>Activity</h2><p>Records associated with your participation.</p></div></div>
        {serverContributions.length > 0 && <div className="activity-list">{serverContributions.map((item) => (
          <div className="activity-row" key={item.practicalId}>
            <div className="activity-icon"><GitBranch size={18} /></div>
            <div><h3>{item.title}</h3><p>{item.code || 'Practical library'}</p></div>
            <span className="activity-date">{new Date(item.createdAt).toLocaleDateString()}</span>
          </div>
        ))}</div>}
        {mine.length ? <div className="activity-list">{mine.map((record) => (
          <button className="activity-row" key={record.id} onClick={() => onOpenRecord(record)}>
            <div className="activity-icon"><GitBranch size={18} /></div>
            <div><h3>{record.title}</h3><p>{record.participants.join(', ')}</p></div>
            <span className={`state-pill ${record.status}`}>{record.status === 'pending-sync' ? 'Waiting to sync' : record.status}</span>
            <span className="activity-date">{new Date(record.updatedAt).toLocaleDateString()}</span>
          </button>
        ))}</div> : <div className="empty-state"><GitBranch size={28} /><h2>No activity yet</h2></div>}
      </section>
    </main>
  )
}
