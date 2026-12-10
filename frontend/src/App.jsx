import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import RaiseTicket from './pages/RaiseTicket';
import AdminDashboard from './pages/AdminDashboard';

function App() {
  return (
    <BrowserRouter>
      <header className="navbar">
        <div className="brand">TicketPulse</div>
        <nav>
          <NavLink to="/" end>Raise a Ticket</NavLink>
          <NavLink to="/admin">Admin Dashboard</NavLink>
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<RaiseTicket />} />
          <Route path="/admin" element={<AdminDashboard />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;
