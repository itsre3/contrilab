import {
  FlaskConical,
  GitBranch,
  FileClock,
  ArrowRight,
  Plus,
  Clock3,
  ChevronRight,
  CalendarDays,
} from 'lucide-react'

import StatCard from '../components/StatCard'
import PracticalCard from '../components/PracticalCard'

const recentPracticals = [
  {
    title: 'Ohm’s Law and Resistance Measurement',
    course: 'PHY 101 — General Physics',
    date: 'Dec 10, 2026',
    status: 'Completed',
    contributions: 4,
  },
  {
    title: 'Acid-Base Titration',
    course: 'Chemistry · CHM 101',
    date: 'Dec 08, 2026',
    status: 'In Progress',
    contributions: 3,
  },
  {
    title: 'Gram Staining',
    course: 'Microbiology · MCB 201',
    date: 'Dec 05, 2026',
    status: 'Completed',
    contributions: 5,
  },
]

export default function Dashboard({ onNavigate }) {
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
      <section className="current-practical compact-current">
        <div className="current-practical-info">
          <div className="section-kicker">
            <span className="live-dot" />
            ACTIVE RECORD
          </div>
          <h2>Ohm’s Law and Resistance Measurement</h2>
          <p>PHY 101 — General Physics</p>
          <div className="activity-meta">
            <span><Clock3 size={15} /> 20 minutes ago</span>
            <span className="activity-divider" />
            <span>Draft saved locally</span>
          </div>
          <button
            className="text-button"
            onClick={() => onNavigate?.('Practicals')}
          >
            Continue practical <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <section className="schedule-strip">
        <div className="schedule-title"><CalendarDays size={17} /><div><strong>Upcoming practical</strong><span>Monday, 14 Dec · 10:00</span></div></div>
        <div className="schedule-practical"><strong>Ohm’s Law and Resistance Measurement</strong><span>Physics Laboratory · PHY 101</span></div>
        <button className="text-button" onClick={() => onNavigate?.('Practicals')}>Open <ArrowRight size={15} /></button>
      </section>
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
        <div className="practicals-grid">
          {recentPracticals.map((practical) => (
            <PracticalCard
              key={practical.title}
              {...practical}
              onClick={() => onNavigate?.('Practicals')}
            />
          ))}
        </div>
      </section>
    </main>
  )
}