import { useCallback, useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, Form, Modal, Spinner, Table } from 'react-bootstrap'
import client, { extractError } from '../api/client.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'

// render an ISO timestamp as a short, locale-friendly date/time. returns a
// human-readable fallback for nulls and unparseable values so the admin table
// never shows a blank cell or a hydration-style error.
function formatLastLogin(value) {
  if (!value) return 'Never'
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return '-'
  return dt.toLocaleString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

const EMPTY_NEW_USER = {
  username: '',
  email: '',
  password: '',
  role: 'user',
}

export default function AdminUsersPage() {
  const { show } = useToast()
  const { user: me } = useAuth()

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [deleting, setDeleting] = useState(null)
  const [resetting, setResetting] = useState(null)
  const [newPassword, setNewPassword] = useState('')

  const [creating, setCreating] = useState(false)
  const [newUser, setNewUser] = useState(EMPTY_NEW_USER)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const { data } = await client.get('/users')
      setUsers(data)
    } catch (err) {
      setError(extractError(err, 'Could not load users.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const openCreate = () => {
    setNewUser(EMPTY_NEW_USER)
    setCreating(true)
  }

  const submitCreate = async (event) => {
    event.preventDefault()
    if (submitting) return

    const username = newUser.username.trim()
    const password = newUser.password
    if (username.length < 3 || username.length > 30) {
      show('Username must be between 3 and 30 characters.', 'warning')
      return
    }
    if (password.length < 6) {
      show('Password must be at least six characters.', 'warning')
      return
    }

    setSubmitting(true)
    try {
      await client.post('/users', {
        username,
        email: newUser.email.trim(),
        password,
        role: newUser.role,
      })
      show(`${username} has been added.`, 'success')
      setCreating(false)
      setNewUser(EMPTY_NEW_USER)
      load()
    } catch (err) {
      show(extractError(err, 'Could not create the user.'), 'danger')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleRole = async (target) => {
    const nextRole = target.role === 'admin' ? 'user' : 'admin'
    try {
      await client.patch(`/users/${target.id}`, { role: nextRole })
      show(`${target.username} is now ${nextRole === 'admin' ? 'an administrator' : 'a regular user'}.`, 'success')
      load()
    } catch (err) {
      show(extractError(err, 'Could not change the role.'), 'danger')
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await client.delete(`/users/${deleting.id}`)
      show(`${deleting.username} was removed.`, 'success')
      setDeleting(null)
      load()
    } catch (err) {
      show(extractError(err, 'Could not delete the user.'), 'danger')
    }
  }

  const submitPasswordReset = async (event) => {
    event.preventDefault()
    if (!resetting || newPassword.length < 6) {
      show('Password must be at least six characters.', 'warning')
      return
    }
    try {
      await client.patch(`/users/${resetting.id}`, { password: newPassword })
      show(`Password reset for ${resetting.username}.`, 'success')
      setResetting(null)
      setNewPassword('')
    } catch (err) {
      show(extractError(err, 'Could not reset the password.'), 'danger')
    }
  }

  return (
    <>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div>
          <h1 className="h3 mb-0">Manage users</h1>
          <span className="text-muted small">{users.length} total</span>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <i className="bi bi-person-plus me-1" />
          Add user
        </Button>
      </div>

      <Card className="shadow-sm">
        <Card.Body className="p-0">
          {loading ? (
            <div className="py-5 text-center">
              <Spinner animation="border" />
            </div>
          ) : error ? (
            <Alert variant="danger" className="m-3 mb-0">
              {error}
            </Alert>
          ) : (
            <Table hover responsive className="mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Last login</th>
                  <th className="text-end" style={{ width: 260 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="fw-semibold">
                      {u.username}
                      {me && u.id === me.id && (
                        <Badge bg="secondary" className="ms-2">
                          you
                        </Badge>
                      )}
                    </td>
                    <td className="text-muted">{u.email || '-'}</td>
                    <td>
                      <Badge bg={u.role === 'admin' ? 'warning' : 'info'} className="text-dark">
                        {u.role}
                      </Badge>
                    </td>
                    <td className="text-muted small">
                      {u.created_at ? u.created_at.slice(0, 10) : '-'}
                    </td>
                    <td className="text-muted small">
                      {u.last_login_at ? (
                        formatLastLogin(u.last_login_at)
                      ) : (
                        <span className="fst-italic">Never</span>
                      )}
                    </td>
                    <td className="text-end">
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        className="me-1"
                        onClick={() => toggleRole(u)}
                      >
                        {u.role === 'admin' ? 'Demote' : 'Promote'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-primary"
                        className="me-1"
                        onClick={() => {
                          setResetting(u)
                          setNewPassword('')
                        }}
                      >
                        Reset password
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => setDeleting(u)}
                        disabled={me && u.id === me.id}
                      >
                        <i className="bi bi-trash" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      <ConfirmDialog
        show={Boolean(deleting)}
        title="Delete this user?"
        message={
          deleting
            ? `All expenses and activities for ${deleting.username} will be removed. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

      <Modal
        show={creating}
        onHide={() => (submitting ? null : setCreating(false))}
        centered
        backdrop={submitting ? 'static' : true}
      >
        <Form onSubmit={submitCreate}>
          <Modal.Header closeButton={!submitting}>
            <Modal.Title>Add a new user</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form.Group controlId="newUsername" className="mb-3">
              <Form.Label>Username</Form.Label>
              <Form.Control
                type="text"
                value={newUser.username}
                onChange={(e) =>
                  setNewUser({ ...newUser, username: e.target.value })
                }
                minLength={3}
                maxLength={30}
                required
                autoFocus
              />
              <Form.Text>
                Three to 30 characters. Letters, numbers, hyphens and underscores only.
              </Form.Text>
            </Form.Group>

            <Form.Group controlId="newEmail" className="mb-3">
              <Form.Label>Email (optional)</Form.Label>
              <Form.Control
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                placeholder="user@example.com"
              />
            </Form.Group>

            <Form.Group controlId="newPasswordInit" className="mb-3">
              <Form.Label>Initial password</Form.Label>
              <Form.Control
                type="password"
                value={newUser.password}
                onChange={(e) =>
                  setNewUser({ ...newUser, password: e.target.value })
                }
                minLength={6}
                required
              />
              <Form.Text>At least six characters.</Form.Text>
            </Form.Group>

            <Form.Group controlId="newRole">
              <Form.Label>Role</Form.Label>
              <Form.Select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              >
                <option value="user">User</option>
                <option value="admin">Administrator</option>
              </Form.Select>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="outline-secondary"
              onClick={() => setCreating(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner size="sm" animation="border" className="me-2" />
                  Creating...
                </>
              ) : (
                'Create user'
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={Boolean(resetting)} onHide={() => setResetting(null)} centered>
        <Form onSubmit={submitPasswordReset}>
          <Modal.Header closeButton>
            <Modal.Title>Reset password</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p className="mb-3 small text-muted">
              Set a new password for {resetting ? resetting.username : ''}.
            </p>
            <Form.Group controlId="newPassword">
              <Form.Label>New password</Form.Label>
              <Form.Control
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                required
                autoFocus
              />
              <Form.Text>At least six characters.</Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setResetting(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save new password
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  )
}
