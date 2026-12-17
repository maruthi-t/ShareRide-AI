// frontend/src/components/FavoriteDriverButton.jsx
//
// Real, DB-backed favorite toggle (see favoriteDriverService.js /
// favorite_drivers table). Shown to passengers on an active or
// completed ride's driver card.

import { useState, useEffect } from 'react';
import { getFavoriteDrivers, addFavoriteDriver, removeFavoriteDriver } from '../services/favoriteDriverService.js';

export default function FavoriteDriverButton({ driverUserId }) {
  const [isFavorite, setIsFavorite] = useState(null); // null = unknown yet
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!driverUserId) return;
    getFavoriteDrivers()
      .then((list) => setIsFavorite(list.some((f) => f.driverUserId === driverUserId)))
      .catch(() => setIsFavorite(false));
  }, [driverUserId]);

  async function toggle() {
    if (busy || isFavorite === null) return;
    setBusy(true);
    const next = !isFavorite;
    setIsFavorite(next); // optimistic
    try {
      if (next) await addFavoriteDriver(driverUserId);
      else await removeFavoriteDriver(driverUserId);
    } catch {
      setIsFavorite(!next); // revert on failure
    } finally {
      setBusy(false);
    }
  }

  if (isFavorite === null) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      style={{
        background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 16,
        color: isFavorite ? '#E5484D' : 'var(--paper-dim)', lineHeight: 1, padding: 2,
      }}
    >
      {isFavorite ? '❤️' : '🤍'}
    </button>
  );
}
