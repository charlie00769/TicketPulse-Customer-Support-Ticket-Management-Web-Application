import { useState } from 'react';
import { api, CATEGORIES, PRIORITIES, formatDate, slug } from '../api';

const emptyForm = {
  name: '', email: '', phone: '', subject: '', description: '',
  category: 'Technical Issue', priority: 'Medium',
};

function RaiseTicket() {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null); // ticket returned after submit

  // Track-ticket feature
  const [track, setTrack] = useState({ code: '', email: '' });
  const [tracked, setTracked] = useState(null);
  const [trackError, setTrackError] = useState('');

  // Rating feature
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');

  // One handler for every input, using the input's "name"
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const ticket = await api.createTicket(form);
      setCreated(ticket);
      setForm(emptyForm);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTrack = async (e) => {
    e.preventDefault();
    setTrackError('');
    setTracked(null);
    try {
      setTracked(await api.trackTicket(track.code, track.email));
    } catch (err) {
      setTrackError(err.message);
    }
  };

  // Customer rates a resolved ticket
  const handleRate = async () => {
    setTrackError('');
    try {
      setTracked(await api.rateTicket(tracked.ticket_code, track.email, rating, feedback));
    } catch (err) {
      setTrackError(err.message);
    }
  };

  return (
    <div className="user-layout">
      <section className="card">
        <h1>Raise a Support Ticket</h1>
        <p className="muted">Tell us what's wrong and our team will get back to you.</p>

        {created && (
          <div className="alert success">
            Ticket submitted! Your Ticket ID is <strong>{created.ticket_code}</strong>.
            Save it to track your ticket's status.
            <button className="link" onClick={() => setCreated(null)}>Dismiss</button>
          </div>
        )}
        {error && <div className="alert error">{error}</div>}

        <form onSubmit={handleSubmit} className="form">
          <div className="row">
            <label>Full name *
              <input name="name" value={form.name} onChange={handleChange} required />
            </label>
            <label>Email *
              <input type="email" name="email" value={form.email} onChange={handleChange} required />
            </label>
          </div>

          <div className="row">
            <label>Phone (optional)
              <input name="phone" value={form.phone} onChange={handleChange} />
            </label>
            <label>Subject *
              <input name="subject" value={form.subject} onChange={handleChange} required maxLength={100} />
            </label>
          </div>

          <div className="row">
            <label>Category *
              <select name="category" value={form.category} onChange={handleChange}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>Priority *
              <select name="priority" value={form.priority} onChange={handleChange}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
          </div>

          <label>Describe your issue *
            <textarea name="description" rows={5} value={form.description}
              onChange={handleChange} required maxLength={1000}
              placeholder="What happened? When did it start? Any error messages?" />
            <span className="counter">{form.description.length}/1000</span>
          </label>

          <button className="btn primary" disabled={loading}>
            {loading ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>
      </section>

      <aside className="card">
        <h2>Track your ticket</h2>
        <p className="muted">Enter your Ticket ID and email to see its status.</p>
        <form onSubmit={handleTrack} className="form">
          <input placeholder="Ticket ID (e.g. TKT-1001)" value={track.code}
            onChange={(e) => setTrack({ ...track, code: e.target.value })} required />
          <input type="email" placeholder="Email used for the ticket" value={track.email}
            onChange={(e) => setTrack({ ...track, email: e.target.value })} required />
          <button className="btn">Check Status</button>
        </form>

        {trackError && <div className="alert error">{trackError}</div>}
        {tracked && (
          <div className="track-result">
            <div><strong>{tracked.ticket_code}</strong> · {tracked.subject}</div>
            <div>Status: <span className={`badge ${slug(tracked.status)}`}>{tracked.status}</span></div>
            <div className="muted">Last updated {formatDate(tracked.updated_at)}</div>
            {tracked.admin_note && <div className="note">Support reply: {tracked.admin_note}</div>}

            {/* Already rated: say thanks */}
            {tracked.status === 'Resolved' && tracked.rating && (
              <div className="note">
                Thanks for your feedback! You rated us <span className="stars">{'★'.repeat(tracked.rating)}</span>
              </div>
            )}

            {/* Resolved but not rated yet: show the star picker */}
            {tracked.status === 'Resolved' && !tracked.rating && (
              <div className="rate">
                <strong>How was our support?</strong>
                <div className="star-picker">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" className={n <= rating ? 'on' : ''}
                      onClick={() => setRating(n)} aria-label={`${n} stars`}>★</button>
                  ))}
                </div>
                <textarea rows={2} placeholder="Any comments? (optional)" value={feedback}
                  onChange={(e) => setFeedback(e.target.value)} />
                <button className="btn primary" disabled={!rating} onClick={handleRate}>Submit Rating</button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

export default RaiseTicket;