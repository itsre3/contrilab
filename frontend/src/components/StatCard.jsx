import { TrendingUp } from 'lucide-react'

export default function StatCard({ title, value, icon: Icon, trend, description }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <span className="stat-title">{title}</span>
        <div className="stat-icon">
          <Icon size={19} strokeWidth={1.8} />
        </div>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-footer">
        {trend && (
          <span className="stat-trend">
            <TrendingUp size={13} />
            {trend}
          </span>
        )}
        <span className="stat-description">{description}</span>
      </div>
    </div>
  )
}