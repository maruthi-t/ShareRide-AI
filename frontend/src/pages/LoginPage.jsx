// frontend/src/pages/LoginPage.jsx

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import BackButton from '../components/BackButton.jsx';
import heroImage from '../assets/ride-hero-illustration.png';

export default function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      if (user.role === 'PASSENGER') navigate('/passenger/dashboard');
      else if (user.role === 'DRIVER') navigate('/driver/dashboard');
      else if (user.role === 'ADMIN') navigate('/admin/dashboard');
      else navigate('/');
    } catch (err) {
      // A response from the server means the backend is reachable and
      // rejected the request for a specific reason (wrong password,
      // unverified email, etc) - show that exact reason. If there's no
      // response at all, the request never reached the server, so say
      // so plainly instead of a generic, unhelpful message.
      if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.request) {
        setError("Can't reach the server right now. Please check your connection and try again.");
      } else {
        setError(t('common.error'));
      }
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
            AI-Powered Shared Mobility
          </div>
          <h2>Welcome back to ShareRide-AI</h2>
          <p>Sign in to book a shared ride, track it live, and keep saving on every trip with our AI-matched routes.</p>
        </div>
        <div className="auth-brand-image">
          <img src={heroImage} alt="Passenger booking a shared ride with ShareRide-AI" />
        </div>
        <div className="auth-brand-stats">
          <div><strong>94%</strong><span>Avg. match score</span></div>
          <div><strong>₹175</strong><span>Avg. saving/ride</span></div>
          <div><strong>24/7</strong><span>Safety monitoring</span></div>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-form-card">
          <div className="auth-form-topbar">
            <BackButton fallback="/" style={{ marginBottom: 0 }} />
            <LanguageSwitcher />
          </div>

          <Link to="/" className="auth-form-logo">
            <span className="marketing-logo-mark">SR</span>
            {t('app_name')}
          </Link>

          <h1 style={{ marginTop: 20 }}>{t('auth.login_title')}</h1>
          <p className="auth-form-subtitle">Enter your details to access your dashboard.</p>

          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label className="label">{t('auth.email_or_phone')}</label>
              <input type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
            </div>
            <div className="field-group" style={{ marginBottom: 8 }}>
              <label className="label">{t('auth.password')}</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>

            <p style={{ marginBottom: 16, fontSize: 13, textAlign: 'right' }}>
              <Link to="/forgot-password" style={{ color: 'var(--transit-mint)' }}>
                {t('auth.forgot_password')}
              </Link>
            </p>

            {error && <p className="error-text" style={{ marginBottom: 12 }}>{error}</p>}

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? t('common.loading') : t('auth.login_button')}
            </button>
          </form>

          <p className="auth-form-links">
            {t('auth.dont_have_account')}{' '}
            <Link to="/register/passenger">{t('auth.register_as_passenger')}</Link>
            {' · '}
            <Link to="/register/driver">{t('auth.register_as_driver')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
