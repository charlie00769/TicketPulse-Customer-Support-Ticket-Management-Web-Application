// TicketPulse - simple backend
// Express (API) + SQLite (database) + Socket.IO (live updates) + JWT (admin login)

const express = require('express');
const cors = require('cors');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { DatabaseSync } = require('node:sqlite');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const SECRET = 'ticketpulse-secret';
const SLA_HOURS = { High: 24, Medium: 48, Low: 72 };

// ---------- 1. Database ----------
const db = new DatabaseSync(__dirname + '/tickets.db');

db.exec(`CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_code TEXT, name TEXT, email TEXT, phone TEXT,
  subject TEXT, description TEXT, category TEXT, priority TEXT,
  status TEXT DEFAULT 'Open', admin_note TEXT DEFAULT '',
  created_at TEXT, updated_at TEXT
)`);

// New columns for the extra features (ignored if they already exist)
try { db.exec('ALTER TABLE tickets ADD COLUMN resolved_at TEXT'); } catch {}
try { db.exec('ALTER TABLE tickets ADD COLUMN rating INTEGER'); } catch {}
try { db.exec("ALTER TABLE tickets ADD COLUMN feedback TEXT DEFAULT ''"); } catch {}

const findById = (id) => db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
const findByCode = (code, email) =>
  db.prepare('SELECT * FROM tickets WHERE ticket_code = ? AND email = ?').get(code.toUpperCase(), email);

// ---------- 2. Helpers ----------

// Send a live event to the admin dashboard
function notify(type, ticket) {
  io.emit('ticket:event', {
    type,
    ticket_code: ticket.ticket_code,
    name: ticket.name,
    subject: ticket.subject,
    priority: ticket.priority,
  });
}

// Only let the request through if it has a valid admin token
function requireAdmin(req, res, next) {
  try {
    const token = req.headers.authorization.split(' ')[1]; // "Bearer <token>"
    jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Please log in as admin.' });
  }
}

// Live connection is also for admins only
io.use((socket, next) => {
  try {
    jwt.verify(socket.handshake.auth.token, SECRET);
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});

// ---------- 3. Customer routes ----------

app.get('/', (req, res) => res.send('TicketPulse API is running'));

// Raise a ticket
app.post('/api/tickets', (req, res) => {
  const { name, email, phone = '', subject, description, category, priority } = req.body;

  if (!name || !email || !subject || !description || !category || !priority) {
    return res.status(400).json({ error: 'Please fill in all required fields.' });
  }
  if (!email.includes('@')) {
    return res.status(400).json({ error: 'Please enter a valid email.' });
  }

  const now = new Date().toISOString();
  const result = db.prepare(
    `INSERT INTO tickets (name, email, phone, subject, description, category, priority, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(name, email, phone, subject, description, category, priority, now, now);

  // Give it a readable ID like TKT-1001
  const id = Number(result.lastInsertRowid);
  db.prepare('UPDATE tickets SET ticket_code = ? WHERE id = ?').run('TKT-' + (1000 + id), id);

  const ticket = findById(id);
  notify('created', ticket);
  res.status(201).json(ticket);
});

// Track a ticket with Ticket ID + email
app.get('/api/track/:code', (req, res) => {
  const ticket = findByCode(req.params.code, req.query.email || '');
  if (!ticket) return res.status(404).json({ error: 'No ticket found with that ID and email.' });
  res.json(ticket);
});

// Rate a resolved ticket (1 to 5 stars)
app.post('/api/track/:code/rate', (req, res) => {
  const { email, rating, feedback = '' } = req.body;
  const ticket = findByCode(req.params.code, email || '');

  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  if (ticket.status !== 'Resolved') {
    return res.status(400).json({ error: 'You can rate a ticket once it is resolved.' });
  }
  if (rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }

  db.prepare('UPDATE tickets SET rating = ?, feedback = ? WHERE id = ?').run(rating, feedback, ticket.id);
  const updated = findById(ticket.id);
  notify('rated', updated);
  res.json(updated);
});

// ---------- 4. Admin login ----------

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (username !== 'admin' || password !== 'admin123') {
    return res.status(401).json({ error: 'Wrong username or password.' });
  }
  const token = jwt.sign({ username }, SECRET, { expiresIn: '8h' });
  res.json({ token });
});

// ---------- 5. Admin routes (need token) ----------

// All tickets, with search, filters and sorting
app.get('/api/tickets', requireAdmin, (req, res) => {
  const { search, status, priority, category, sort } = req.query;
  let tickets = db.prepare('SELECT * FROM tickets ORDER BY id DESC').all();

  if (search) {
    const s = search.toLowerCase();
    tickets = tickets.filter((t) =>
      [t.ticket_code, t.name, t.email, t.subject].some((field) => field.toLowerCase().includes(s))
    );
  }
  if (status) tickets = tickets.filter((t) => t.status === status);
  if (priority) tickets = tickets.filter((t) => t.priority === priority);
  if (category) tickets = tickets.filter((t) => t.category === category);

  const rank = { High: 1, Medium: 2, Low: 3 };
  if (sort === 'oldest') tickets.reverse();
  if (sort === 'priority') tickets.sort((a, b) => rank[a.priority] - rank[b.priority]);

  res.json(tickets);
});

// Dashboard numbers and chart data
app.get('/api/stats', requireAdmin, (req, res) => {
  const tickets = db.prepare('SELECT * FROM tickets').all();
  const count = (field, value) => tickets.filter((t) => t[field] === value).length;

  // Hours from creation until resolved (or until now if still open)
  const hours = (t) => {
    const end = t.resolved_at ? new Date(t.resolved_at) : new Date();
    return (end - new Date(t.created_at)) / 3600000;
  };

  const average = (list, getValue) => {
    if (list.length === 0) return null;
    const total = list.reduce((sum, t) => sum + getValue(t), 0);
    return Math.round((total / list.length) * 10) / 10;
  };

  const resolved = tickets.filter((t) => t.status === 'Resolved');
  const rated = tickets.filter((t) => t.rating);
  const categories = ['Technical Issue', 'Account Issue', 'Billing', 'General Inquiry', 'Other'];
  const priorities = ['Low', 'Medium', 'High'];

  res.json({
    total: tickets.length,
    open: count('status', 'Open'),
    inProgress: count('status', 'In Progress'),
    resolved: resolved.length,
    overdue: tickets.filter((t) => t.status !== 'Resolved' && hours(t) > SLA_HOURS[t.priority]).length,
    avgResolutionHours: average(resolved, hours),
    avgRating: average(rated, (t) => t.rating),
    byCategory: categories.map((c) => ({ label: c, value: count('category', c) })),
    byPriority: priorities.map((p) => ({ label: p, value: count('priority', p) })),
    slaHours: SLA_HOURS,
  });
});

// Change status and/or reply note
app.patch('/api/tickets/:id', requireAdmin, (req, res) => {
  const ticket = findById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

  const status = req.body.status || ticket.status;
  const note = req.body.admin_note ?? ticket.admin_note;
  const now = new Date().toISOString();
  const resolvedAt = status === 'Resolved' ? ticket.resolved_at || now : null;

  db.prepare('UPDATE tickets SET status = ?, admin_note = ?, resolved_at = ?, updated_at = ? WHERE id = ?')
    .run(status, note, resolvedAt, now, ticket.id);

  const updated = findById(ticket.id);
  notify('updated', updated);
  res.json(updated);
});

// Delete a ticket
app.delete('/api/tickets/:id', requireAdmin, (req, res) => {
  const ticket = findById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

  db.prepare('DELETE FROM tickets WHERE id = ?').run(ticket.id);
  notify('deleted', ticket);
  res.status(204).send();
});

// ---------- 6. Start ----------
server.listen(5000, () => {
  console.log('TicketPulse API running on http://localhost:5000');
  console.log('Admin login: admin / admin123');
});