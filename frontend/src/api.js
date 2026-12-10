// All calls to the backend live here, so the URL and the login token are handled in one place.
export const SERVER = 'http://localhost:5000';
const BASE = SERVER + '/api';

// Admin login token is kept in the browser so a refresh doesn't log you out
export const auth = {
  get: () => localStorage.getItem('ticketpulse_token'),
  set: (token) => localStorage.setItem('ticketpulse_token', token),
  clear: () => localStorage.removeItem('ticketpulse_token'),
};

async function request(path, options = {}) {
  const token = auth.get();
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (res.status === 401 && path !== '/login') {
    auth.clear();
    window.dispatchEvent(new Event('logout'));
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

export const api = {
  login: (username, password) => request('/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  createTicket: (ticket) => request('/tickets', { method: 'POST', body: JSON.stringify(ticket) }),
  getTickets: (filters) => request('/tickets?' + new URLSearchParams(filters)),
  getStats: () => request('/stats'),
  trackTicket: (code, email) => request(`/track/${encodeURIComponent(code)}?email=${encodeURIComponent(email)}`),
  rateTicket: (code, email, rating, feedback) =>
    request(`/track/${encodeURIComponent(code)}/rate`, { method: 'POST', body: JSON.stringify({ email, rating, feedback }) }),
  updateTicket: (id, changes) => request(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(changes) }),
  deleteTicket: (id) => request(`/tickets/${id}`, { method: 'DELETE' }),
};

export const CATEGORIES = ['Technical Issue', 'Account Issue', 'Billing', 'General Inquiry', 'Other'];
export const PRIORITIES = ['Low', 'Medium', 'High'];
export const STATUSES = ['Open', 'In Progress', 'Resolved'];

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

// "In Progress" -> "in-progress" for CSS class names
export const slug = (text) => text.toLowerCase().replace(/\s+/g, '-');

// 135 minutes -> "2h 15m", 3000 minutes -> "2d 2h"
export const formatAge = (ms) => {
  const mins = Math.max(0, Math.floor(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};