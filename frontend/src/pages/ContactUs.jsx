// frontend/src/pages/ContactUs.jsx
// Standalone Contact Us page (separate route, not a homepage section).
// The form POSTs to the backend, which emails the submission to
// SUPPORT_EMAIL via the same Gmail SMTP transport used for OTP/SOS mail.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import BackButton from '../components/BackButton.jsx';
import { submitContactForm } from '../services/contactService.js';

const SUPPORT_EMAIL = 'sharerideai@gmail.com';
const SUPPORT_PHONE = '9353217991';

export default function ContactUs() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null); // { type: 'success' | 'error', text }

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await submitContactForm(form);
      setResult({ type: 'success', text: res.message });
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      setResult({
        type: 'error',
        text: err.response?.data?.error || "Couldn't send your message right now. Please try again shortly.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="contact-page">
      <div className="contact-page-visual">
        <div className="contact-page-visual-copy">
          <h2>Let's talk</h2>
          <p>
            Questions about a ride, a partnership idea, or feedback on the app — we read
            every message and reply from a real person.
          </p>
        </div>
      </div>

      <div className="contact-page-form-panel">
        <div className="contact-page-form-inner">
          <BackButton fallback="/" />
          <span className="legal-badge">✉️ Contact Us</span>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, margin: '10px 0 20px' }}>
            Get in touch
          </h1>

          <div className="contact-methods">
            <div className="contact-method-row">
              <span className="icon">✉️</span>
              <div>
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                <div className="sub">Opens your email app</div>
              </div>
            </div>
            <div className="contact-method-row">
              <span className="icon">📞</span>
              <div>
                <a href={`tel:+91${SUPPORT_PHONE}`}>+91 {SUPPORT_PHONE}</a>
                <div className="sub">Call or WhatsApp</div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="field-group">
              <label className="label">Your Name</label>
              <input type="text" value={form.name} onChange={update('name')} required />
            </div>
            <div className="field-group">
              <label className="label">Your Email</label>
              <input type="email" value={form.email} onChange={update('email')} required />
            </div>
            <div className="field-group">
              <label className="label">Phone (optional)</label>
              <input type="tel" value={form.phone} onChange={update('phone')} />
            </div>
            <div className="field-group">
              <label className="label">Message</label>
              <textarea
                value={form.message}
                onChange={update('message')}
                required
                minLength={10}
                rows={4}
                style={{ width: '100%', resize: 'vertical' }}
                placeholder="What can we help with?"
              />
            </div>

            {result && (
              <p className={result.type === 'success' ? undefined : 'error-text'} style={result.type === 'success' ? { color: 'var(--transit-mint)', fontSize: 13, marginBottom: 12 } : { marginBottom: 12 }}>
                {result.text}
              </p>
            )}

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>

          <p style={{ fontSize: 11, color: 'var(--paper-dim)', textAlign: 'center', marginTop: 16 }}>
            This form emails our support inbox directly — we typically reply within a
            couple of days. Prefer more about the app first? <Link to="/about" style={{ color: 'var(--transit-mint)' }}>See About Us</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
