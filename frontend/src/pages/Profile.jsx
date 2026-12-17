// frontend/src/pages/Profile.jsx
//
// Overview tab is wired to the real PATCH /api/auth/profile endpoint.
// Rating comes from the real GET /api/ratings/my endpoint. Rewards/
// Coins are derived from the real completed-ride count (GET /api/rides/my)
// - see utils/rewards.js for why. Payment Methods and Settings are
// persisted locally per-device (see services/localWalletService.js)
// since there's no backend table for them yet.

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import SidebarLayout from '../components/SidebarLayout.jsx';
import StarRatingDisplay from '../components/StarRatingDisplay.jsx';
import PaymentMethodsCard from '../components/PaymentMethodsCard.jsx';
import SettingsPanel from '../components/SettingsPanel.jsx';
import FavoriteDriversList from '../components/FavoriteDriversList.jsx';
import { updateProfile } from '../services/authService.js';
import { getMyRatings } from '../services/ratingService.js';
import { getMyRides } from '../services/rideService.js';
import { computeRewards } from '../utils/rewards.js';

const TABS = [
  { key: 'overview', label: 'Overview', icon: '👤' },
  { key: 'rewards', label: 'Rewards & Coins', icon: '🏆' },
  { key: 'payment', label: 'Payment Methods', icon: '💳' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];
// Admins don't take rides, don't pay for rides, and don't earn ride-based
// coins - Rewards & Coins and Payment Methods only make sense for
// passengers/drivers, so an admin only sees Overview + Settings.
const ADMIN_TABS = [
  { key: 'overview', label: 'Overview', icon: '👤' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];
const FAVORITES_TAB = { key: 'favorites', label: 'Favorite Drivers', icon: '❤️' };

function TierBadge({ tier, color }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px',
      borderRadius: 999, border: `1px solid ${color}`, color, fontSize: 12, fontWeight: 700,
      fontFamily: 'var(--font-display)', letterSpacing: '0.03em',
    }}>
      🏅 {tier}
    </span>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const { setLanguage } = useLanguage();
  const [activeTab, setActiveTab] = useState('overview');

  // ---- Overview form state ----
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferredLanguage || 'en');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // ---- Rating (real) ----
  const [ratingSummary, setRatingSummary] = useState(null);
  const [ratingLoading, setRatingLoading] = useState(true);

  // ---- Rewards (derived from real ride count) ----
  const [rewards, setRewards] = useState(null);
  const [rewardsLoading, setRewardsLoading] = useState(true);

  useEffect(() => {
    // Ratings only make sense for accounts that actually take rides -
    // admins are never rated, so skip the fetch instead of showing
    // "No ratings yet" for something that will never happen.
    if (user?.role === 'ADMIN') {
      setRatingLoading(false);
      setRewardsLoading(false);
      return;
    }

    getMyRatings()
      .then(setRatingSummary)
      .catch(() => {})
      .finally(() => setRatingLoading(false));

    getMyRides()
      .then((rides) => {
        const completed = rides.filter((r) => r.status === 'RIDE_COMPLETED').length;
        setRewards(computeRewards(completed));
      })
      .catch(() => setRewards(computeRewards(0)))
      .finally(() => setRewardsLoading(false));
  }, [user?.role]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await updateProfile({ fullName, phone, preferredLanguage });
      setUser(res.user);
      setLanguage(preferredLanguage);
      setMessage('Profile updated successfully');
    } catch (err) {
      setError(err.response?.data?.error || t('common.error'));
    } finally {
      setSaving(false);
    }
  }

  const initials = (user?.fullName || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const visibleTabs = user?.role === 'ADMIN'
    ? ADMIN_TABS
    : user?.role === 'PASSENGER'
      ? [...TABS, FAVORITES_TAB]
      : TABS;

  return (
    <SidebarLayout
      title={t('nav.profile')}
      subtitle={user?.role === 'ADMIN' ? 'Manage your account and settings' : 'Manage your account, rewards, payments, and settings'}
    >
      {/* Profile header */}
      <div className="card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%', background: 'var(--signal-yellow)',
          color: 'var(--navy-950)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 22, flexShrink: 0,
        }}>
          {initials}
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18 }}>{user?.fullName}</div>
          <div style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 6 }}>
            {user?.role === 'DRIVER' ? 'Driver' : user?.role === 'ADMIN' ? 'Admin' : 'Passenger'} &middot; {user?.email}
          </div>
          {user?.role !== 'ADMIN' && (
            ratingLoading ? (
              <span style={{ fontSize: 12, color: 'var(--paper-dim)' }}>Loading rating…</span>
            ) : (
              <StarRatingDisplay rating={ratingSummary?.averageRating} count={ratingSummary?.totalRatings} size={15} />
            )
          )}
        </div>
        {rewards && user?.role !== 'ADMIN' && (
          <TierBadge tier={rewards.tier} color={rewards.tierColor} />
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap', borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
        {visibleTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={activeTab === tab.key ? 'btn-primary' : 'btn-secondary'}
            style={{ width: 'auto', padding: '8px 14px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <span>{tab.icon}</span> {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <form onSubmit={handleSave}>
          <div className="field-group">
            <label className="label">{t('auth.full_name')}</label>
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="field-group">
            <label className="label">{t('auth.email')}</label>
            <input type="email" value={user?.email || ''} disabled style={{ opacity: 0.6 }} />
          </div>
          <div className="field-group">
            <label className="label">{t('auth.phone')}</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} pattern="[0-9]{10}" required />
          </div>
          <div className="field-group">
            <label className="label">{t('auth.preferred_language')}</label>
            <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="ta">தமிழ் (Tamil)</option>
              <option value="ml">മലയാളം (Malayalam)</option>
            </select>
          </div>

          {error && <p className="error-text">{error}</p>}
          {message && <p style={{ color: 'var(--transit-mint)', fontSize: 13, marginTop: 6 }}>{message}</p>}

          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? t('common.loading') : t('common.save')}
          </button>
        </form>
      )}

      {activeTab === 'rewards' && (
        <div>
          {rewardsLoading || !rewards ? (
            <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>
          ) : (
            <>
              <div className="dash-stats" style={{ marginBottom: 16 }}>
                <div className="dash-stat-card">
                  <span className="stat-icon">🏆</span>
                  <div className="stat-value">{rewards.points}</div>
                  <div className="stat-label">Reward Points</div>
                </div>
                <div className="dash-stat-card">
                  <span className="stat-icon">🪙</span>
                  <div className="stat-value">{rewards.coins}</div>
                  <div className="stat-label">ShareRide Coins</div>
                </div>
              </div>

              <div className="card" style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <TierBadge tier={rewards.tier} color={rewards.tierColor} />
                  {rewards.nextTier && (
                    <span style={{ fontSize: 11, color: 'var(--paper-dim)' }}>
                      {rewards.pointsToNext} pts to {rewards.nextTier}
                    </span>
                  )}
                </div>
                <div style={{ height: 8, borderRadius: 999, background: 'var(--navy-700)', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', width: `${rewards.progressPct}%`,
                    background: rewards.tierColor, borderRadius: 999, transition: 'width 0.3s',
                  }} />
                </div>
                <p style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 8 }}>
                  Earn 20 points and 5 coins every time you complete a ride.
                </p>
              </div>

              <div className="label" style={{ marginBottom: 8 }}>Coins can be redeemed for</div>
              <div className="card" style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>🎟️ ₹50 off your next ride</span>
                <span style={{ fontSize: 12, color: 'var(--paper-dim)' }}>100 coins</span>
              </div>
              <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>🚗 Free ride upgrade to CAR</span>
                <span style={{ fontSize: 12, color: 'var(--paper-dim)' }}>250 coins</span>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'payment' && (
        <PaymentMethodsCard userId={user?.userId} roleLabel={user?.role === 'DRIVER' ? 'receive payouts' : 'pay'} />
      )}

      {activeTab === 'settings' && (
        <SettingsPanel />
      )}

      {activeTab === 'favorites' && user?.role === 'PASSENGER' && (
        <FavoriteDriversList />
      )}
    </SidebarLayout>
  );
}