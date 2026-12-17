// frontend/src/components/FavoriteDriversList.jsx

import { useState, useEffect } from 'react';
import { getFavoriteDrivers, removeFavoriteDriver } from '../services/favoriteDriverService.js';
import StarRatingDisplay from './StarRatingDisplay.jsx';

export default function FavoriteDriversList() {
  const [favorites, setFavorites] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getFavoriteDrivers()
      .then(setFavorites)
      .catch(() => setError('Could not load favorites.'));
  }, []);

  async function handleRemove(driverUserId) {
    setFavorites((prev) => prev.filter((f) => f.driverUserId !== driverUserId));
    try {
      await removeFavoriteDriver(driverUserId);
    } catch {
      // worst case it reappears next load
    }
  }

  if (error) return <p className="error-text">{error}</p>;
  if (!favorites) return <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading…</p>;

  if (favorites.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>❤️</div>
        <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>
          No favorite drivers yet. Tap the heart icon next to a driver on an active ride to save them here.
        </p>
      </div>
    );
  }

  return (
    <div>
      {favorites.map((f) => (
        <div key={f.favorite_id} className="card" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>{f.driverName}</div>
            <div style={{ marginTop: 2 }}>
              <StarRatingDisplay rating={f.average_rating} count={f.total_rides} size={12} />
            </div>
            {f.vehicle_model && (
              <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 2 }}>
                {f.vehicle_model} &middot; {f.vehicle_number}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn-secondary"
            style={{ width: 'auto', padding: '6px 10px', fontSize: 11, color: '#E5484D', borderColor: '#E5484D' }}
            onClick={() => handleRemove(f.driverUserId)}
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
