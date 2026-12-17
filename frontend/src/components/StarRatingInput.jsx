// frontend/src/components/StarRatingInput.jsx

export default function StarRatingInput({ value, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          onClick={() => onChange(n)}
          style={{ cursor: 'pointer', fontSize: 24, color: n <= value ? 'var(--signal-yellow)' : 'var(--line)' }}
        >
          ★
        </span>
      ))}
    </div>
  );
}