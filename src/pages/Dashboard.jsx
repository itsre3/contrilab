import { useEffect, useState } from 'react'
import {
  FlaskConical,
  GitBranch,
  FileClock,
  ArrowRight,
  Plus,
  Clock3,
  ChevronRight,
} from 'lucide-react'

import StatCard from '../components/StatCard'
import PracticalCard from '../components/PracticalCard'
import { getAll } from '../data/storage'

export default function Dashboard({ onNavigate }) {
  const [recentPracticals, setRecentPracticals] = useState([])
  const [activityCounts, setActivityCounts] = useState(null)
  const [activityError, setActivityError] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([getAll('records'), getAll('practicals'), getAll('downloads')]).then(([records, practicals, downloads]) => {
      const submittedCount = records.filter((record) => record.status === 'submitted').length
      const unsubmittedCount = records.filter((record) => record.status !== 'submitted').length
      const practicalById = new Map(practicals.map((item) => [item.id, item]))
      downloads.forEach((item) => {
        const prepared = item.content?.experiment?.prepared || item.content
        if (prepared?.id && !practicalById.has(prepared.id)) practicalById.set(prepared.id, prepared)
      })
      const recent = records
        .sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt))
        .flatMap((record) => {
          const practical = practicalById.get(record.practicalId)
          return practical ? [{
            title: practical.title || record.title,
            course: practical.course || practical.department || practical.code || 'Practical',
            date: new Date(record.updatedAt).toLocaleDateString(),
            status: record.status === 'submitted' ? 'Completed' : 'In Progress',
          }] : []
        })
        .slice(0, 3)
      if (active) {
        setActivityCounts({
          submitted: submittedCount,
          records: records.length,
          unsubmitted: unsubmittedCount,
        })
        setRecentPracticals(recent)
      }
    })
      .catch(() => {
        if (active) setActivityError(true)
      })
    return () => { active = false }
  }, [])

  const activePractical = recentPracticals[0]
  const today = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date()).toUpperCase().replace(', ', ' · ')

  return (
    <main className="dashboard">
      <header className="welcome-section dashboard-header">
        <div>
          <span className="eyebrow">{today}</span>
          <h1>Laboratory workspace</h1>
        </div>
        <button
          className="primary-button"
          onClick={() => onNavigate?.('Practicals')}
        >
          <Plus size={18} />
          Start a practical
        </button>
      </header>
      {activePractical && <section className="current-practical compact-current">
        <div className="current-practical-info">
          <div className="section-kicker">
            <span className="live-dot" />
            ACTIVE RECORD
          </div>
          <h2>{activePractical.title}</h2>
          <p>{activePractical.course}</p>
          <div className="activity-meta">
            <span><Clock3 size={15} /> {activePractical.date}</span>
            <span className="activity-divider" />
            <span>{activePractical.status}</span>
          </div>
          <button
            className="text-button"
            onClick={() => onNavigate?.('Practicals')}
          >
            Continue practical <ArrowRight size={16} />
          </button>
        </div>
      </section>}
      <section className="stats-section">
        <div className="section-heading">
          <div>
            <h2>Your overview</h2>
            <p>A snapshot of your practical activity.</p>
          </div>
        </div>
        {activityCounts ? (
          <div className="stats-grid">
            <StatCard
              title="Submitted practicals"
              value={activityCounts.submitted}
              icon={FlaskConical}
              description="Genuinely submitted records"
            />
            <StatCard
              title="Practical records"
              value={activityCounts.records}
              icon={GitBranch}
              description="Saved on this device"
            />
            <StatCard
              title="Unsubmitted records"
              value={activityCounts.unsubmitted}
              icon={FileClock}
              description="Draft or waiting to sync"
            />
          </div>
        ) : activityError ? (
          <div className="column-empty">Activity totals are unavailable.</div>
        ) : (
          <div className="column-empty">Loading activity totals…</div>
        )}
      </section>
      <section className="recent-section">
        <div className="section-heading">
          <div>
            <h2>Recent practicals</h2>
            <p>Pick up where you left off.</p>
          </div>
          <button
            className="view-all-button"
            onClick={() => onNavigate?.('Practicals')}
          >
            View all <ChevronRight size={16} />
          </button>
        </div>
        {recentPracticals.length ? <div className="practicals-grid">
          {recentPracticals.map((practical) => (
            <PracticalCard
              key={practical.title}
              {...practical}
              onClick={() => onNavigate?.('Practicals')}
            />
          ))}
        </div> : <div className="column-empty">{activityError ? 'Practical activity is unavailable.' : 'No practical activity yet.'}</div>}
      </section>
    </main>
  )
}