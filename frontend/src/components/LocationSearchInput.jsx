// frontend/src/components/LocationSearchInput.jsx
// Search-as-you-type box hitting /api/maps/search (MapTiler geocoding, via backend/services/mapService.js).
// Debounced so we don't fire a request on every keystroke.
//
// Coordinates are only set when the user picks a suggestion from the
// dropdown - typing text alone (even a valid place name) never sets
// lat/lng on its own. This component makes that state visible with a
// hint, since a booking screen silently doing nothing when you typed
// a place but didn't click it is confusing otherwise.

import { useState, useEffect, useRef } from 'react';
import { useDebounce } from '../hooks/useDebounce.js';
import { searchLocation } from '../services/mapService.js';

export default function LocationSearchInput({ label, value, onSelect, placeholder }) {
  const [query, setQuery] = useState(value?.formattedAddress || '');
  const [results, setResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const debouncedQuery = useDebounce(query, 450);
  const containerRef = useRef(null);

  // The old bug: query was only ever seeded from `value` on the very
  // first mount, so when a parent set `value` LATER (a saved-place
  // chip like "Home"/"College", or the "use current location" button
  // resolving via reverse geocoding), the visible text box never
  // updated - only the underlying lat/lng silently changed. This
  // keeps the box in sync any time the confirmed value changes from
  // outside, without fighting the user's own typing (typing changes
  // `query` directly, not `value`).
  useEffect(() => {
    setQuery(value?.formattedAddress || '');
  }, [value?.formattedAddress]);


  // True once the user has typed something but hasn't yet clicked a
  // suggestion for it - i.e. `value` (the confirmed selection) no
  // longer matches what's in the box.
  const isUnconfirmed = query.trim().length > 0 && query !== value?.formattedAddress;

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 3) {
      setResults([]);
      setSearched(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(false);
    searchLocation(debouncedQuery)
      .then((res) => { if (!cancelled) { setResults(res); setSearched(true); } })
      .catch((err) => {
        if (!cancelled) {
          setResults([]);
          setSearched(true);
          setError(true);
          setErrorMessage(err.response?.data?.error || "Couldn't reach the location service.");
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [debouncedQuery]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowResults(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSelect(place) {
    setQuery(place.formattedAddress);
    setShowResults(false);
    onSelect(place);
  }

  return (
    <div className="field-group" ref={containerRef} style={{ position: 'relative' }}>
      <label className="label">{label}</label>
      <input
        type="text"
        value={query}
        placeholder={placeholder}
        onChange={(e) => { setQuery(e.target.value); setShowResults(true); }}
        onFocus={() => setShowResults(true)}
        style={isUnconfirmed ? { borderColor: 'var(--signal-yellow)' } : undefined}
      />

      {isUnconfirmed && query.trim().length >= 3 && !showResults && (
        <p className="field-hint">Pick a suggestion from the list to confirm this location.</p>
      )}
      {query.trim().length > 0 && query.trim().length < 3 && (
        <p className="field-hint muted">Keep typing (at least 3 characters) to search.</p>
      )}

      {showResults && query.trim().length >= 3 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 30,
          background: 'var(--navy-800)', border: '1px solid var(--line)',
          borderRadius: 10, marginTop: 4, maxHeight: 200, overflowY: 'auto',
        }}>
          {loading && (
            <div style={{ padding: 10, fontSize: 12, color: 'var(--paper-dim)' }}>Searching...</div>
          )}
          {!loading && error && (
            <div className="location-no-results">
              {errorMessage}
            </div>
          )}
          {!loading && !error && searched && results.length === 0 && (
            <div className="location-no-results">
              No matches for "{query}". Try a nearby landmark or a different spelling.
            </div>
          )}
          {!loading && results.map((place) => (
            <div
              key={place.placeId || place.formattedAddress}
              onClick={() => handleSelect(place)}
              style={{ padding: '10px 12px', fontSize: 13, cursor: 'pointer', borderBottom: '1px solid var(--line)' }}
            >
              {place.formattedAddress}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}