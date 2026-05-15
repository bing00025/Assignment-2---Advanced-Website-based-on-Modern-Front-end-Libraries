import { useState } from 'react'
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { extractError } from '../api/client.js'

export default function RegisterPage() {
  const { register, isAuthed } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (isAuthed) {
    navigate('/expenses', { replace: true })
  }

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    if (form.password !== form.confirm) {
      setError('The two passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      navigate('/expenses', { replace: true })
    } catch (err) {
      setError(extractError(err, 'Could not create your account. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="d-flex justify-content-center">
      <Card className="shadow-sm" style={{ maxWidth: 460, width: '100%' }}>
        <Card.Body className="p-4">
          <h1 className="h4 mb-3">Create your account</h1>
          <p className="text-muted small mb-3">
            Track your spending, see where your money goes, and stay on top of your budget.
          </p>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="regUsername">
              <Form.Label>Username</Form.Label>
              <Form.Control value={form.username} onChange={update('username')} required autoFocus />
              <Form.Text>Three to 30 characters. Letters, numbers, hyphen and underscore only.</Form.Text>
            </Form.Group>
            <Form.Group className="mb-3" controlId="regEmail">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" value={form.email} onChange={update('email')} required />
            </Form.Group>
            <Form.Group className="mb-3" controlId="regPassword">
              <Form.Label>Password</Form.Label>
              <Form.Control
                type="password"
                value={form.password}
                onChange={update('password')}
                required
                minLength={6}
              />
              <Form.Text>At least six characters.</Form.Text>
            </Form.Group>
            <Form.Group className="mb-3" controlId="regConfirm">
              <Form.Label>Confirm password</Form.Label>
              <Form.Control
                type="password"
                value={form.confirm}
                onChange={update('confirm')}
                required
              />
            </Form.Group>
            <Button type="submit" variant="primary" className="w-100" disabled={busy}>
              {busy ? <Spinner animation="border" size="sm" /> : 'Sign up'}
            </Button>
          </Form>
          <div className="text-center mt-3 small text-muted">
            Already have an account? <Link to="/login">Log in</Link>
          </div>
        </Card.Body>
      </Card>
    </div>
  )
}
