
import { useState } from 'react'
import { Menu, Microscope } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Practicals from './pages/Practicals'
import Workspace from './pages/Workspace'
import Contributions from './pages/Contributions'
import Submissions from './pages/Submissions'
import Lecturer from './pages/Lecturer'
import { initializeLocalData } from './data/storage'
import { samplePracticals, sampleRecords } from './data/sampleData'
import { useEffect } from 'react'

export default function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [expanded, setExpanded] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [role, setRole] = useState('student')
  const [workspace, setWorkspace] = useState(null)

  useEffect(() => {
    async function seed() {
      await initializeLocalData(samplePracticals, sampleRecords)
    }
    seed()
  }, [])

  const navigate = (page) => {
    setActivePage(page)
    setWorkspace(null)
    setMobileOpen(false)
  }

  function openWorkspace(practical, sessionConfig) {
    setWorkspace({ practical, sessionConfig, recordId: null })
  }

  function openRecord(record) {
    setWorkspace({ practical: null, recordId: record.id, sessionConfig: null })
  }

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={navigate}
        expanded={expanded}
        onToggle={() => setExpanded(value => !value)}
        isOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        role={role}
        onRoleChange={(nextRole) => {
          setRole(nextRole)
          setActivePage(nextRole === 'lecturer' ? 'Lecturer' : 'Dashboard')
        }}
      />

      <div className="main-content">
        <header className="mobile-header">
          <button
            className="mobile-menu-button"
            onClick={() => setMobileOpen(value => !value)}
            aria-label="Toggle navigation"
          >
            <Menu size={23} />
          </button>

          <div className="mobile-brand">
            <Microscope size={19} />
            <span>
              Contri<span className="brand-highlight">Lab</span>
            </span>
          </div>
        </header>

        {workspace ? (
          <Workspace practical={workspace.practical} sessionConfig={workspace.sessionConfig} recordId={workspace.recordId} onBack={() => setWorkspace(null)} />
        ) : activePage === 'Dashboard' ? (
          <Dashboard onNavigate={navigate} />
        ) : activePage === 'Practicals' ? (
          <Practicals onOpenWorkspace={openWorkspace} />
        ) : activePage === 'My Contributions' ? (
          <Contributions onOpenRecord={openRecord} />
        ) : activePage === 'Submissions' ? (
          <Submissions onOpenRecord={openRecord} />
        ) : activePage === 'Lecturer' ? (
          <Lecturer />
        ) : (
          <main className="placeholder-page"><span className="eyebrow">CONTRILAB WORKSPACE</span><h1>{activePage}</h1></main>
        )}
      </div>
    </div>
  )
}
