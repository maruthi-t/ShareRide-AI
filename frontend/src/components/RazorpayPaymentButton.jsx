// frontend/src/components/RazorpayPaymentButton.jsx
//
// Loads Razorpay's real Checkout.js from their CDN and opens their
// actual payment modal - this is the standard, real integration
// pattern (not a custom-built fake modal). In TEST MODE (test key
// configured in backend/.env), Razorpay's own test cards/UPI IDs are
// used and no real money moves; the code path is identical to LIVE
// mode otherwise. See backend/services/paymentService.js for the
// full honesty note.

import { useState, useEffect } from 'react';
import { createPaymentOrder, verifyPayment, getPaymentStatus } from '../services/paymentService.js';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function money(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export default function RazorpayPaymentButton({ rideId, fareAmount, passengerName, passengerEmail, passengerPhone, onPaid }) {
  const [status, setStatus] = useState(null); // existing payment status, if any
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getPaymentStatus(rideId).then(setStatus).catch(() => {});
  }, [rideId]);

  async function handlePay() {
    setLoading(true);
    setError('');
    try {
      const scriptOk = await loadRazorpayScript();
      if (!scriptOk) throw new Error('Could not load the payment SDK. Check your internet connection.');

      const order = await createPaymentOrder(rideId);

      const razorpay = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'ShareRide-AI',
        description: `Ride #${rideId} fare`,
        order_id: order.orderId,
        prefill: { name: passengerName, email: passengerEmail, contact: passengerPhone },
        theme: { color: '#FFC93C' },
        handler: async (response) => {
          try {
            await verifyPayment(rideId, response);
            setStatus({ status: 'SUCCESS', amount: fareAmount });
            onPaid?.();
          } catch (err) {
            setError('Payment succeeded but verification failed - contact support with your payment ID.');
          }
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      });

      razorpay.on('payment.failed', () => setError('Payment failed or was cancelled.'));
      razorpay.open();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Could not start payment.');
      setLoading(false);
    }
  }

  if (status?.status === 'SUCCESS') {
    return (
      <div className="card" style={{ borderColor: 'var(--transit-mint)', textAlign: 'center', padding: 16 }}>
        <div style={{ fontSize: 20 }}>✅</div>
        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>Payment received</div>
        <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>{money(status.amount)} paid via Razorpay</div>
      </div>
    );
  }

  return (
    <div>
      <button type="button" className="btn-primary" onClick={handlePay} disabled={loading}>
        {loading ? 'Opening payment…' : `Pay ${money(fareAmount)} now`}
      </button>
      {error && <p className="error-text" style={{ fontSize: 11, marginTop: 6 }}>{error}</p>}
      <p style={{ fontSize: 10, color: 'var(--paper-dim)', fontStyle: 'italic', marginTop: 6 }}>
        Powered by Razorpay. In test mode, no real money is charged - use Razorpay's published test card/UPI details.
      </p>
    </div>
  );
}
