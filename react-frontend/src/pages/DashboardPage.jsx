import { useEffect, useState } from 'react'
import { Alert, Card, Col, ProgressBar, Row, Spinner, Table } from 'react-bootstrap'
import client, { extractError } from '../api/client.js'

function formatAmount(value) {
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(value || 0)
}

function formatMonth(key) {
  if (!key || key === 'Unknown') return key
  const [year, month] = key.split('-')
  const date = new Date(Number(year), Number(month) - 1, 1)
  if (Number.isNaN(date.getTime())) return key
  return date.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    client
      .get('/summary')
      .then(({ data }) => {
        if (!cancelled) setSummary(data)
      })
      .catch((err) => {
        if (!cancelled) setError(extractError(err, 'Could not load the dashboard.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
      </div>
    )
  }
  if (error) {
    return <Alert variant="danger">{error}</Alert>
  }
  if (!summary) {
    return null
  }

  const maxCat = Math.max(...summary.by_category.map((c) => c.total), 1)

  return (
    <>
      <h1 className="h3 mb-3">Dashboard</h1>

      <Row className="g-3 mb-4">
        <Col md={4}>
          <Card className="shadow-sm h-100">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <div className="text-muted small">Total spend</div>
                  <div className="h3 mb-0">{formatAmount(summary.total)}</div>
                </div>
                <i className="bi bi-cash-coin stat-icon text-primary" />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="shadow-sm h-100">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <div className="text-muted small">Transactions</div>
                  <div className="h3 mb-0">{summary.count}</div>
                </div>
                <i className="bi bi-list-ul stat-icon text-success" />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="shadow-sm h-100">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <div className="text-muted small">Average per transaction</div>
                  <div className="h3 mb-0">{formatAmount(summary.average)}</div>
                </div>
                <i className="bi bi-graph-up-arrow stat-icon text-warning" />
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row className="g-3">
        <Col lg={7}>
          <Card className="shadow-sm h-100">
            <Card.Header className="bg-white fw-semibold">Spend by category</Card.Header>
            <Card.Body>
              {summary.by_category.length === 0 ? (
                <p className="text-muted mb-0">No data yet.</p>
              ) : (
                summary.by_category.map((row) => (
                  <div key={row.category} className="mb-3">
                    <div className="d-flex justify-content-between small">
                      <span>{row.category}</span>
                      <span className="text-muted">
                        {formatAmount(row.total)} &middot; {row.count}
                      </span>
                    </div>
                    <ProgressBar
                      now={(row.total / maxCat) * 100}
                      className="bar-thin"
                      variant="primary"
                    />
                  </div>
                ))
              )}
            </Card.Body>
          </Card>
        </Col>
        <Col lg={5}>
          <Card className="shadow-sm h-100">
            <Card.Header className="bg-white fw-semibold">Monthly trend</Card.Header>
            <Card.Body className="p-0">
              {summary.by_month.length === 0 ? (
                <p className="text-muted m-3 mb-0">No data yet.</p>
              ) : (
                <Table hover size="sm" className="mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Month</th>
                      <th className="text-end">Total</th>
                      <th className="text-end">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.by_month.map((row) => (
                      <tr key={row.month}>
                        <td>{formatMonth(row.month)}</td>
                        <td className="text-end">{formatAmount(row.total)}</td>
                        <td className="text-end">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  )
}
