// frontend/src/components/CounterpartRating.jsx
//
// Shows a driver's/passenger's rating to the person they're matched
// with on an active ride - this is the real feature the "Show my
// rating to others" Settings toggle now gates. Backend checks the
// TARGET user's own setting (not the viewer's), so it's genuinely
// their choice whether their rating is visible to others.

import { useState, useEffect } from 'react';
import { getUserRating } from '../services/ratingService.js';
import StarRatingDisplay from './StarRatingDisplay.jsx';

export default function CounterpartRating({ userId, size = 13 }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!userId) return;
    getUserRating(userId).then(setData).catch(() => setData(null));
  }, [userId]);

  if (!data) return null;

  if (!data.visible) {
    return <span style={{ fontSize: 11, color: 'var(--paper-dim)' }}>Rating hidden by user</span>;
  }

  return <StarRatingDisplay rating={data.averageRating} count={data.totalRatings} size={size} />;
}
