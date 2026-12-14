
import {
  LayoutDashboard,
  FlaskConical,
  GitBranch,
  FileText,
  Microscope,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react'

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Practicals', icon: FlaskConical },
  { label: 'My Contributions', icon: GitBranch },
  { label: 'Submissions', icon: FileText },
]

export default function Sidebar({
  activePage,
  onNavigate,
  expanded,
  onToggle,
  isOpen,
  onClose,
  role,
  onRoleChange,
}) {
  return (
    <>
      {isOpen && (
        <button
          className="drawer-backdrop"
          onClick={onClose}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${expanded ? 'expanded' : ''} ${isOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-top">
          <button className="desktop-nav-toggle" onClick={onToggle}>
            <Menu size={21} />
          </button>

          <div className="sidebar-brand">
            <div className="brand-icon"><Microscope size={21} /></div>
            <span>Contri<span className="brand-highlight">Lab</span></span>
          </div>

          <button className="mobile-nav-close" onClick={onClose}>
            <X size={21} />
          </button>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              title={label}
              className={`nav-item ${activePage === label ? 'active' : ''}`}
              onClick={() => {
                onNavigate(label)
                onClose()
              }}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <button className="role-switch" onClick={() => onRoleChange?.(role === 'student' ? 'lecturer' : 'student')}>
          <ShieldCheck size={17} />
          <span>{role === 'student' ? 'Lecturer mode' : 'Student mode'}</span>
        </button>

        <div className="sidebar-footer">
          <div className="sidebar-status">
            <span className="status-dot" />
            <span>Workspace active</span>
          </div>
          <p>ContriLab · Student workspace</p>
        </div>
      </aside>
    </>
  )
}
