// frontend/src/components/WalletCard.jsx
//
// Shows real earnings-derived wallet data. The withdrawal button
// records a request in the database and reduces the displayed
// balance - it does NOT trigger a real bank transfer or any payment
// processor, since this prototype doesn't integrate one. The
// disclaimer text below is load-bearing, not decorative - don't
// remove it or reword it to sound like a real payout.

import { useState, useEffect } from 'react';
import { getWallet, requestWithdrawal } from '../services/walletService.js';

function money(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export default function WalletCard() {
  const [wallet, setWallet] = useState(null);
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  function load() {
    getWallet()
      .then(setWallet)
      .catch(() => setError('Could not load wallet.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  async function handleWithdraw(e) {
    e.preventDefault();
    setError('');
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    setSubmitting(true);
    try {
      const updated = await requestWithdrawal(numericAmount);
      setWallet(updated);
      setAmount('');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not record this withdrawal.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading wallet…</p>;
  if (!wallet) return <p className="error-text">{error || 'Wallet unavailable.'}</p>;

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="label" style={{ marginBottom: 10 }}>Wallet</div>

      <div style={{ display: 'flex', gap: 24, marginBottom: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>Withdrawable balance</div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 24, color: 'var(--transit-mint)' }}>
            {money(wallet.withdrawableBalance)}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>Lifetime earnings</div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18 }}>
            {money(wallet.lifetimeEarnings)}
          </div>
        </div>
      </div>

      <form onSubmit={handleWithdraw} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <input
          type="number"
          min="1"
          step="1"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          style={{ flex: 1, fontSize: 13 }}
        />
        <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '8px 16px' }} disabled={submitting}>
          {submitting ? 'Requesting…' : 'Request Withdrawal'}
        </button>
      </form>
      {error && <p className="error-text" style={{ fontSize: 11 }}>{error}</p>}

      <p style={{ fontSize: 10.5, color: 'var(--paper-dim)', fontStyle: 'italic', marginTop: 4, marginBottom: 14 }}>
        This is a prototype: requesting a withdrawal records it here and reduces your balance,
        but no real bank transfer happens - there's no payment processor connected yet.
      </p>

      {wallet.history.length > 0 && (
        <>
          <div className="label" style={{ marginBottom: 8 }}>Withdrawal history</div>
          {wallet.history.map((h) => (
            <div key={h.withdrawal_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span style={{ color: 'var(--paper-dim)' }}>{new Date(h.requested_at).toLocaleString()}</span>
              <span style={{ fontWeight: 600 }}>{money(h.amount)}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
