// frontend/src/pages/passenger/ScheduledRides.jsx
// Wired to backend Step 16 - scheduled ride creation + the cron
// automation that sends reminders and converts these into real rides.

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import LocationSearchInput from '../../components/LocationSearchInput.jsx';
import { createScheduledRide, getMyScheduledRides, cancelScheduledRide } from '../../services/scheduledRideService.js';
import SidebarLayout from '../../components/SidebarLayout.jsx';
import TimePicker from '../../components/TimePicker.jsx';

const VEHICLE_TYPES = ['BIKE', 'AUTO', 'CAR', 'SUV'];

// Backend stores/returns time as 24-hour "HH:MM" - format it for
// display as a normal 12-hour clock with AM/PM.
function formatTime12h(time24) {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h24 = parseInt(hStr, 10);
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mStr} ${period}`;
}

export default function ScheduledRides() {
  const { t } = useTranslation();
  const [scheduled, setScheduled] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [pickup, setPickup] = useState(null);
  const [destination, setDestination] = useState(null);
  const [vehicleType, setVehicleType] = useState('CAR');
  const [rideType, setRideType] = useState('NORMAL');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setScheduled(await getMyScheduledRides());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!pickup || !destination || !date || !time) return;
    setSubmitting(true);
    setError('');
    try {
      await createScheduledRide({
        pickup: { lat: pickup.latitude, lng: pickup.longitude, address: pickup.formattedAddress },
        destination: { lat: destination.latitude, lng: destination.longitude, address: destination.formattedAddress },
        vehicleType, rideType,
        scheduledDate: date, scheduledTime: time,
      });
      setShowForm(false);
      setPickup(null);
      setDestination(null);
      setDate('');
      setTime('');
      await load();
    } catch (err) {
      setError(err.response?.data?.error || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id) {
    try {
      await cancelScheduledRide(id);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || t('common.error'));
    }
  }

  return (
    <SidebarLayout title="Scheduled Rides" subtitle="Rides booked for a future date and time" showBack>
      {loading && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>{t('common.loading')}</p>}

      <button className="btn-primary" style={{ marginBottom: 16, maxWidth: 280 }} onClick={() => setShowForm((s) => !s)}>
        {showForm ? 'Cancel' : '+ Schedule a New Ride'}
      </button>

      {showForm && (
        <form onSubmit={handleCreate} className="card" style={{ marginBottom: 16 }}>
          <LocationSearchInput label="Pickup" value={pickup} onSelect={setPickup} placeholder="Search pickup..." />
          <LocationSearchInput label="Destination" value={destination} onSelect={setDestination} placeholder="Search destination..." />

          <div className="field-group">
            <label className="label">Vehicle Type</label>
            <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
              {VEHICLE_TYPES.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ flex: 1 }}>
              <label className="label">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div style={{ flex: 1 }}>
              <TimePicker value={time} onChange={setTime} label="Time" />
            </div>
          </div>

          {error && <p className="error-text">{error}</p>}

          <button type="submit" className="btn-primary" disabled={!pickup || !destination || !date || !time || submitting}>
            {submitting ? t('common.loading') : 'Schedule Ride'}
          </button>
          {(!pickup || !destination) && (
            <p className="field-hint muted" style={{ textAlign: 'center', marginTop: 8 }}>
              Select both a pickup and a destination from the search suggestions to enable scheduling.
            </p>
          )}
        </form>
      )}

      {!loading && scheduled.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No scheduled rides.</p>}
      {scheduled.map((s) => (
        <div key={s.scheduled_id} className="card" style={{ marginBottom: 10 }}>
          <p style={{ fontSize: 13, marginBottom: 4 }}>{s.pickupAddress} &rarr; {s.destAddress}</p>
          <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginBottom: 8 }}>
            {s.scheduled_date} at {formatTime12h(s.scheduled_time)} &middot; {s.status}
          </div>
          {s.status === 'PENDING' && (
            <button
              className="btn-secondary"
              style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
              onClick={() => handleCancel(s.scheduled_id)}
            >
              Cancel
            </button>
          )}
        </div>
      ))}
    </SidebarLayout>
  );
}