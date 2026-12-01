import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { FullPageLoader } from '../components/LoadingSpinner'
import useAuth from '../hooks/useAuth'
import PublicLayout from '../layouts/PublicLayout'
import AppLayout from '../layouts/AppLayout'
import ClubAdhesionRequestsPage from '../pages/adhesions/ClubAdhesionRequestsPage'
import MyAdhesionsPage from '../pages/adhesions/MyAdhesionsPage'
import AdminDashboard from '../pages/admin/AdminDashboard'
import ClubManagementPage from '../pages/admin/ClubManagementPage'
import ResponsibleDesignationPage from '../pages/admin/ResponsibleDesignationPage'
import UserManagementPage from '../pages/admin/UserManagementPage'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import LoginPage from '../pages/auth/LoginPage'
import OrganizerActivationPage from '../pages/auth/OrganizerActivationPage'
import RegisterPage from '../pages/auth/RegisterPage'
import VerifyEmailPage from '../pages/auth/VerifyEmailPage'
import ClubDetailsPage from '../pages/clubs/ClubDetailsPage'
import ClubsPage from '../pages/clubs/ClubsPage'
import NotFoundPage from '../pages/NotFoundPage'
import OrganizerDashboard from '../pages/organizer/OrganizerDashboard'
import ProfilePage from '../pages/profile/ProfilePage'
import StudentDashboard from '../pages/student/StudentDashboard'
const EventsPage = lazyPage(() => import('../pages/events/EventsPage'))
const EventDetailsPage = lazyPage(() => import('../pages/events/EventDetailsPage'))
const ParticipantsPage = lazyPage(() => import('../pages/events/ParticipantsPage'))
const RegistrationsPage = lazyPage(() => import('../pages/events/RegistrationsPage'))
const ParticipationHistoryPage = lazyPage(() => import('../pages/events/ParticipationHistoryPage'))
const EquipmentPage = lazyPage(() => import('../pages/equipment/EquipmentPage'))
const EquipmentDetailsPage = lazyPage(() => import('../pages/equipment/EquipmentDetailsPage'))
const ReservationsPage = lazyPage(() => import('../pages/equipment/ReservationsPage'))
const ReservationRequestsPage = lazyPage(() => import('../pages/admin/ReservationRequestsPage'))
const NotificationsPage = lazyPage(() => import('../pages/notifications/NotificationsPage'))
const MessagesPage = lazyPage(() => import('../pages/messages/MessagesPage'))
const LandingPage = lazyPage(() => import('../pages/public/LandingPage'))
const PublicCatalogPage = lazyPage(() => import('../pages/public/PublicCatalogPage'))
import { dashboardPath } from '../utils/constants'
import ProtectedRoute from './ProtectedRoute'

function lazyPage(loader) {
  const Page = lazy(loader)
  return function DeferredPage(props) {
    return <Suspense fallback={<FullPageLoader />}><Page {...props} /></Suspense>
  }
}

function CatalogLayout() {
  const { user, loading } = useAuth()

  if (loading) return <FullPageLoader />

  return user ? <AppLayout /> : <PublicLayout />
}

function CatalogPage({ SignedInPage, kind, detail }) {
  const { user } = useAuth()

  return user ? <SignedInPage /> : <PublicCatalogPage key={kind + (detail ? '-detail' : '')} kind={kind} detail={detail} />
}

function AuthSessionRoute() {
  const { loading } = useAuth()
  return loading ? <FullPageLoader /> : <Outlet />
}

function DashboardRedirect() {
  const { user } = useAuth()

  return <Navigate to={dashboardPath(user.role)} replace />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
      </Route>
      <Route element={<CatalogLayout />}>
        <Route path="/clubs" element={<CatalogPage SignedInPage={ClubsPage} kind="clubs" />} />
        <Route path="/clubs/:clubId" element={<CatalogPage SignedInPage={ClubDetailsPage} kind="clubs" detail />} />
        <Route path="/evenements" element={<CatalogPage SignedInPage={EventsPage} kind="events" />} />
        <Route path="/evenements/:eventId" element={<CatalogPage SignedInPage={EventDetailsPage} kind="events" detail />} />
      </Route>
      <Route element={<AuthSessionRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/activation-organisateur" element={<OrganizerActivationPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardRedirect />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/evenements/:eventId/participants" element={<ParticipantsPage />} />
          <Route path="/materiel" element={<EquipmentPage />} />
          <Route path="/materiel/:materialId" element={<EquipmentDetailsPage />} />
          <Route path="/reservations" element={<ReservationsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />

          <Route element={<ProtectedRoute roles={['etudiant', 'organisateur']} />}>
            <Route path="/messages" element={<MessagesPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['etudiant']} />}>
            <Route path="/dashboard/etudiant" element={<StudentDashboard />} />
            <Route path="/adhesions" element={<MyAdhesionsPage />} />
            <Route path="/inscriptions" element={<RegistrationsPage />} />
            <Route path="/participations" element={<ParticipationHistoryPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['etudiant', 'administrateur']} />}>
            <Route path="/clubs/:clubId/requests" element={<ClubAdhesionRequestsPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['organisateur']} />}>
            <Route path="/dashboard/organisateur" element={<OrganizerDashboard />} />
          </Route>

          <Route element={<ProtectedRoute roles={['administrateur']} />}>
            <Route path="/dashboard/admin" element={<AdminDashboard />} />
            <Route path="/admin/utilisateurs" element={<UserManagementPage />} />
            <Route path="/admin/clubs" element={<ClubManagementPage />} />
            <Route path="/admin/responsables" element={<ResponsibleDesignationPage />} />
            <Route path="/admin/reservations" element={<ReservationRequestsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
