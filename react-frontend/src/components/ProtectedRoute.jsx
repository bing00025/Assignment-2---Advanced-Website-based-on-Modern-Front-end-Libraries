import { Navigate, useLocation } from 'react-router-dom'
import { Alert } from 'react-bootstrap'
import { useAuth } from '../context/AuthContext.jsx'

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { isAuthed, isAdmin } = useAuth()
  const location = useLocation()

  if (!isAuthed) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (adminOnly && !isAdmin) {
    return (
      <Alert variant="warning" className="mt-4">
        You do not have permission to view this page.
      </Alert>
    )
  }
  return children
}
