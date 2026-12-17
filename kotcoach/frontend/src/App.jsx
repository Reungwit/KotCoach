import { Suspense, lazy } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'

const AdminPage = lazy(() => import('./pages/AdminPage'))
const DebugLogsHistoryPage = lazy(() => import('./pages/DebugLogsHistoryPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const WorkspacePage = lazy(() => import('./pages/WorkspacePage'))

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
 * @returns {JSX.Element} Configured BrowserRouter with /, /home, /login, /workspace, /logs, and /admin routes.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm font-medium text-slate-500">
            กำลังโหลด...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/workspace" element={<ProtectedWorkspaceRoute />} />
          <Route path="/logs" element={<DebugLogsHistoryPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Analytics />
    </BrowserRouter>
  )
}
