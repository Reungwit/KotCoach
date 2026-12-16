import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AdminPage from './pages/AdminPage'
import DebugLogsHistoryPage from './pages/DebugLogsHistoryPage'
import LoginPage from './pages/LoginPage'
import WorkspacePage from './pages/WorkspacePage'

const STUDENT_STORAGE_KEY = 'kotcoach_student'

/**
 * Route guard that ensures a valid student session exists in localStorage before rendering WorkspacePage.
 *
 * @returns {JSX.Element} WorkspacePage when authenticated, or Navigate redirect to /login.
 */
function ProtectedWorkspaceRoute() {
  const raw = localStorage.getItem(STUDENT_STORAGE_KEY)
  if (!raw) {
    return <Navigate to="/login" replace />
  }

  try {
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.id) {
      return <Navigate to="/login" replace />
    }
  } catch {
    localStorage.removeItem(STUDENT_STORAGE_KEY)
    return <Navigate to="/login" replace />
  }

  return <WorkspacePage />
}

/**
 * Root application router for KotCoach.
 *
 * @returns {JSX.Element} Configured BrowserRouter with /login, /, and /admin routes.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<ProtectedWorkspaceRoute />} />
        <Route path="/logs" element={<DebugLogsHistoryPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
