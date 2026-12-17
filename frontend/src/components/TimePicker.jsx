// frontend/src/components/TimePicker.jsx
// A native <input type="time"> displays in whatever 12h/24h format the
// OS locale dictates - on many Windows setups that's 24-hour with no
// AM/PM shown at all. This component always shows an explicit AM/PM
// selector regardless of system settings, while still producing the
// same "HH:MM" (24-hour) string the rest of the app expects.

import { useMemo } from 'react';

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

function to24Hour(hour12, minute, period) {
  let h = hour12 % 12;
  if (period === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function from24Hour(value) {
  if (!value) return { hour12: 9, minute: 0, period: 'AM' };
  const [hStr, mStr] = value.split(':');
  const h24 = parseInt(hStr, 10);
  const minute = parseInt(mStr, 10);
  const period = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

export default function TimePicker({ value, onChange, label }) {
  const { hour12, minute, period } = useMemo(() => from24Hour(value), [value]);

  function update(next) {
    onChange(to24Hour(next.hour12 ?? hour12, next.minute ?? minute, next.period ?? period));
  }

  return (
    <div className="field-group">
      {label && <label className="label">{label}</label>}
      <div style={{ display: 'flex', gap: 6 }}>
        <select value={hour12} onChange={(e) => update({ hour12: parseInt(e.target.value, 10) })} style={{ flex: 1 }}>
          {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
        <select value={minute} onChange={(e) => update({ minute: parseInt(e.target.value, 10) })} style={{ flex: 1 }}>
          {MINUTES.map((m) => <option key={m} value={m}>{String(m).padStart(2, '0')}</option>)}
        </select>
        <select value={period} onChange={(e) => update({ period: e.target.value })} style={{ flex: 1 }}>
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
}