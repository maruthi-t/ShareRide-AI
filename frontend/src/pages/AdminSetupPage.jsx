// frontend/src/pages/AdminSetupPage.jsx
//
// Hidden, unlinked page for creating admin accounts. Reachable only by
// typing the URL directly (/admin-setup) - it never appears in any
// nav, footer, or link anywhere in the app. Protected by a secret
// ADMIN_SETUP_KEY (set in backend/.env) so a stumbled-upon URL alone
// isn't enough to create an admin account.

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import BackButton from '../components/BackButton.jsx';
import { setupAdmin } from '../services/adminSetupService.js';

export default function AdminSetupPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', password: '', confirmPassword: '', setupKey: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await setupAdmin(form);
      setSuccess('Admin account created successfully. Redirecting to login...');
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      if (err.response?.data?.error) setError(err.response.data.error);
      else if (err.request) setError("Can't reach the server right now. Please check your connection and try again.");
      else setError('Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-brand-panel">
        <div className="auth-brand-copy">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" />
            Restricted Setup
          </div>
          <h2>Create an Admin Account</h2>
          <p>
            This page is not linked anywhere in the app - it exists so the platform owner
            can bootstrap the very first admin account. A valid setup key is required.
          </p>
        </div>
        <div className="auth-brand-stats">
          <div><strong>1</strong><span>Time setup</span></div>
          <div><strong>🔒</strong><span>Key protected</span></div>
          <div><strong>0</strong><span>Public links to here</span></div>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-form-card">
          <div className="auth-form-topbar">
            <BackButton fallback="/" style={{ marginBottom: 0 }} />
          </div>

          <Link to="/" className="auth-form-logo">
            <span className="marketing-logo-mark">SR</span>
            ShareRide-AI
          </Link>

          <h1 style={{ marginTop: 20 }}>Admin Setup</h1>
          <p className="auth-form-subtitle">Creates a new account with full admin access.</p>

          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label className="label">Setup Key</label>
              <input type="password" value={form.setupKey} onChange={update('setupKey')} required placeholder="From backend/.env ADMIN_SETUP_KEY" />
            </div>

            <div className="auth-form-section-label">Admin details</div>
            <div className="field-group">
              <label className="label">Full Name</label>
              <input type="text" value={form.fullName} onChange={update('fullName')} required />
            </div>
            <div className="field-group">
              <label className="label">Email</label>
              <input type="email" value={form.email} onChange={update('email')} required placeholder="sharerideai@gmail.com" />
            </div>
            <div className="field-group">
              <label className="label">Phone</label>
              <input type="tel" value={form.phone} onChange={update('phone')} required pattern="[0-9]{10}" placeholder="10-digit number" />
            </div>
            <div className="auth-form-row">
              <div className="field-group">
                <label className="label">Password</label>
                <input type="password" value={form.password} onChange={update('password')} required minLength={8} />
              </div>
              <div className="field-group">
                <label className="label">Confirm Password</label>
                <input type="password" value={form.confirmPassword} onChange={update('confirmPassword')} required minLength={8} />
              </div>
            </div>

            {error && <p className="error-text" style={{ marginBottom: 12 }}>{error}</p>}
            {success && <p style={{ color: 'var(--transit-mint)', fontSize: 13, marginBottom: 12 }}>{success}</p>}

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create Admin Account'}
            </button>
          </form>

          <p className="auth-form-footnote">
            Already have an admin account? <Link to="/login" style={{ color: 'var(--transit-mint)' }}>Log in here</Link> instead.
          </p>
        </div>
      </div>
    </div>
  );
}