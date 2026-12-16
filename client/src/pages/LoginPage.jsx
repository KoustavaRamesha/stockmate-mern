import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO = { email: 'demo@stockmate.test', password: 'demo1234' };

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const from = location.state?.from?.pathname || '/';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const fillDemo = () => {
    setForm({ ...DEMO });
    setErrors({});
    setMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {};
    if (!form.email.trim()) nextErrors.email = 'Email is required.';
    if (!form.password) nextErrors.password = 'Password is required.';
    setErrors(nextErrors);
    setMessage('');
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(from, { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setMessage(err.message || 'Could not log in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to see today's stock.">
      <form className="form" onSubmit={handleSubmit} noValidate>
        {message && (
          <div className="alert alert-error" role="alert">
            {message}
          </div>
        )}

        <div className="field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            className={`input${errors.email ? ' input-error' : ''}`}
            type="email"
            autoComplete="email"
            placeholder="you@shop.com"
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <p className="field-error">{errors.email}</p>}
        </div>

        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            className={`input${errors.password ? ' input-error' : ''}`}
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={form.password}
            onChange={handleChange}
            aria-invalid={Boolean(errors.password)}
          />
          {errors.password && <p className="field-error">{errors.password}</p>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <div className="demo-box">
        <div>
          <strong>Just looking?</strong>
          <span>Try the demo shop account.</span>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={fillDemo}>
          Fill demo login
        </button>
      </div>

      <p className="auth-switch">
        New to StockMate? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
