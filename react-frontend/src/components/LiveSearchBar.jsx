import { useRef } from 'react'
import { InputGroup, Form } from 'react-bootstrap'

export default function LiveSearchBar({ value, onChange, placeholder = 'Search...' }) {
  const inputRef = useRef(null)

  const handleClear = () => {
    onChange('')
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }

  return (
    <InputGroup className="live-search">
      <InputGroup.Text>
        <i className="bi bi-search" />
      </InputGroup.Text>
      <Form.Control
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
      {value && (
        <InputGroup.Text role="button" onClick={handleClear} title="Clear">
          <i className="bi bi-x-lg" />
        </InputGroup.Text>
      )}
    </InputGroup>
  )
}
