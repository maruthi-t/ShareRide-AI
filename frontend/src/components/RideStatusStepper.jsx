// frontend/src/components/RideStatusStepper.jsx
// Visual 5-stage progress indicator for an active ride, replacing a
// single button whose label just changed text at each stage.

const STAGES = [
  { key: 'DRIVER_ASSIGNED', label: 'Assigned', icon: '📋' },
  { key: 'DRIVER_ARRIVING', label: 'Heading to Pickup', icon: '🚗' },
  { key: 'DRIVER_ARRIVED', label: 'Arrived', icon: '📍' },
  { key: 'RIDE_STARTED', label: 'In Progress', icon: '🛣️' },
  { key: 'RIDE_COMPLETED', label: 'Completed', icon: '✅' },
];

export default function RideStatusStepper({ status }) {
  const currentIndex = STAGES.findIndex((s) => s.key === status);

  return (
    <div className="ride-stepper">
      {STAGES.map((stage, i) => {
        const done = i < currentIndex;
        const current = i === currentIndex;
        return (
          <div key={stage.key} className={`ride-step ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
            <div className="ride-step-connector" />
            <div className="ride-step-dot">{done ? '✓' : stage.icon}</div>
            <div className="ride-step-label">{stage.label}</div>
          </div>
        );
      })}
    </div>
  );
}