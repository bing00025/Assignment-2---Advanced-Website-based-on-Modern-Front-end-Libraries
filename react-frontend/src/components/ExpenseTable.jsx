import { Badge, Button, Table } from 'react-bootstrap'

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatAmount(value) {
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(value)
}

export default function ExpenseTable({ rows, onEdit, onDelete, emptyHint }) {
  if (!rows || rows.length === 0) {
    return (
      <div className="empty-state">
        <i className="bi bi-inbox fs-1 d-block mb-2" />
        <p className="mb-0">{emptyHint || 'No expenses yet.'}</p>
      </div>
    )
  }

  return (
    <Table hover responsive className="align-middle mb-0">
      <thead className="table-light">
        <tr>
          <th>Date</th>
          <th>Title</th>
          <th>Category</th>
          <th className="text-end">Amount</th>
          <th className="d-none d-md-table-cell">Description</th>
          <th className="text-end" style={{ width: 140 }}>Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="expense-row">
            <td>{formatDate(row.date)}</td>
            <td className="fw-semibold">{row.title}</td>
            <td>
              <Badge bg="info" className="text-dark">
                {row.category}
              </Badge>
            </td>
            <td className="text-end">{formatAmount(row.amount)}</td>
            <td className="desc-cell d-none d-md-table-cell text-muted">{row.description}</td>
            <td className="text-end">
              <Button
                size="sm"
                variant="outline-primary"
                className="me-1"
                onClick={() => onEdit(row)}
                title="Edit"
              >
                <i className="bi bi-pencil" />
              </Button>
              <Button
                size="sm"
                variant="outline-danger"
                onClick={() => onDelete(row)}
                title="Delete"
              >
                <i className="bi bi-trash" />
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
