import { useEffect, useState } from 'react'
import { Button, Form, Modal, Row, Col } from 'react-bootstrap'

const BLANK = {
  title: '',
  category: '',
  amount: '',
  date: new Date().toISOString().slice(0, 10),
  description: '',
}

export default function ExpenseFormModal({ show, initial, categories, onSubmit, onClose, busy }) {
  const [form, setForm] = useState(BLANK)
  const [error, setError] = useState('')

  useEffect(() => {
    if (show) {
      setForm(initial ? { ...BLANK, ...initial, amount: String(initial.amount ?? '') } : BLANK)
      setError('')
    }
  }, [show, initial])

  const update = (field) => (event) => {
    setForm({ ...form, [field]: event.target.value })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    const amountNum = parseFloat(form.amount)
    if (!form.title.trim() || !form.category.trim() || !form.date || Number.isNaN(amountNum) || amountNum <= 0) {
      setError('Please fill in every required field with valid values.')
      return
    }
    try {
      await onSubmit({ ...form, amount: amountNum })
    } catch (err) {
      setError(err.message || 'Could not save the expense.')
    }
  }

  return (
    <Modal show={show} onHide={onClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>{initial ? 'Edit expense' : 'Add expense'}</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {error && <div className="alert alert-danger py-2">{error}</div>}
          <Form.Group className="mb-3" controlId="expenseTitle">
            <Form.Label>Title</Form.Label>
            <Form.Control value={form.title} onChange={update('title')} required autoFocus />
          </Form.Group>

          <Row>
            <Col sm={6}>
              <Form.Group className="mb-3" controlId="expenseCategory">
                <Form.Label>Category</Form.Label>
                <Form.Control
                  list="category-suggestions"
                  value={form.category}
                  onChange={update('category')}
                  required
                />
                <datalist id="category-suggestions">
                  {(categories || []).map((c) => (
                    <option value={c} key={c} />
                  ))}
                </datalist>
              </Form.Group>
            </Col>
            <Col sm={6}>
              <Form.Group className="mb-3" controlId="expenseAmount">
                <Form.Label>Amount (AUD)</Form.Label>
                <Form.Control
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.amount}
                  onChange={update('amount')}
                  required
                />
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3" controlId="expenseDate">
            <Form.Label>Date</Form.Label>
            <Form.Control type="date" value={form.date} onChange={update('date')} required />
          </Form.Group>

          <Form.Group className="mb-2" controlId="expenseDesc">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={form.description}
              onChange={update('description')}
              placeholder="Optional notes"
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {initial ? 'Save changes' : 'Add expense'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
