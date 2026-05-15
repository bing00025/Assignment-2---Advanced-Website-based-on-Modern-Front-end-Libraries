import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner, Table } from 'react-bootstrap'
import client, { extractError } from '../api/client.js'

const ACTIONS = [
  'login',
  'logout',
  'register',
  'create_expense',
  'update_expense',
  'delete_expense',
  'update_user',
  'delete_user',
]

function formatTimestamp(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function actionVariant(action) {
  if (action === 'login' || action === 'register') return 'success'
  if (action === 'logout') return 'secondary'
  if (action && action.startsWith('delete')) return 'danger'
  if (action && action.startsWith('update')) return 'warning'
  if (action && action.startsWith('create')) return 'primary'
  return 'info'
}

export default function AdminActivityPage() {
  const [data, setData] = useState({ total: 0, items: [] })
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({ user_id: '', action: '', from: '', to: '' })
  const [offset, setOffset] = useState(0)
  const limit = 50

  useEffect(() => {
    client.get('/users').then(({ data: list }) => setUsers(list)).catch(() => {})
  }, [])

  const params = useMemo(() => {
    const out = { limit, offset }
    Object.entries(filters).forEach(([k, v]) => {
      if (v) out[k] = v
    })
    return out
  }, [filters, offset])

  const load = useCallback(async () => {
    setError('')
    try {
      const { data: payload } = await client.get('/activities', { params })
      setData(payload)
    } catch (err) {
      setError(extractError(err, 'Could not load the activity log.'))
    } finally {
      setLoading(false)
    }
  }, [params])

  useEffect(() => {
    load()
  }, [load])

  const updateFilter = (field) => (event) => {
    setOffset(0)
    setFilters({ ...filters, [field]: event.target.value })
  }

  return (
    <>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h1 className="h3 mb-0">Activity log</h1>
        <span className="text-muted small">{data.total} entries</span>
      </div>

      <Card className="shadow-sm mb-3">
        <Card.Body>
          <Row className="g-3">
            <Col md={3}>
              <Form.Label className="small text-muted">User</Form.Label>
              <Form.Select value={filters.user_id} onChange={updateFilter('user_id')}>
                <option value="">All users</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label className="small text-muted">Action</Form.Label>
              <Form.Select value={filters.action} onChange={updateFilter('action')}>
                <option value="">All actions</option>
                {ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label className="small text-muted">From</Form.Label>
              <Form.Control type="date" value={filters.from} onChange={updateFilter('from')} />
            </Col>
            <Col md={3}>
              <Form.Label className="small text-muted">To</Form.Label>
              <Form.Control type="date" value={filters.to} onChange={updateFilter('to')} />
            </Col>
          </Row>
        </Card.Body>
      </Card>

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
          ) : data.items.length === 0 ? (
            <div className="empty-state">
              <i className="bi bi-clipboard-x fs-1 d-block mb-2" />
              <p className="mb-0">No activities match these filters.</p>
            </div>
          ) : (
            <Table hover responsive size="sm" className="mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>When</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id}>
                    <td className="small">{formatTimestamp(row.timestamp)}</td>
                    <td>{row.username}</td>
                    <td>
                      <Badge bg={actionVariant(row.action)}>{row.action}</Badge>
                    </td>
                    <td className="small text-muted">{row.entity || '-'}</td>
                    <td className="small">{row.details || '-'}</td>
                    <td className="small text-muted">{row.ip || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      {data.total > limit && (
        <div className="d-flex justify-content-between align-items-center mt-3">
          <span className="small text-muted">
            Showing {offset + 1} to {Math.min(offset + limit, data.total)} of {data.total}
          </span>
          <div>
            <Button
              variant="outline-secondary"
              size="sm"
              className="me-2"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - limit))}
            >
              Previous
            </Button>
            <Button
              variant="outline-secondary"
              size="sm"
              disabled={offset + limit >= data.total}
              onClick={() => setOffset(offset + limit)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
