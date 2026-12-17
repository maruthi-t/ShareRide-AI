// frontend/src/components/PaymentQRCode.jsx
//
// Renders a real, scannable UPI-intent QR code entirely client-side
// (via the `qrcode` package - no external image service, no network
// call) so a passenger can pay the driver by scanning it in any UPI
// app. Encodes the standard `upi://pay` deep link format.

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

export default function PaymentQRCode({ payeeName, payeeUpi, amount, note, size = 200 }) {
  const canvasRef = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canvasRef.current || !payeeUpi) return;
    const upiLink = `upi://pay?pa=${encodeURIComponent(payeeUpi)}&pn=${encodeURIComponent(payeeName || 'ShareRide Driver')}` +
      `&am=${encodeURIComponent(Number(amount || 0).toFixed(2))}&cu=INR&tn=${encodeURIComponent(note || 'ShareRide-AI fare')}`;

    QRCode.toCanvas(canvasRef.current, upiLink, {
      width: size,
      margin: 1,
      color: { dark: '#101828', light: '#FFFFFF' },
    }).catch(() => setError('Could not render QR code'));
  }, [payeeName, payeeUpi, amount, note, size]);

  if (!payeeUpi) {
    return (
      <div style={{
        width: size, height: size, borderRadius: 14, border: '1px dashed var(--line)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, textAlign: 'center', fontSize: 12, color: 'var(--paper-dim)',
      }}>
        Add a UPI ID in your Payment Methods to generate a collection QR code.
      </div>
    );
  }

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <canvas ref={canvasRef} style={{ borderRadius: 14, border: '1px solid var(--line)', background: '#fff' }} />
      {error && <p className="error-text" style={{ fontSize: 11 }}>{error}</p>}
    </div>
  );
}
