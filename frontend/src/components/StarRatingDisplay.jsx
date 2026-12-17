// frontend/src/components/StarRatingDisplay.jsx
// Read-only star display (not an input) - renders a numeric rating
// (e.g. 4.3) as filled/half/empty stars, plus optional review count.

export default function StarRatingDisplay({ rating, count, size = 14 }) {
  if (rating == null) {
    return <span style={{ fontSize: size - 2, color: 'var(--paper-dim)' }}>No ratings yet</span>;
  }

  const stars = [];
  for (let i = 1; i <= 5; i++) {
    const fillLevel = Math.max(0, Math.min(1, rating - (i - 1)));
    stars.push(
      <span key={i} style={{ position: 'relative', display: 'inline-block', width: size, height: size, lineHeight: `${size}px` }}>
        <span style={{ position: 'absolute', inset: 0, color: 'var(--line)', fontSize: size }}>★</span>
        <span style={{
          position: 'absolute', inset: 0, color: 'var(--signal-yellow)', fontSize: size,
          overflow: 'hidden', width: `${fillLevel * 100}%`, whiteSpace: 'nowrap',
        }}>★</span>
      </span>
    );
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span style={{ display: 'inline-flex' }}>{stars}</span>
      <span style={{ fontSize: size - 2, color: 'var(--paper-dim)' }}>
        {rating.toFixed(1)}{count != null && ` (${count})`}
      </span>
    </span>
  );
}