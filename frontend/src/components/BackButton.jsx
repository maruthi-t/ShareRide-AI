// frontend/src/components/BackButton.jsx
// Reusable "go back" control used across every non-landing page.
// Uses real browser history (navigate(-1)) so it always returns to
// wherever the user actually came from, with `fallback` as a safe
// landing spot if there's no history to go back to (e.g. someone
// opened the page directly via a bookmarked/shared URL).

import { useNavigate } from 'react-router-dom';

export default function BackButton({ fallback = '/', label = 'Back', style }) {
  const navigate = useNavigate();

  function handleClick() {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate(fallback);
    }
  }

  return (
    <button
      type="button"
      className="btn-back"
      onClick={handleClick}
      style={{ marginBottom: 20, ...style }}
    >
      &larr; {label}
    </button>
  );
}