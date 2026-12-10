import { useState } from 'react';
import { api, auth } from '../api';

function AdminLogin({ onLogin }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token } = await api.login(form.username, form.password);
      auth.set(token);
      onLogin();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="card login" onSubmit={handleSubmit}>
        <h1>Admin Login</h1>
        <p className="muted">Sign in to manage support tickets.</p>
        {error && <div className="alert error">{error}</div>}
        <div className="form">
          <label>Username
            <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required autoFocus />
          </label>
          <label>Password
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </label>
          <button className="btn primary" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
          <p className="muted small">Demo login: admin / admin123</p>
        </div>
      </form>
    </div>
  );
}

export default AdminLogin;