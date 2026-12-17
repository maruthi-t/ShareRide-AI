// frontend/src/pages/RegisterDriverPage.jsx

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { registerDriver } from '../services/authService.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import BackButton from '../components/BackButton.jsx';
import heroImage from '../assets/ride-hero-illustration.png';

const VEHICLE_TYPES = ['BIKE', 'AUTO', 'CAR', 'SUV'];

export default function RegisterDriverPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', password: '', confirmPassword: '',
    licenseNumber: '', licenseExpiry: '',
    vehicleType: 'CAR', vehicleModel: '', vehicleNumber: '', seatCapacity: 4,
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
      await registerDriver({ ...form, preferredLanguage: language });
      navigate('/verify-otp', { state: { email: form.email, purpose: 'DRIVER_REGISTRATION' } });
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
            Drive With Us
          </div>
          <h2>Turn your empty seats into earnings</h2>
          <p>Register your vehicle, get verified, and start picking up AI-matched co-passengers along routes you already drive.</p>
        </div>
        <div className="auth-brand-image">
          <img src={heroImage} alt="Driver vehicle matched with a passenger on ShareRide-AI" />
        </div>
        <div className="auth-brand-stats">
          <div><strong>87%</strong><span>Driver utilization</span></div>
          <div><strong>94%</strong><span>Avg. match score</span></div>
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

          <h1 style={{ marginTop: 20 }}>{t('auth.register_as_driver')}</h1>
          <p className="auth-form-subtitle">Tell us about you and your vehicle to get started.</p>

          <form onSubmit={handleSubmit}>
            <div className="auth-form-section-label">Your details</div>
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

            <div className="auth-form-section-label">Licence &amp; vehicle</div>
            <div className="auth-form-row">
              <div className="field-group">
                <label className="label">Driving Licence Number</label>
                <input type="text" value={form.licenseNumber} onChange={update('licenseNumber')} required />
              </div>
              <div className="field-group">
                <label className="label">Licence Expiry Date</label>
                <input type="date" value={form.licenseExpiry} onChange={update('licenseExpiry')} />
              </div>
            </div>
            <div className="auth-form-row">
              <div className="field-group">
                <label className="label">{t('booking.vehicle_type')}</label>
                <select value={form.vehicleType} onChange={update('vehicleType')}>
                  {VEHICLE_TYPES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="label">Seat Capacity</label>
                <input type="number" value={form.seatCapacity} onChange={update('seatCapacity')} min={1} max={8} />
              </div>
            </div>
            <div className="field-group">
              <label className="label">Vehicle Model</label>
              <input type="text" value={form.vehicleModel} onChange={update('vehicleModel')} required placeholder="e.g. Maruti Swift" />
            </div>
            <div className="field-group">
              <label className="label">Vehicle Number</label>
              <input type="text" value={form.vehicleNumber} onChange={update('vehicleNumber')} required placeholder="e.g. KA01AB1234" />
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
              <Link to="/terms/driver" target="_blank" rel="noreferrer" style={{ color: 'var(--transit-mint)' }}>
                Driver Terms &amp; Conditions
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

          <p className="auth-form-footnote">
            After verifying your email, you'll need to upload your driving licence,
            RC book, and other documents for admin review before you can accept rides.
          </p>
        </div>
      </div>
    </div>
  );
}
