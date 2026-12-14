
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
import ShareLanding from './components/ShareLanding'

export default function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [expanded, setExpanded] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [role, setRole] = useState('student')
  const [workspace, setWorkspace] = useState(null)
  const landingMatch = window.location.pathname.match(/^\/practical\/([^/]+)$/)
  const [landingShareId, setLandingShareId] = useState(landingMatch?.[1] || null)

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

  function closeShareLanding() {
    setLandingShareId(null)
    window.history.replaceState({}, '', '/')
  }

  function importSharedPackage(file) {
    closeShareLanding()
    setActivePage('Practicals')
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('contrilab:clab-file', { detail: file }))
    }, 150)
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

        {landingShareId ? (
          <ShareLanding
            shareId={landingShareId}
            onImportPackage={importSharedPackage}
            onClose={closeShareLanding}
          />
        ) : workspace ? (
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
