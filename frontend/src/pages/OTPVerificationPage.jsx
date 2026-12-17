// frontend/src/pages/OTPVerificationPage.jsx

import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { verifyRegistrationOTP, resendOTP } from '../services/authService.js';
import BackButton from '../components/BackButton.jsx';

const RESEND_COOLDOWN_SECONDS = 60; // matches backend OTP_RESEND_COOLDOWN_SECONDS default

export default function OTPVerificationPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const email = location.state?.email;
  const purpose = location.state?.purpose || 'PASSENGER_REGISTRATION';

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!email) navigate('/login');
  }, [email, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleVerify(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await verifyRegistrationOTP(email, otp, purpose);
      setSuccess('Email verified! Redirecting to login...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err.response?.data?.error || (err.request ? "Can't reach the server right now. Please check your connection and try again." : t('common.error')));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError('');
    setSuccess('');
    try {
      await resendOTP(email, purpose);
      setSuccess('A new OTP has been sent to your email.');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(err.response?.data?.error || (err.request ? "Can't reach the server right now. Please check your connection and try again." : t('common.error')));
    }
  }

  if (!email) return null;

  return (
    <div className="app-shell">
      <BackButton fallback="/login" />
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, marginBottom: 8 }}>
        {t('auth.otp_title')}
      </h1>
      <p style={{ color: 'var(--paper-dim)', fontSize: 13, marginBottom: 24 }}>
        {t('auth.enter_otp')} <strong style={{ color: 'var(--paper)' }}>{email}</strong>
      </p>

      <form onSubmit={handleVerify}>
        <div className="field-group">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            style={{ fontFamily: 'var(--font-mono)', fontSize: 24, letterSpacing: '0.3em', textAlign: 'center' }}
            required
          />
        </div>

        {error && <p className="error-text">{error}</p>}
        {success && <p style={{ color: 'var(--transit-mint)', fontSize: 13, marginTop: 6 }}>{success}</p>}

        <button type="submit" className="btn-primary" disabled={submitting || otp.length !== 6}>
          {submitting ? t('common.loading') : t('auth.verify')}
        </button>
      </form>

      <button
        type="button"
        className="btn-secondary"
        style={{ marginTop: 12 }}
        onClick={handleResend}
        disabled={cooldown > 0}
      >
        {cooldown > 0 ? `${t('auth.resend_otp')} (${cooldown}s)` : t('auth.resend_otp')}
      </button>
    </div>
  );
}