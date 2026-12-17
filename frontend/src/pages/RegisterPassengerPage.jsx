// frontend/src/pages/RegisterPassengerPage.jsx

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { registerPassenger } from '../services/authService.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import BackButton from '../components/BackButton.jsx';
import heroImage from '../assets/ride-hero-illustration.png';

export default function RegisterPassengerPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', password: '', confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerPassenger({ ...form, preferredLanguage: language });
      navigate('/verify-otp', { state: { email: form.email, purpose: 'PASSENGER_REGISTRATION' } });
    } catch (err) {
      if (err.response?.data?.error) setError(err.response.data.error);
      else if (err.request) setError("Can't reach the server right now. Please check your connection and try again.");
      else setError(t('common.error'));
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
            Join as a Passenger
          </div>
          <h2>Share your route. Save your fare.</h2>
          <p>Create your account to get matched with compatible co-passengers along your route in real time.</p>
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

          <h1 style={{ marginTop: 20 }}>{t('auth.register_as_passenger')}</h1>
          <p className="auth-form-subtitle">A few details and you're ready to ride.</p>

          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label className="label">{t('auth.full_name')}</label>
              <input type="text" value={form.fullName} onChange={update('fullName')} required />
            </div>
            <div className="field-group">
              <label className="label">{t('auth.email')}</label>
              <input type="email" value={form.email} onChange={update('email')} required />
            </div>
            <div className="field-group">
              <label className="label">{t('auth.phone')}</label>
              <input type="tel" value={form.phone} onChange={update('phone')} required pattern="[0-9]{10}" placeholder="10-digit number" />
            </div>
            <div className="auth-form-row">
              <div className="field-group">
                <label className="label">{t('auth.password')}</label>
                <input type="password" value={form.password} onChange={update('password')} required minLength={8} />
              </div>
              <div className="field-group">
                <label className="label">{t('auth.confirm_password')}</label>
                <input type="password" value={form.confirmPassword} onChange={update('confirmPassword')} required minLength={8} />
              </div>
            </div>

            {error && <p className="error-text" style={{ marginBottom: 12 }}>{error}</p>}

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: 'var(--paper-dim)', marginBottom: 16, lineHeight: 1.5 }}>
              <input
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                style={{ width: 'auto', marginTop: 2 }}
                required
              />
              I agree to the{' '}
              <Link to="/terms/passenger" target="_blank" rel="noreferrer" style={{ color: 'var(--transit-mint)' }}>
                Passenger Terms &amp; Conditions
              </Link>
            </label>

            <button type="submit" className="btn-primary" disabled={submitting || !agreedToTerms}>
              {submitting ? t('common.loading') : t('auth.register_button')}
            </button>
          </form>

          <p className="auth-form-links">
            {t('auth.already_have_account')}{' '}
            <Link to="/login">{t('auth.login_button')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
