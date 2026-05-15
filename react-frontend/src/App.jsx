import { Navigate, Route, Routes } from 'react-router-dom'
import { Spinner } from 'react-bootstrap'
import { useAuth } from './context/AuthContext.jsx'
import NavBar from './components/NavBar.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import ExpensesPage from './pages/ExpensesPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import AdminUsersPage from './pages/AdminUsersPage.jsx'
import AdminActivityPage from './pages/AdminActivityPage.jsx'

export default function App() {
  const { status } = useAuth()

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
        <Spinner animation="border" role="status" />
      </div>
    )
  }

  return (
    <>
      <NavBar />
      <div className="container-lg py-4 page-fade">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/expenses"
            element={
              <ProtectedRoute>
                <ExpensesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute adminOnly>
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activity"
            element={
              <ProtectedRoute adminOnly>
                <AdminActivityPage />
              </ProtectedRoute>
            }
          />

          <Route path="/" element={<Navigate to="/expenses" replace />} />
          <Route path="*" element={<Navigate to="/expenses" replace />} />
        </Routes>
      </div>
    </>
  )
}
