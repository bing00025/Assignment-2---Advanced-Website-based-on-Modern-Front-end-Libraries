import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap'
import client, { extractError } from '../api/client.js'
import useDebounce from '../hooks/useDebounce.js'
import LiveSearchBar from '../components/LiveSearchBar.jsx'
import ExpenseTable from '../components/ExpenseTable.jsx'
import ExpenseFormModal from '../components/ExpenseFormModal.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { useToast } from '../context/ToastContext.jsx'

const SORTS = [
  { value: 'date_desc', label: 'Newest first' },
  { value: 'date_asc', label: 'Oldest first' },
  { value: 'amount_desc', label: 'Amount high to low' },
  { value: 'amount_asc', label: 'Amount low to high' },
  { value: 'title_asc', label: 'Title A to Z' },
]

export default function ExpensesPage() {
  const { show } = useToast()
  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('date_desc')

  const debouncedSearch = useDebounce(search, 250)

  const [modalShow, setModalShow] = useState(false)
  const [modalBusy, setModalBusy] = useState(false)
  const [editing, setEditing] = useState(null)

  const [confirming, setConfirming] = useState(null)

  const categories = useMemo(() => {
    const set = new Set(expenses.map((e) => e.category).filter(Boolean))
    return Array.from(set).sort()
  }, [expenses])

  const fetchExpenses = useCallback(async () => {
    setError('')
    try {
      const params = { sort }
      if (debouncedSearch.trim()) params.q = debouncedSearch.trim()
      if (category && category !== 'All') params.category = category
      const { data } = await client.get('/expenses', { params })
      setExpenses(data)
    } catch (err) {
      setError(extractError(err, 'Could not load expenses.'))
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, category, sort])

  useEffect(() => {
    fetchExpenses()
  }, [fetchExpenses])

  const handleCreate = async (payload) => {
    setModalBusy(true)
    try {
      await client.post('/expenses', payload)
      show('Expense added.', 'success')
      setModalShow(false)
      fetchExpenses()
    } catch (err) {
      throw new Error(extractError(err, 'Could not add the expense.'))
    } finally {
      setModalBusy(false)
    }
  }

  const handleUpdate = async (payload) => {
    setModalBusy(true)
    try {
      await client.put(`/expenses/${editing.id}`, payload)
      show('Changes saved.', 'success')
      setModalShow(false)
      setEditing(null)
      fetchExpenses()
    } catch (err) {
      throw new Error(extractError(err, 'Could not save the changes.'))
    } finally {
      setModalBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!confirming) return
    try {
      await client.delete(`/expenses/${confirming.id}`)
      show('Expense deleted.', 'success')
      setConfirming(null)
      fetchExpenses()
    } catch (err) {
      show(extractError(err, 'Could not delete the expense.'), 'danger')
    }
  }

  return (
    <>
      <Row className="g-3 mb-3 align-items-center">
        <Col lg={5} md={12}>
          <LiveSearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by title, category or description..."
          />
        </Col>
        <Col lg={3} md={6}>
          <Form.Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Form.Select>
        </Col>
        <Col lg={2} md={6}>
          <Form.Select value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Form.Select>
        </Col>
        <Col lg={2} md={12} className="text-lg-end">
          <Button
            variant="primary"
            className="w-100 w-lg-auto"
            onClick={() => {
              setEditing(null)
              setModalShow(true)
            }}
          >
            <i className="bi bi-plus-lg me-1" />
            Add expense
          </Button>
        </Col>
      </Row>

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
            <ExpenseTable
              rows={expenses}
              onEdit={(row) => {
                setEditing(row)
                setModalShow(true)
              }}
              onDelete={(row) => setConfirming(row)}
              emptyHint={
                debouncedSearch || category !== 'All'
                  ? 'No expenses match your filters.'
                  : 'No expenses yet. Add your first one to get started.'
              }
            />
          )}
        </Card.Body>
      </Card>

      <ExpenseFormModal
        show={modalShow}
        initial={editing}
        categories={categories}
        busy={modalBusy}
        onClose={() => {
          setModalShow(false)
          setEditing(null)
        }}
        onSubmit={editing ? handleUpdate : handleCreate}
      />

      <ConfirmDialog
        show={Boolean(confirming)}
        title="Delete this expense?"
        message={
          confirming
            ? `"${confirming.title}" will be removed. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setConfirming(null)}
      />
    </>
  )
}
