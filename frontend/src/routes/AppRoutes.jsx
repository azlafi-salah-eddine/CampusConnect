import { Navigate, Route, Routes } from 'react-router-dom'
import { FullPageLoader } from '../components/LoadingSpinner'
import useAuth from '../hooks/useAuth'
import AppLayout from '../layouts/AppLayout'
import ClubAdhesionRequestsPage from '../pages/adhesions/ClubAdhesionRequestsPage'
import MyAdhesionsPage from '../pages/adhesions/MyAdhesionsPage'
import AdminDashboard from '../pages/admin/AdminDashboard'
import ClubManagementPage from '../pages/admin/ClubManagementPage'
import ResponsibleDesignationPage from '../pages/admin/ResponsibleDesignationPage'
import LoginPage from '../pages/auth/LoginPage'
import RegisterPage from '../pages/auth/RegisterPage'
import ClubDetailsPage from '../pages/clubs/ClubDetailsPage'
import ClubsPage from '../pages/clubs/ClubsPage'
import NotFoundPage from '../pages/NotFoundPage'
import OrganizerDashboard from '../pages/organizer/OrganizerDashboard'
import ProfilePage from '../pages/profile/ProfilePage'
import StudentDashboard from '../pages/student/StudentDashboard'
import { dashboardPath } from '../utils/constants'
import ProtectedRoute from './ProtectedRoute'

function RootRedirect() {
  const { user, loading } = useAuth()

  if (loading) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace />

  return <Navigate to={dashboardPath(user.role)} replace />
}

function DashboardRedirect() {
  const { user } = useAuth()

  return <Navigate to={dashboardPath(user.role)} replace />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardRedirect />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/clubs" element={<ClubsPage />} />
          <Route path="/clubs/:clubId" element={<ClubDetailsPage />} />

          <Route element={<ProtectedRoute roles={['etudiant']} />}>
            <Route path="/dashboard/etudiant" element={<StudentDashboard />} />
            <Route path="/adhesions" element={<MyAdhesionsPage />} />
            <Route path="/clubs/:clubId/requests" element={<ClubAdhesionRequestsPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['organisateur']} />}>
            <Route path="/dashboard/organisateur" element={<OrganizerDashboard />} />
          </Route>

          <Route element={<ProtectedRoute roles={['administrateur']} />}>
            <Route path="/dashboard/admin" element={<AdminDashboard />} />
            <Route path="/admin/clubs" element={<ClubManagementPage />} />
            <Route path="/admin/responsables" element={<ResponsibleDesignationPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
