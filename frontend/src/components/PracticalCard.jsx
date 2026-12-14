import { ArrowUpRight, FlaskConical } from 'lucide-react'

export default function PracticalCard({
  title,
  course,
  date,
  status = 'Completed',
  contributions,
  onClick,
}) {
  return (
    <button className="practical-card" onClick={onClick}>
      <div className="practical-card-top">
        <div className="practical-icon">
          <FlaskConical size={20} />
        </div>
        <span className={`practical-status ${status.toLowerCase()}`}>
          {status}
        </span>
      </div>
      <div className="practical-card-content">
        <h3>{title}</h3>
        <p>{course}</p>
      </div>
      <div className="practical-card-footer">
        <span>{date}</span>
        <span>{contributions} contributions</span>
      </div>
      <div className="practical-card-arrow">
        <ArrowUpRight size={17} />
      </div>
    </button>
  )
}