import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import StudentNavbar from '../components/StudentNavbar'
import StudentOnboarding from '../components/StudentOnboarding'
import useAuth from '../hooks/useAuth'
import { NotificationProvider } from '../contexts/NotificationContext'

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user } = useAuth()
  const student = user?.role === 'etudiant'

  return (
    <NotificationProvider>
    <div className={'app-shell' + (student ? ' app-shell--student' : '')}>
      {!student && <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />}

      <div className="app-main">
        {student ? <StudentNavbar /> : <Navbar onMenu={() => setSidebarOpen(true)} />}
        <main className="app-content">
          <Outlet />
        </main>
      </div>
      {student ? <StudentOnboarding /> : null}
    </div>
    </NotificationProvider>
  )
}
