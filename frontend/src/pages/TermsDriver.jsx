// frontend/src/pages/TermsDriver.jsx
// Standalone, public legal page. Static content - no backend call needed.

import { Link } from 'react-router-dom';
import BackButton from '../components/BackButton.jsx';

const SECTIONS = [
  { id: 'acceptance', label: 'Acceptance' },
  { id: 'eligibility', label: 'Eligibility & Verification' },
  { id: 'documents', label: 'Required Documents' },
  { id: 'vehicle', label: 'Vehicle Standards' },
  { id: 'rides', label: 'Accepting & Completing Rides' },
  { id: 'earnings', label: 'Fares & Earnings' },
  { id: 'conduct', label: 'Driver Conduct' },
  { id: 'safety', label: 'Safety & SOS' },
  { id: 'liability', label: 'Liability & Insurance' },
  { id: 'account', label: 'Suspension & Termination' },
  { id: 'changes', label: 'Changes to These Terms' },
];

export default function TermsDriver() {
  return (
    <div className="app-shell" style={{ maxWidth: 680 }}>
      <BackButton fallback="/" />

      <div className="legal-page-header">
        <span className="legal-badge">🚗 For Drivers</span>
        <h1>Driver Terms &amp; Conditions</h1>
        <p>Last updated: August 2026 — applies to every driver account on ShareRide-AI.</p>
      </div>

      <div className="legal-toc">
        {SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}
      </div>

      <div className="legal-section" id="acceptance">
        <h2><span className="num">01</span>Acceptance of Terms</h2>
        <p>By registering as a driver on ShareRide-AI, you agree to be bound by these Terms
        &amp; Conditions. Passengers are governed by a separate set of terms — see the
        Passenger Terms &amp; Conditions.</p>
      </div>

      <div className="legal-section" id="eligibility">
        <h2><span className="num">02</span>Eligibility &amp; Verification</h2>
        <ul>
          <li>You must hold a valid driving licence for the vehicle category you register, and be legally permitted to drive for hire in your jurisdiction where applicable.</li>
          <li>Your account remains in <strong>Under Review</strong> status until an administrator verifies your submitted documents — you cannot accept ride requests until your status is <strong>Verified</strong>.</li>
          <li>Providing false or altered documents is grounds for immediate account rejection or termination.</li>
        </ul>
      </div>

      <div className="legal-section" id="documents">
        <h2><span className="num">03</span>Required Documents</h2>
        <p>The following documents must be uploaded and approved before verification:</p>
        <ul>
          <li>Driving Licence</li>
          <li>Vehicle Registration Certificate (RC Book)</li>
          <li>Valid Vehicle Insurance</li>
          <li>Government-issued ID Proof</li>
          <li>A clear photo of yourself</li>
        </ul>
        <p>Documents that expire (e.g. licence, insurance) must be re-uploaded before their
        expiry date to keep your account in good standing.</p>
      </div>

      <div className="legal-section" id="vehicle">
        <h2><span className="num">04</span>Vehicle Standards</h2>
        <p>Your registered vehicle must match the details submitted at registration (type,
        model, number, seat capacity), be roadworthy, and comply with local safety and
        emissions regulations. Any change of vehicle must be updated on your account before
        you continue accepting rides in it.</p>
      </div>

      <div className="legal-section" id="rides">
        <h2><span className="num">05</span>Accepting &amp; Completing Rides</h2>
        <ul>
          <li>Ride requests are offered based on your location, vehicle type, and available seats — accepting a request is at your discretion, subject to platform fair-use rules.</li>
          <li>Once accepted, update the ride status promptly at each stage (heading to pickup, arrived, started, completed) so passengers have accurate information.</li>
          <li>Do not exceed your vehicle's registered seat capacity.</li>
        </ul>
      </div>

      <div className="legal-section" id="earnings">
        <h2><span className="num">06</span>Fares &amp; Earnings</h2>
        <p>Fares are calculated automatically based on distance, time, vehicle type, and
        current pricing rules, and are shown to the passenger before booking. Any platform
        commission, payout schedule, or payment method will be disclosed in your driver
        dashboard before it applies to your account.</p>
      </div>

      <div className="legal-section" id="conduct">
        <h2><span className="num">07</span>Driver Conduct</h2>
        <ul>
          <li>Treat every passenger with respect. Harassment, discrimination, or unsafe driving is grounds for immediate suspension.</li>
          <li>Do not request payment outside the app for a ride booked through the platform.</li>
          <li>Report passenger misconduct through Report an Issue — reports are reviewed by our support team.</li>
        </ul>
      </div>

      <div className="legal-section" id="safety">
        <h2><span className="num">08</span>Safety &amp; SOS</h2>
        <p>The in-app SOS feature notifies your saved emergency contacts by email with your
        location — it does <strong>not</strong> contact police or ambulance services directly.
        In a genuine emergency, always contact local emergency services first. See our{' '}
        <Link to="/insurance-safety" style={{ color: 'var(--transit-mint)' }}>Insurance &amp; Safety page</Link>{' '}
        for what is and isn't currently covered.</p>
      </div>

      <div className="legal-section" id="liability">
        <h2><span className="num">09</span>Liability &amp; Insurance</h2>
        <p>You are responsible for maintaining valid vehicle insurance at all times while
        driving for ShareRide-AI. The platform does not currently provide its own
        supplementary insurance coverage for drivers — see the{' '}
        <Link to="/insurance-safety" style={{ color: 'var(--transit-mint)' }}>Insurance &amp; Safety page</Link>{' '}
        for the current coverage status. To the fullest extent permitted by law,
        ShareRide-AI is not liable for accidents, fines, or losses arising from your
        operation of your vehicle.</p>
      </div>

      <div className="legal-section" id="account">
        <h2><span className="num">10</span>Suspension &amp; Termination</h2>
        <p>We may suspend or terminate a driver account for expired/invalid documents,
        repeated passenger complaints, fraudulent activity, or any conduct that poses a
        safety risk. You may deactivate your account at any time by contacting support.</p>
      </div>

      <div className="legal-section" id="changes">
        <h2><span className="num">11</span>Changes to These Terms</h2>
        <p>We may update these terms from time to time. Continued use of the app after an
        update constitutes acceptance of the revised terms.</p>
      </div>

      <div className="legal-footnote">
        This document is a general terms template for the ShareRide-AI platform and has not
        been reviewed by a lawyer. Before relying on it for a live, commercial service,
        have it reviewed by a qualified legal professional in your jurisdiction.
      </div>
    </div>
  );
}
