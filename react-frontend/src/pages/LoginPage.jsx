import { useState } from 'react'
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { extractError } from '../api/client.js'

export default function LoginPage() {
  const { login, isAuthed } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (isAuthed) {
    navigate('/expenses', { replace: true })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(username.trim(), password)
      const target = (location.state && location.state.from && location.state.from.pathname) || '/expenses'
      navigate(target, { replace: true })
    } catch (err) {
      setError(extractError(err, 'Could not log you in. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="d-flex justify-content-center">
      <Card className="shadow-sm" style={{ maxWidth: 420, width: '100%' }}>
        <Card.Body className="p-4">
          <h1 className="h4 mb-3">Log in</h1>
          <p className="text-muted small mb-3">
            Welcome back. Enter your username and password to continue.
          </p>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="loginUsername">
              <Form.Label>Username</Form.Label>
              <Form.Control
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
                autoComplete="username"
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="loginPassword">
              <Form.Label>Password</Form.Label>
              <Form.Control
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </Form.Group>
            <Button type="submit" variant="primary" className="w-100" disabled={busy}>
              {busy ? <Spinner animation="border" size="sm" /> : 'Log in'}
            </Button>
          </Form>
          <div className="text-center mt-3 small text-muted">
            New here?{' '}
            <Link to="/register">Create an account</Link>
          </div>
        </Card.Body>
      </Card>
    </div>
  )
}
