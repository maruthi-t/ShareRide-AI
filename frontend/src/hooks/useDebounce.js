// frontend/src/hooks/useDebounce.js
// Delays updating a value until the user stops typing for `delayMs`.
// Used by LocationSearchInput so we don't fire a Nominatim search
// request on every single keystroke (respects the free service's
// usage policy, and just feels smoother anyway).

import { useState, useEffect } from 'react';

export function useDebounce(value, delayMs = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}