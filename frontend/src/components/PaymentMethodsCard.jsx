// frontend/src/components/PaymentMethodsCard.jsx
//
// Lets a user save cards / UPI IDs for paying (passengers) or
// receiving (drivers) ride fares. Persisted locally per-user via
// localWalletService (see that file for why - no backend table yet).
//
// HONESTY NOTE: the Google Pay / PhonePe / Paytm buttons below are a
// quick-select convenience for labelling and pre-filling a UPI ID
// hint - this screen only ever stores a text UPI ID locally, it does
// not integrate with those apps' SDKs or move money. Real, working
// payment processing (where GPay/PhonePe/Paytm genuinely appear as
// selectable options during an actual transaction) already happens
// via the real Razorpay checkout on the ride-fare payment screen,
// which aggregates all UPI apps automatically - see
// RazorpayPaymentButton.jsx.

import { useState } from 'react';
import {
  getPaymentMethods, addPaymentMethod, removePaymentMethod, setDefaultPaymentMethod,
} from '../services/localWalletService.js';
import googlePayLogo from '../assets/payment-icons/googlepay.png';
import phonePeLogo from '../assets/payment-icons/phonepe.png';
import paytmLogo from '../assets/payment-icons/paytm.png';

const CARD_BRANDS = ['Visa', 'Mastercard', 'RuPay', 'Amex'];
const CARD_TYPES = ['Credit Card', 'Debit Card'];

const UPI_PROVIDERS = [
  { key: 'GPAY', label: 'Google Pay', logo: googlePayLogo, placeholder: 'name@okaxis' },
  { key: 'PHONEPE', label: 'PhonePe', logo: phonePeLogo, placeholder: 'name@ybl' },
  { key: 'PAYTM', label: 'Paytm', logo: paytmLogo, placeholder: 'name@paytm' },
  { key: 'OTHER', label: 'Other UPI', icon: '📱', placeholder: 'name@bankname' },
];

function MethodIcon({ method }) {
  if (method.type === 'UPI') {
    const provider = UPI_PROVIDERS.find((p) => p.key === method.provider);
    if (provider?.logo) {
      return <img src={provider.logo} alt={provider.label} style={{ width: 24, height: 24, objectFit: 'contain', borderRadius: 6 }} />;
    }
    return <span style={{ fontSize: 22 }}>{provider?.icon || '📱'}</span>;
  }
  return <span style={{ fontSize: 22 }}>💳</span>;
}

function methodSubtitle(m) {
  if (m.type === 'UPI') return UPI_PROVIDERS.find((p) => p.key === m.provider)?.label || 'UPI';
  return `${m.cardType || 'Card'} · ${m.holderName}`;
}

export default function PaymentMethodsCard({ userId, roleLabel = 'pay' }) {
  const [methods, setMethods] = useState(() => getPaymentMethods(userId));
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState('UPI');
  const [upiProvider, setUpiProvider] = useState('GPAY');
  const [upiId, setUpiId] = useState('');
  const [cardType, setCardType] = useState('Credit Card');
  const [cardBrand, setCardBrand] = useState('Visa');
  const [cardLast4, setCardLast4] = useState('');
  const [cardName, setCardName] = useState('');
  const [error, setError] = useState('');

  function resetForm() {
    setUpiId(''); setCardLast4(''); setCardName(''); setCardBrand('Visa'); setCardType('Credit Card'); setUpiProvider('GPAY'); setError('');
  }

  function handleAdd(e) {
    e.preventDefault();
    setError('');

    if (type === 'UPI') {
      const trimmed = upiId.trim();
      if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(trimmed)) {
        setError('Enter a valid UPI ID, e.g. name@okhdfcbank');
        return;
      }
      const updated = addPaymentMethod(userId, {
        type: 'UPI', provider: upiProvider, label: trimmed, isDefault: methods.length === 0,
      });
      setMethods(updated);
    } else {
      if (!/^\d{4}$/.test(cardLast4)) {
        setError('Enter the last 4 digits of the card');
        return;
      }
      if (!cardName.trim()) {
        setError('Enter the name on the card');
        return;
      }
      const updated = addPaymentMethod(userId, {
        type: 'CARD', brand: cardBrand, cardType, last4: cardLast4, holderName: cardName.trim(),
        label: `${cardBrand} •••• ${cardLast4}`, isDefault: methods.length === 0,
      });
      setMethods(updated);
    }
    resetForm();
    setShowForm(false);
  }

  function handleRemove(id) {
    setMethods(removePaymentMethod(userId, id));
  }

  function handleSetDefault(id) {
    setMethods(setDefaultPaymentMethod(userId, id));
  }

  const selectedProvider = UPI_PROVIDERS.find((p) => p.key === upiProvider);

  return (
    <div>
      <p style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 12 }}>
        Saved cards and UPI IDs used to {roleLabel} for rides. Stored securely on this device.
      </p>

      {methods.length === 0 && !showForm && (
        <div className="card" style={{ marginBottom: 12, textAlign: 'center', padding: '24px 16px' }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>💳</div>
          <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No payment methods added yet.</p>
        </div>
      )}

      {methods.map((m) => (
        <div key={m.id} className="card" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
          <MethodIcon method={m} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>
              {m.type === 'CARD' ? `${m.brand} •••• ${m.last4}` : m.label}
            </div>
            <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>
              {methodSubtitle(m)}
              {m.isDefault && <span style={{ color: 'var(--transit-mint)', marginLeft: 6 }}>&bull; Default</span>}
            </div>
          </div>
          {!m.isDefault && (
            <button
              type="button"
              className="btn-secondary"
              style={{ width: 'auto', padding: '6px 10px', fontSize: 11 }}
              onClick={() => handleSetDefault(m.id)}
            >
              Set default
            </button>
          )}
          <button
            type="button"
            className="btn-secondary"
            style={{ width: 'auto', padding: '6px 10px', fontSize: 11, color: '#E5484D', borderColor: '#E5484D' }}
            onClick={() => handleRemove(m.id)}
          >
            Remove
          </button>
        </div>
      ))}

      {!showForm ? (
        <button type="button" className="btn-primary" style={{ width: 'auto', padding: '8px 16px', fontSize: 12 }} onClick={() => setShowForm(true)}>
          + Add payment method
        </button>
      ) : (
        <form onSubmit={handleAdd} className="card" style={{ marginTop: 4 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button
              type="button"
              className={type === 'UPI' ? 'btn-primary' : 'btn-secondary'}
              style={{ flex: 1, padding: '8px 0', fontSize: 12 }}
              onClick={() => setType('UPI')}
            >
              UPI
            </button>
            <button
              type="button"
              className={type === 'CARD' ? 'btn-primary' : 'btn-secondary'}
              style={{ flex: 1, padding: '8px 0', fontSize: 12 }}
              onClick={() => setType('CARD')}
            >
              Credit / Debit Card
            </button>
          </div>

          {type === 'UPI' ? (
            <>
              <div className="field-group">
                <label className="label">Choose your UPI app</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  {UPI_PROVIDERS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setUpiProvider(p.key)}
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                        padding: '10px 6px', borderRadius: 10,
                        border: upiProvider === p.key ? '2px solid var(--signal-yellow)' : '1px solid var(--line)',
                        background: upiProvider === p.key ? 'rgba(255, 201, 60, 0.14)' : 'var(--navy-800)',
                        cursor: 'pointer',
                      }}
                    >
                      {p.logo ? (
                        <img src={p.logo} alt={p.label} style={{ width: 28, height: 28, objectFit: 'contain', borderRadius: 6, background: '#fff', padding: 2 }} />
                      ) : (
                        <span style={{ fontSize: 18 }}>{p.icon}</span>
                      )}
                      <span style={{ fontSize: 9.5, textAlign: 'center', lineHeight: 1.2 }}>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="field-group">
                <label className="label">Your UPI ID</label>
                <input type="text" placeholder={selectedProvider?.placeholder} value={upiId} onChange={(e) => setUpiId(e.target.value)} />
              </div>
            </>
          ) : (
            <>
              <div className="field-group">
                <label className="label">Card type</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {CARD_TYPES.map((ct) => (
                    <button
                      key={ct}
                      type="button"
                      className={cardType === ct ? 'btn-primary' : 'btn-secondary'}
                      style={{ flex: 1, padding: '8px 0', fontSize: 12 }}
                      onClick={() => setCardType(ct)}
                    >
                      {ct}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field-group">
                <label className="label">Card brand</label>
                <select value={cardBrand} onChange={(e) => setCardBrand(e.target.value)}>
                  {CARD_BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="label">Last 4 digits</label>
                <input type="text" maxLength={4} placeholder="4242" value={cardLast4} onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))} />
              </div>
              <div className="field-group">
                <label className="label">Name on card</label>
                <input type="text" value={cardName} onChange={(e) => setCardName(e.target.value)} />
              </div>
            </>
          )}

          {error && <p className="error-text">{error}</p>}

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn-primary" style={{ flex: 1 }}>Save</button>
            <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => { setShowForm(false); resetForm(); }}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}