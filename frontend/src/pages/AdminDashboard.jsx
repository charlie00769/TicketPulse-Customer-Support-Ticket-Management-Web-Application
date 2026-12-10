import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { api, auth, SERVER, CATEGORIES, PRIORITIES, STATUSES, formatDate, formatAge, slug } from '../api';
import AdminLogin from './AdminLogin';

// Simple bar chart made with plain HTML + CSS (no chart library needed)
function BarChart({ title, data }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="card chart">
      <h3>{title}</h3>
      {data.map((d) => (
        <div key={d.label} className="bar-row">
          <span className="bar-label">{d.label}</span>
          <div className="bar-track">
            <div className={`bar-fill ${slug(d.label)}`} style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="bar-value">{d.value}</span>
        </div>
      ))}
    </div>
  );
}

const Stars = ({ value }) => <span className="stars">{'★'.repeat(value)}{'☆'.repeat(5 - value)}</span>;

// Shows the login screen until the admin signs in
function AdminDashboard() {
  const [loggedIn, setLoggedIn] = useState(Boolean(auth.get()));

  useEffect(() => {
    const onLogout = () => setLoggedIn(false);
    window.addEventListener('logout', onLogout);
    return () => window.removeEventListener('logout', onLogout);
  }, []);

  if (!loggedIn) return <AdminLogin onLogin={() => setLoggedIn(true)} />;
  return <Dashboard onLogout={() => { auth.clear(); setLoggedIn(false); }} />;
}

function Dashboard({ onLogout }) {
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({ search: '', status: '', priority: '', category: '', sort: 'newest' });
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [now, setNow] = useState(() => Date.now()); // ticks every 30s so ticket ages stay current

  const loadRef = useRef(null);

  const loadData = async () => {
    try {
      const [list, s] = await Promise.all([api.getTickets(filters), api.getStats()]);
      setTickets(list);
      setStats(s);
      setSelected((cur) => (cur ? list.find((t) => t.id === cur.id) || cur : cur));
      setError('');
    } catch (err) {
      setError(err.message.includes('log in') ? err.message : 'Could not reach the server. Is the backend running on port 5000?');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { loadRef.current = loadData; });

  // Reload when filters change (small delay while typing in search)
  useEffect(() => {
    const timer = setTimeout(loadData, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  // Live updates over WebSockets
  useEffect(() => {
    const socket = io(SERVER, { auth: { token: auth.get() } });
    socket.on('connect', () => setLive(true));
    socket.on('disconnect', () => setLive(false));
    socket.on('connect_error', () => setLive(false));

    socket.on('ticket:event', (e) => {
      loadRef.current();
      const messages = {
        created: `New ticket ${e.ticket_code} from ${e.name}: ${e.subject}`,
        updated: `${e.ticket_code} was updated`,
        deleted: `${e.ticket_code} was deleted`,
        rated: `${e.ticket_code} received a customer rating`,
      };
      const toast = { id: Date.now() + Math.random(), text: messages[e.type], type: e.type, high: e.priority === 'High' };
      setToasts((list) => [...list, toast]);
      setTimeout(() => setToasts((list) => list.filter((t) => t.id !== toast.id)), 5000);
    });

    const clock = setInterval(() => setNow(Date.now()), 30000);
    return () => { socket.disconnect(); clearInterval(clock); };
  }, []);

  const handleFilter = (e) => setFilters({ ...filters, [e.target.name]: e.target.value });
  const clearFilters = () => setFilters({ search: '', status: '', priority: '', category: '', sort: 'newest' });

  const changeStatus = async (ticket, status) => {
    const updated = await api.updateTicket(ticket.id, { status });
    if (selected?.id === ticket.id) setSelected(updated);
    loadData();
  };

  const saveNote = async () => {
    setSelected(await api.updateTicket(selected.id, { admin_note: note }));
    loadData();
  };

  const deleteTicket = async (ticket) => {
    if (!window.confirm(`Delete ${ticket.ticket_code}? This cannot be undone.`)) return;
    await api.deleteTicket(ticket.id);
    if (selected?.id === ticket.id) setSelected(null);
    loadData();
  };

  const openDetails = (ticket) => {
    setSelected(ticket);
    setNote(ticket.admin_note || '');
  };

  // SLA: how long a ticket has been open, and whether it's past its limit
  const sla = (t) => {
    const end = t.resolved_at ? Date.parse(t.resolved_at) : now;
    const ageMs = end - Date.parse(t.created_at);
    const limitMs = (stats?.slaHours?.[t.priority] || 48) * 36e5;
    return { age: formatAge(ageMs), overdue: t.status !== 'Resolved' && ageMs > limitMs, done: t.status === 'Resolved' };
  };

  const exportCSV = () => {
    const cols = ['ticket_code', 'name', 'email', 'subject', 'category', 'priority', 'status', 'rating', 'created_at'];
    const rows = tickets.map((t) => cols.map((c) => `"${String(t[c] ?? '').replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([[cols.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'tickets.csv';
    link.click();
  };

  const s = stats || { total: 0, open: 0, inProgress: 0, resolved: 0, overdue: 0, byCategory: [], byPriority: [] };
  const statCards = [
    { label: 'Total Tickets', value: s.total, cls: 'total' },
    { label: 'Open', value: s.open, cls: 'open' },
    { label: 'In Progress', value: s.inProgress, cls: 'in-progress' },
    { label: 'Resolved', value: s.resolved, cls: 'resolved' },
    { label: 'Overdue (SLA)', value: s.overdue, cls: 'high' },
    { label: 'Avg. Rating', value: s.avgRating ? `${s.avgRating} ★` : '—', cls: 'rating' },
  ];
  const resolvedRate = s.total ? Math.round((s.resolved / s.total) * 100) : 0;

  return (
    <div>
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type} ${t.high ? 'high' : ''}`}>{t.text}</div>
        ))}
      </div>

      <div className="page-head">
        <div>
          <h1>Admin Dashboard</h1>
          <span className={`live ${live ? 'on' : ''}`}>{live ? '● Live' : '○ Offline'}</span>
        </div>
        <div className="actions">
          <button className="btn" onClick={exportCSV} disabled={!tickets.length}>Export CSV</button>
          <button className="btn" onClick={onLogout}>Log out</button>
        </div>
      </div>

      <div className="stats">
        {statCards.map((c) => (
          <div key={c.label} className={`stat ${c.cls}`}>
            <span className="stat-value">{c.value}</span>
            <span className="stat-label">{c.label}</span>
          </div>
        ))}
      </div>

      <div className="progress-wrap">
        <div className="muted">
          Resolution rate: {resolvedRate}%
          {s.avgResolutionHours != null && <> · Avg. time to resolve: {s.avgResolutionHours}h</>}
          {s.slaHours && <> · SLA: High {s.slaHours.High}h, Medium {s.slaHours.Medium}h, Low {s.slaHours.Low}h</>}
        </div>
        <div className="progress"><div style={{ width: `${resolvedRate}%` }} /></div>
      </div>

      <div className="charts">
        <BarChart title="Tickets by category" data={s.byCategory} />
        <BarChart title="Tickets by priority" data={s.byPriority} />
      </div>

      <div className="filters card">
        <input name="search" placeholder="Search by ID, name, email or subject..."
          value={filters.search} onChange={handleFilter} />
        <select name="status" value={filters.status} onChange={handleFilter}>
          <option value="">All statuses</option>
          {STATUSES.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select name="priority" value={filters.priority} onChange={handleFilter}>
          <option value="">All priorities</option>
          {PRIORITIES.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select name="category" value={filters.category} onChange={handleFilter}>
          <option value="">All categories</option>
          {CATEGORIES.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select name="sort" value={filters.sort} onChange={handleFilter}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="priority">Highest priority</option>
        </select>
        <button className="btn" onClick={clearFilters}>Clear</button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card table-wrap">
        {loading ? (
          <p className="muted">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <p className="muted">No tickets found.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Ticket ID</th><th>Customer</th><th>Subject</th><th>Category</th>
                <th>Priority</th><th>Status</th><th>Age / SLA</th><th>Rating</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => {
                const info = sla(t);
                return (
                  <tr key={t.id} className={info.overdue ? 'overdue-row' : ''}>
                    <td><strong>{t.ticket_code}</strong><div className="muted small">{formatDate(t.created_at)}</div></td>
                    <td>{t.name}<div className="muted small">{t.email}</div></td>
                    <td>{t.subject}</td>
                    <td>{t.category}</td>
                    <td><span className={`badge p-${slug(t.priority)}`}>{t.priority}</span></td>
                    <td>
                      <select className={`status-select ${slug(t.status)}`} value={t.status}
                        onChange={(e) => changeStatus(t, e.target.value)}>
                        {STATUSES.map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </td>
                    <td>
                      {info.age}
                      {info.overdue && <span className="badge overdue">Overdue</span>}
                      {info.done && <div className="muted small">to resolve</div>}
                    </td>
                    <td>{t.rating ? <Stars value={t.rating} /> : <span className="muted">—</span>}</td>
                    <td>
                      <div className="actions">
                        <button className="btn small" onClick={() => openDetails(t)}>View</button>
                        <button className="btn small danger" onClick={() => deleteTicket(t)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="page-head">
              <h2>{selected.ticket_code}</h2>
              <button className="link" onClick={() => setSelected(null)}>Close</button>
            </div>
            <h3>{selected.subject}</h3>
            <div className="details">
              <div><span>Customer</span>{selected.name}</div>
              <div><span>Email</span>{selected.email}</div>
              <div><span>Phone</span>{selected.phone || '—'}</div>
              <div><span>Category</span>{selected.category}</div>
              <div><span>Priority</span><span className={`badge p-${slug(selected.priority)}`}>{selected.priority}</span></div>
              <div><span>Status</span><span className={`badge ${slug(selected.status)}`}>{selected.status}</span></div>
              <div><span>Created</span>{formatDate(selected.created_at)}</div>
              <div><span>{selected.resolved_at ? 'Time to resolve' : 'Open for'}</span>{sla(selected).age}</div>
            </div>
            <p className="description">{selected.description}</p>

            {selected.rating && (
              <div className="note">
                Customer rating: <Stars value={selected.rating} />
                {selected.feedback && <div>"{selected.feedback}"</div>}
              </div>
            )}

            <label className="form">Reply to customer (shown when they track the ticket)
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <div className="actions">
              <button className="btn primary" onClick={saveNote}>Save Reply</button>
              {STATUSES.filter((x) => x !== selected.status).map((x) => (
                <button key={x} className="btn" onClick={() => changeStatus(selected, x)}>Mark {x}</button>
              ))}
              <button className="btn danger" onClick={() => deleteTicket(selected)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;