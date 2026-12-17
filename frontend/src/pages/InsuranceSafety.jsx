// frontend/src/pages/InsuranceSafety.jsx
// Displays the honest, clearly-labeled informational content from
// backend Step 17 - explicitly states what is NOT actually provided,
// but presented as a real policy-overview document rather than a
// single blunt disclaimer.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getInsuranceSafetyInfo } from '../services/infoService.js';
import BackButton from '../components/BackButton.jsx';

export default function InsuranceSafety() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getInsuranceSafetyInfo().then(setInfo).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="app-shell">Loading...</div>;
  if (!info) return null;

  return (
    <div className="app-shell" style={{ maxWidth: 640 }}>
      <BackButton fallback="/" />

      <div className="legal-page-header">
        <span className="legal-badge">🛡️ Insurance &amp; Safety</span>
        <h1>Coverage &amp; Safety Policy</h1>
        <p>{info.overview}</p>
      </div>

      <div className="legal-section" id="policy-overview">
        <h2><span className="num">01</span>Policy Overview</h2>
        <p style={{ marginBottom: 4 }}>
          Coverage status for this platform:
          <span className="policy-status-chip" style={{ marginLeft: 8 }}>
            {info.policyOverview?.status || 'Not yet active'}
          </span>
        </p>
        <p>The tiers below describe what a fully-insured rollout of ShareRide-AI would include.</p>
        <div className="policy-tier-grid">
          {(info.policyOverview?.plannedTiers || []).map((tier, i) => (
            <div className="policy-tier-card" key={i}>
              <h4>{tier.name}</h4>
              <div className="who">{tier.coversWho}</div>
              <p>{tier.summary}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="legal-section" id="per-vehicle-type">
        <h2><span className="num">02</span>Coverage by Vehicle Type (Illustrative)</h2>
        <p style={{ marginBottom: 8, color: '#FF6B6F' }}>{info.perVehicleType?.disclaimer}</p>
        <div className="policy-tier-grid">
          {(info.perVehicleType?.types || []).map((v, i) => (
            <div className="policy-tier-card" key={i}>
              <h4>{v.label}</h4>
              <p>{v.typicalFocus}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="legal-section" id="insurance">
        <h2><span className="num">03</span>Insurance Disclaimer</h2>
        <p style={{ marginBottom: 8 }}>{info.insurance.disclaimer}</p>
        <p style={{ marginBottom: 4, color: 'var(--paper)' }}>What full coverage would include:</p>
        <ul>
          {info.insurance.whatARealServiceWouldInclude.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </div>

      <div className="legal-section" id="accident-reporting">
        <h2><span className="num">04</span>Accident Reporting</h2>
        <p style={{ marginBottom: 8 }}>{info.accidentReporting.howItWorksHere}</p>
        <p style={{ color: '#FF6B6F' }}>{info.accidentReporting.disclaimer}</p>
        <Link to="/report-issue" className="btn-primary" style={{ display: 'inline-block', textAlign: 'center', marginTop: 12, width: 'auto', padding: '10px 20px' }}>
          Report an Issue
        </Link>
      </div>

      <div className="legal-section" id="documents">
        <h2><span className="num">05</span>Required Documents (Real Service)</h2>
        <ul>
          {info.requiredDocumentsForRealService.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </div>

      <div className="legal-section" id="claims">
        <h2><span className="num">06</span>Claim Process</h2>
        {info.claimProcessInformational.map((item, i) => (
          <p key={i} style={{ marginBottom: 4 }}>{item}</p>
        ))}
      </div>

      <div className="legal-section" id="support">
        <h2><span className="num">07</span>Support</h2>
        <p style={{ marginBottom: 6 }}>{info.support.inAppSupport}</p>
        <p>{info.support.disclaimer}</p>
      </div>

      <div className="legal-footnote">
        This page is informational and does not constitute an insurance policy or
        contract. For the full terms governing your use of ShareRide-AI, see the{' '}
        <Link to="/terms/passenger" style={{ color: 'var(--signal-yellow)' }}>Passenger Terms &amp; Conditions</Link>
        {' '}or the{' '}
        <Link to="/terms/driver" style={{ color: 'var(--signal-yellow)' }}>Driver Terms &amp; Conditions</Link>,
        whichever applies to your account.
      </div>
    </div>
  );
}