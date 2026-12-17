// frontend/src/components/SharedTripCard.jsx
//
// What the DRIVER sees for a shared ride: ONE card for the whole trip with
// every passenger's name, phone, pickup, drop and own fare, the pickup/drop
// order, and the total fare. Accept applies to the whole trip.
//
// Exports:
//   default SharedTripCard - the offer card in "Available Ride Requests"
//   TripStops              - passenger list + stop order, reused on the active ride

function money(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

const AVATAR_COLORS = ['var(--signal-yellow)', 'var(--transit-mint)'];

export function TripStops({ ride, showFare = true }) {
  const passengers = ride.passengers || [];
  const stops = ride.stopOrder || [];
  return (
    <div style={{ marginBottom: 12 }}>
      {passengers.map((p, i) => (
        <div key={p.passengerId} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12, marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 34, height: 34, borderRadius: '50%', background: AVATAR_COLORS[i % 2],
                color: i % 2 === 0 ? 'var(--ink)' : '#fff', fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {p.label}
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Passenger {p.label} — {p.name}</div>
                <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>📞 {p.phone}</div>
              </div>
            </div>
            {showFare && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 10.5, color: 'var(--paper-dim)' }}>Fare</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{money(p.fare)}</div>
              </div>
            )}
          </div>
          <div style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.6 }}>
            <div>📍 <span style={{ color: 'var(--paper-dim)' }}>Pickup:</span> {p.pickupAddress}</div>
            <div>🏁 <span style={{ color: 'var(--paper-dim)' }}>Drop:</span> {p.destAddress}</div>
          </div>
        </div>
      ))}

      {stops.length > 0 && (
        <div style={{ background: 'var(--navy-900)', borderRadius: 10, padding: '10px 12px', fontSize: 12.5 }}>
          <div style={{ color: 'var(--paper-dim)', marginBottom: 6 }}>Pickup order</div>
          <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            {stops.map((s, i) => (
              <li key={i}>
                <strong>{s.type === 'PICKUP' ? 'Pick up' : 'Drop'} {s.label}</strong> ({s.name}) — {s.address}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

export default function SharedTripCard({ ride, onAccept, onReject, disabled }) {
  const passengers = ride.passengers || [];
  return (
    <div className="card" style={{ marginBottom: 12, borderColor: 'var(--signal-yellow)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            background: 'rgba(255,201,60,0.15)', color: 'var(--signal-yellow)',
            fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, letterSpacing: '0.04em',
          }}>
            SHARED TRIP
          </span>
          <span style={{ fontSize: 12.5, color: 'var(--paper-dim)' }}>
            {passengers.length} passengers{ride.distance_km ? ` · ${ride.distance_km} km` : ''}
          </span>
        </div>
      </div>

      <TripStops ride={ride} />

      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        borderTop: '1px solid var(--line)', paddingTop: 12, marginBottom: 12,
      }}>
        <span style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Total fare</span>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 24, color: 'var(--signal-yellow)' }}>
          {money(ride.totalFare)}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button type="button" className="btn-primary" style={{ flex: 1 }} disabled={disabled} onClick={() => onAccept(ride.ride_id)}>
          Accept Trip
        </button>
        <button type="button" className="btn-secondary" style={{ flex: 1 }} disabled={disabled} onClick={() => onReject(ride.ride_id)}>
          Reject
        </button>
      </div>
    </div>
  );
}