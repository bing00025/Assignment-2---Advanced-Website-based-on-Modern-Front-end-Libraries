import { Container, Nav, Navbar, NavDropdown } from 'react-bootstrap'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function NavBar() {
  const { isAuthed, isAdmin, user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <Navbar bg="primary" variant="dark" expand="md" className="shadow-sm">
      <Container>
        <Navbar.Brand as={Link} to="/expenses" className="fw-bold">
          <i className="bi bi-wallet2" />
          Expense Tracker
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="main-nav" />
        <Navbar.Collapse id="main-nav">
          {isAuthed ? (
            <>
              <Nav className="me-auto">
                <Nav.Link as={NavLink} to="/expenses">
                  Expenses
                </Nav.Link>
                <Nav.Link as={NavLink} to="/dashboard">
                  Dashboard
                </Nav.Link>
                {isAdmin && (
                  <NavDropdown title="Admin" id="admin-menu">
                    <NavDropdown.Item as={NavLink} to="/admin/users">
                      Manage users
                    </NavDropdown.Item>
                    <NavDropdown.Item as={NavLink} to="/admin/activity">
                      Activity log
                    </NavDropdown.Item>
                  </NavDropdown>
                )}
              </Nav>
              <Nav>
                <Navbar.Text className="me-3 text-white-50">
                  <i className="bi bi-person-circle me-1" />
                  {user ? user.username : ''}
                  {isAdmin && <span className="badge bg-warning text-dark ms-2">admin</span>}
                </Navbar.Text>
                <Nav.Link onClick={handleLogout} role="button">
                  <i className="bi bi-box-arrow-right me-1" />
                  Log out
                </Nav.Link>
              </Nav>
            </>
          ) : (
            <Nav className="ms-auto">
              <Nav.Link as={NavLink} to="/login">
                Log in
              </Nav.Link>
              <Nav.Link as={NavLink} to="/register">
                Sign up
              </Nav.Link>
            </Nav>
          )}
        </Navbar.Collapse>
      </Container>
    </Navbar>
  )
}
