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

  useEffect(() => {
    let active = true
    Promise.all([getAll('records'), getAll('practicals'), getAll('downloads')]).then(([records, practicals, downloads]) => {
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
            contributions: record.participants?.length || 0,
          }] : []
        })
        .slice(0, 3)
      if (active) setRecentPracticals(recent)
    })
    return () => { active = false }
  }, [])

  const activePractical = recentPracticals[0]

  return (
    <main className="dashboard">
      <header className="welcome-section dashboard-header">
        <div>
          <span className="eyebrow">MONDAY · 14 DECEMBER 2026</span>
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
        <div className="stats-grid">
          <StatCard
            title="Practicals completed"
            value="08"
            icon={FlaskConical}
            trend="+2"
            description="this month"
          />
          <StatCard
            title="My contributions"
            value="24"
            icon={GitBranch}
            trend="+6"
            description="this month"
          />
          <StatCard
            title="Pending submissions"
            value="02"
            icon={FileClock}
            description="Awaiting submission"
          />
        </div>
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
        </div> : <div className="column-empty">No practical activity yet.</div>}
      </section>
    </main>
  )
}