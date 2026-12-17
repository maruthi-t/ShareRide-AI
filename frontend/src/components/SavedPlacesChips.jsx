// frontend/src/components/SavedPlacesChips.jsx
//
// Real, DB-backed saved places (see savedPlacesService.js / saved_places
// table). Tapping a chip fills in pickup or destination immediately;
// "+ Save current" saves whatever the person just picked so it can be
// one-tap next time.

import { useState, useEffect } from 'react';
import { getSavedPlaces, addSavedPlace, deleteSavedPlace } from '../services/savedPlacesService.js';

const PLACE_ICONS = { Home: '🏠', Work: '💼', College: '🎓' };

export default function SavedPlacesChips({ onSelect, currentPlace }) {
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [label, setLabel] = useState('Home');
  const [customLabel, setCustomLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getSavedPlaces()
      .then(setPlaces)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveCurrent(e) {
    e.preventDefault();
    if (!currentPlace) return;
    const finalLabel = label === 'Other' ? (customLabel.trim() || 'Place') : label;
    setSaving(true);
    setError('');
    try {
      const place = await addSavedPlace({
        label: finalLabel,
        formattedAddress: currentPlace.formattedAddress,
        latitude: currentPlace.latitude,
        longitude: currentPlace.longitude,
      });
      setPlaces((prev) => [...prev, place]);
      setShowAddForm(false);
      setCustomLabel('');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save this place');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(placeId, e) {
    e.stopPropagation();
    setPlaces((prev) => prev.filter((p) => p.place_id !== placeId));
    try {
      await deleteSavedPlace(placeId);
    } catch {
      // silently ignore - worst case it reappears on next load
    }
  }

  if (loading) return null;

  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {places.map((p) => (
          <button
            key={p.place_id}
            type="button"
            onClick={() => onSelect({
              formattedAddress: p.formatted_address,
              latitude: Number(p.latitude),
              longitude: Number(p.longitude),
            })}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '6px 10px', borderRadius: 999, border: '1px solid var(--line)',
              background: 'var(--navy-800)', color: 'var(--paper)', fontSize: 12, cursor: 'pointer',
            }}
          >
            <span>{PLACE_ICONS[p.label] || '📍'}</span>
            <span>{p.label}</span>
            <span
              onClick={(e) => handleDelete(p.place_id, e)}
              style={{ color: 'var(--paper-dim)', marginLeft: 2, fontSize: 13, lineHeight: 1 }}
              title="Remove"
            >
              ×
            </span>
          </button>
        ))}

        {currentPlace && !showAddForm && (
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            style={{
              padding: '6px 10px', borderRadius: 999, border: '1px dashed var(--line)',
              background: 'transparent', color: 'var(--paper-dim)', fontSize: 12, cursor: 'pointer',
            }}
          >
            + Save this place
          </button>
        )}
      </div>

      {showAddForm && (
        <form onSubmit={handleSaveCurrent} style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select value={label} onChange={(e) => setLabel(e.target.value)} style={{ fontSize: 12, padding: '6px 8px' }}>
            <option value="Home">🏠 Home</option>
            <option value="Work">💼 Work</option>
            <option value="College">🎓 College</option>
            <option value="Other">📍 Other</option>
          </select>
          {label === 'Other' && (
            <input
              type="text"
              placeholder="Label"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              style={{ fontSize: 12, padding: '6px 8px', width: 90 }}
            />
          )}
          <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '6px 12px', fontSize: 12 }} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="btn-secondary" style={{ width: 'auto', padding: '6px 12px', fontSize: 12 }} onClick={() => setShowAddForm(false)}>
            Cancel
          </button>
        </form>
      )}
      {error && <p className="error-text" style={{ fontSize: 11, marginTop: 4 }}>{error}</p>}
    </div>
  );
}
