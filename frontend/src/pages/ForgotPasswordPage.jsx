// frontend/src/pages/ForgotPasswordPage.jsx
// 3-step flow matching backend Step 5: request OTP -> verify OTP -> set new password.

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { requestPasswordReset, verifyPasswordResetOTP, resetPassword } from '../services/authService.js';
import BackButton from '../components/BackButton.jsx';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: new password
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [userId, setUserId] = useState(null);
  const [resetToken, setResetToken] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleRequestOTP(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.error || (err.request ? "Can't reach the server right now. Please check your connection and try again." : t('common.error')));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOTP(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await verifyPasswordResetOTP(email, otp);
      setUserId(res.userId);
      setResetToken(res.resetToken);
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.error || (err.request ? "Can't reach the server right now. Please check your connection and try again." : t('common.error')));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await resetPassword(userId, resetToken, newPassword, confirmPassword);
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.error || (err.request ? "Can't reach the server right now. Please check your connection and try again." : t('common.error')));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-shell">
      <BackButton fallback="/login" />
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, marginBottom: 24 }}>
        {t('auth.forgot_password')}
      </h1>

      {step === 1 && (
        <form onSubmit={handleRequestOTP}>
          <div className="field-group">
            <label className="label">{t('auth.email')}</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? t('common.loading') : t('common.confirm')}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleVerifyOTP}>
          <p style={{ color: 'var(--paper-dim)', fontSize: 13, marginBottom: 16 }}>
            {t('auth.enter_otp')} <strong style={{ color: 'var(--paper)' }}>{email}</strong>
          </p>
          <div className="field-group">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              style={{ fontFamily: 'var(--font-mono)', fontSize: 24, letterSpacing: '0.3em', textAlign: 'center' }}
              required
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button type="submit" className="btn-primary" disabled={submitting || otp.length !== 6}>
            {submitting ? t('common.loading') : t('auth.verify')}
          </button>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleResetPassword}>
          <div className="field-group">
            <label className="label">New {t('auth.password')}</label>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} />
          </div>
          <div className="field-group">
            <label className="label">{t('auth.confirm_password')}</label>
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? t('common.loading') : t('common.save')}
          </button>
        </form>
      )}

      <p style={{ marginTop: 24, fontSize: 13, textAlign: 'center' }}>
        <Link to="/login" style={{ color: 'var(--signal-yellow)' }}>{t('auth.login_button')}</Link>
      </p>
    </div>
  );
}