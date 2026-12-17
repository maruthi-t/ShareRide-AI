// frontend/src/components/admin/DriverVerificationPanel.jsx
// The real replacement for every manual "UPDATE drivers SET verification_status..."
// SQL edit we did throughout this build. Covers: verification summary
// dashboard, status tabs (Pending/Under Review/Verified/Rejected/
// Suspended), per-document review, Vehicle Verification, checklist-
// based rejection reasons, suspend/reactivate, and document expiry
// monitoring.

import { useState, useEffect } from 'react';
import {
  listDrivers, getVerificationSummary, getDriverDetails, reviewDocument,
  updateDriverVerification, suspendDriver, reactivateDriver, reviewVehicle,
  listExpiringDocuments, scanExpiringDocuments,
} from '../../services/adminService.js';

// Uploaded document images are served from the Node backend, not the
// frontend dev server - strip "/api" off the base URL to get the root.
const FILE_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace('/api', '');

const STATUS_TABS = [
  { key: 'PENDING_REVIEW', label: 'Pending', icon: '🟡' },
  { key: 'VERIFIED', label: 'Verified', icon: '🟢' },
  { key: 'REJECTED', label: 'Rejected', icon: '🔴' },
  { key: 'SUSPENDED', label: 'Suspended', icon: '⚫' },
];

// Predefined rejection reasons, matching the admin spec's checklist
// (plus a free-text "Other" for anything not covered).
const REJECT_REASON_OPTIONS = [
  'Invalid Driving Licence',
  'Expired Insurance',
  'Invalid RC',
  'Document mismatch',
  'Poor-quality document',
  'Vehicle does not meet requirements',
];

function StatusPill({ status }) {
  const colors = {
    PENDING: 'var(--paper-dim)',
    UNDER_REVIEW: 'var(--signal-yellow)',
    VERIFIED: 'var(--transit-mint)',
    REJECTED: '#E5484D',
    SUSPENDED: '#8b8b93',
  };
  return <span style={{ fontSize: 11, fontWeight: 600, color: colors[status] || 'var(--paper-dim)' }}>{status}</span>;
}

// Reusable checkbox + "Other" comment reason picker, used for both
// driver rejection and vehicle rejection.
function ReasonPicker({ checked, onToggle, comment, onCommentChange }) {
  const allOptions = [...REJECT_REASON_OPTIONS, 'Other'];
  return (
    <div style={{ marginBottom: 8 }}>
      {allOptions.map((opt) => (
        <label
          key={opt}
          style={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'flex-start',
            alignItems: 'center',
            width: '100%',
            padding: '5px 0',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={checked.includes(opt)}
            onChange={() => onToggle(opt)}
            style={{
              flex: '0 0 auto',
              width: 15,
              height: 15,
              margin: 0,
              marginRight: 8,
              accentColor: 'var(--transit-mint)',
            }}
          />
          <span style={{ fontSize: 12.5, textAlign: 'left', lineHeight: 1.3 }}>{opt}</span>
        </label>
      ))}
      <input
        type="text"
        placeholder="Additional comment"
        value={comment}
        onChange={(e) => onCommentChange(e.target.value)}
        style={{ marginTop: 6 }}
      />
    </div>
  );
}

function buildReasonString(checked, comment) {
  const parts = checked.filter((c) => c !== 'Other');
  if (checked.includes('Other') && comment.trim()) parts.push(comment.trim());
  else if (comment.trim()) parts.push(comment.trim());
  return parts.join('; ') || 'Not specified';
}

export default function DriverVerificationPanel() {
  const [summary, setSummary] = useState(null);
  const [activeTab, setActiveTab] = useState('PENDING_REVIEW');
  const [drivers, setDrivers] = useState([]);
  const [selectedDriverId, setSelectedDriverId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [expiringDocs, setExpiringDocs] = useState([]);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanMessage, setScanMessage] = useState('');

  const [rejectChecked, setRejectChecked] = useState([]);
  const [rejectComment, setRejectComment] = useState('');
  const [suspendChecked, setSuspendChecked] = useState([]);
  const [suspendComment, setSuspendComment] = useState('');
  const [vehicleRejectChecked, setVehicleRejectChecked] = useState({});
  const [vehicleRejectComment, setVehicleRejectComment] = useState({});

  async function loadSummary() {
    try {
      setSummary(await getVerificationSummary());
    } catch {
      setSummary(null);
    }
  }

  async function loadList(tab) {
    setLoading(true);
    try {
      const statusParam = tab === 'PENDING_REVIEW' ? undefined : tab;
      setDrivers(await listDrivers(statusParam));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSummary();
    listExpiringDocuments().then(setExpiringDocs).catch(() => {});
  }, []);

  useEffect(() => {
    loadList(activeTab);
  }, [activeTab]);

  async function openDriver(driverId) {
    setSelectedDriverId(driverId);
    setDetail(null);
    setRejectChecked([]);
    setRejectComment('');
    setSuspendChecked([]);
    setSuspendComment('');
    setVehicleRejectChecked({});
    setVehicleRejectComment({});
    setDetail(await getDriverDetails(driverId));
  }

  function closeDetail() {
    setSelectedDriverId(null);
    setDetail(null);
  }

  async function refreshAfterAction() {
    await Promise.all([loadSummary(), loadList(activeTab)]);
  }

  async function handleScanExpiring() {
    setScanLoading(true);
    setScanMessage('');
    try {
      const res = await scanExpiringDocuments();
      setScanMessage(
        res.notified > 0
          ? `Notified admins about ${res.notified} expiring document(s).`
          : 'No documents expiring within 7 days.'
      );
    } catch {
      setScanMessage('Could not run the scan - try again.');
    } finally {
      setScanLoading(false);
    }
  }

  async function handleReviewDoc(documentId, status) {
    setActionLoading(true);
    try {
      await reviewDocument(documentId, status);
      setDetail(await getDriverDetails(selectedDriverId));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleVerify(status) {
    setActionLoading(true);
    try {
      const reason = status === 'REJECTED' ? buildReasonString(rejectChecked, rejectComment) : undefined;
      await updateDriverVerification(selectedDriverId, status, reason);
      closeDetail();
      await refreshAfterAction();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSuspend() {
    setActionLoading(true);
    try {
      await suspendDriver(selectedDriverId, buildReasonString(suspendChecked, suspendComment));
      closeDetail();
      await refreshAfterAction();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReactivate() {
    setActionLoading(true);
    try {
      await reactivateDriver(selectedDriverId);
      closeDetail();
      await refreshAfterAction();
    } finally {
      setActionLoading(false);
    }
  }

  function toggleVehicleReason(vehicleId, opt) {
    setVehicleRejectChecked((prev) => {
      const current = prev[vehicleId] || [];
      const next = current.includes(opt) ? current.filter((c) => c !== opt) : [...current, opt];
      return { ...prev, [vehicleId]: next };
    });
  }

  async function handleReviewVehicle(vehicleId, status) {
    setActionLoading(true);
    try {
      const reason = status === 'REJECTED'
        ? buildReasonString(vehicleRejectChecked[vehicleId] || [], vehicleRejectComment[vehicleId] || '')
        : undefined;
      await reviewVehicle(vehicleId, status, reason);
      setDetail(await getDriverDetails(selectedDriverId));
    } finally {
      setActionLoading(false);
    }
  }

  const SUMMARY_CARDS = summary ? [
    { icon: '👥', label: 'Total Drivers', value: summary.total },
    { icon: '🟡', label: 'Pending', value: summary.pending + summary.underReview },
    { icon: '🟢', label: 'Verified', value: summary.verified },
    { icon: '🔴', label: 'Rejected', value: summary.rejected },
    { icon: '⚫', label: 'Suspended', value: summary.suspended },
  ] : [];

  // ------------------------------------------------------------------
  // Detail (single driver) view
  // ------------------------------------------------------------------
  if (selectedDriverId && detail) {
    const { driver, documents, vehicles } = detail;

    const hasDocuments = documents.length > 0;
    const allApproved = hasDocuments && documents.every((d) => d.status === 'APPROVED');
    const canVerify = allApproved && ['PENDING', 'UNDER_REVIEW'].includes(driver.verification_status);
    const canReject = ['PENDING', 'UNDER_REVIEW'].includes(driver.verification_status);
    const canSuspend = driver.verification_status === 'VERIFIED';
    const canReactivate = driver.verification_status === 'SUSPENDED';

    return (
      <div>
        <button
          className="btn-secondary"
          style={{ marginBottom: 12, fontSize: 12, width: 'auto', padding: '6px 10px' }}
          onClick={closeDetail}
        >
          &larr; Back to list
        </button>

        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700 }}>{driver.full_name}</div>
              <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>{driver.email} &middot; {driver.phone}</div>
              <div style={{ fontSize: 12, color: 'var(--paper-dim)', marginTop: 4 }}>Licence: {driver.license_number}</div>
              {driver.license_expiry && (
                <div style={{ fontSize: 12, color: 'var(--paper-dim)' }}>Licence expiry: {new Date(driver.license_expiry).toLocaleDateString()}</div>
              )}
            </div>
            <StatusPill status={driver.verification_status} />
          </div>
          {driver.verification_status === 'REJECTED' && driver.rejection_reason && (
            <div style={{ fontSize: 12, color: '#E5484D', marginTop: 10 }}>Rejection reason: {driver.rejection_reason}</div>
          )}
          {driver.verification_status === 'SUSPENDED' && driver.suspension_reason && (
            <div style={{ fontSize: 12, color: '#E5484D', marginTop: 10 }}>Suspension reason: {driver.suspension_reason}</div>
          )}
          {driver.appeal_message && (
            <div style={{ fontSize: 12, color: 'var(--transit-mint)', marginTop: 10 }}>
              📝 Appeal ({driver.appealed_at ? new Date(driver.appealed_at).toLocaleDateString() : ''}): {driver.appeal_message}
            </div>
          )}
        </div>

        {/* ---- Document Verification ---- */}
        <div className="label">Documents</div>
        {documents.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No documents uploaded yet.</p>}
        {documents.map((doc) => (
          <div key={doc.document_id} className="card" style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 13 }}>{doc.document_type}</span>
              <span style={{
                fontSize: 11,
                color: doc.status === 'APPROVED' ? 'var(--transit-mint)' : doc.status === 'REJECTED' ? '#E5484D' : 'var(--paper-dim)',
              }}>
                {doc.status}
              </span>
            </div>
            {doc.expiry_date && (
              <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginBottom: 8 }}>
                Expires: {new Date(doc.expiry_date).toLocaleDateString()}
              </div>
            )}
            <a
              href={`${FILE_BASE_URL}${doc.file_path}`}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: 12, color: 'var(--transit-mint)', display: 'block', marginBottom: 8 }}
            >
              View file &rarr;
            </a>
            {doc.status === 'PENDING' && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn-primary"
                  style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                  onClick={() => handleReviewDoc(doc.document_id, 'APPROVED')}
                  disabled={actionLoading}
                >
                  Approve
                </button>
                <button
                  className="btn-secondary"
                  style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                  onClick={() => handleReviewDoc(doc.document_id, 'REJECTED')}
                  disabled={actionLoading}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}

        {/* ---- Vehicle Verification ---- */}
        <div className="label" style={{ marginTop: 18 }}>Vehicle Verification</div>
        {(!vehicles || vehicles.length === 0) && (
          <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No vehicle on file yet.</p>
        )}
        {vehicles && vehicles.map((v) => (
          <div key={v.vehicle_id} className="card" style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 13 }}>{v.vehicle_type} &middot; {v.vehicle_model}</span>
              <span style={{
                fontSize: 11,
                color: v.verification_status === 'VERIFIED' ? 'var(--transit-mint)' : v.verification_status === 'REJECTED' ? '#E5484D' : 'var(--paper-dim)',
              }}>
                {v.verification_status || 'PENDING'}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--paper-dim)', marginBottom: 8 }}>
              No. {v.vehicle_number} &middot; {v.seat_capacity} seats
            </div>
            {v.rejection_reason && (
              <div style={{ fontSize: 11.5, color: '#E5484D', marginBottom: 8 }}>Reason: {v.rejection_reason}</div>
            )}
            {(v.verification_status || 'PENDING') === 'PENDING' && (
              <>
                <ReasonPicker
                  checked={vehicleRejectChecked[v.vehicle_id] || []}
                  onToggle={(opt) => toggleVehicleReason(v.vehicle_id, opt)}
                  comment={vehicleRejectComment[v.vehicle_id] || ''}
                  onCommentChange={(val) => setVehicleRejectComment((prev) => ({ ...prev, [v.vehicle_id]: val }))}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn-primary"
                    style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                    onClick={() => handleReviewVehicle(v.vehicle_id, 'VERIFIED')}
                    disabled={actionLoading}
                  >
                    Verify Vehicle
                  </button>
                  <button
                    className="btn-secondary"
                    style={{ fontSize: 11, padding: '6px 10px', width: 'auto' }}
                    onClick={() => handleReviewVehicle(v.vehicle_id, 'REJECTED')}
                    disabled={actionLoading}
                  >
                    Reject Vehicle
                  </button>
                </div>
              </>
            )}
          </div>
        ))}

        {/* ---- Final Decision ---- */}
        {(canVerify || canReject) && (
          <>
            <div className="label" style={{ marginTop: 16 }}>Final Decision</div>
            <ReasonPicker
              checked={rejectChecked}
              onToggle={(opt) => setRejectChecked((prev) => prev.includes(opt) ? prev.filter((c) => c !== opt) : [...prev, opt])}
              comment={rejectComment}
              onCommentChange={setRejectComment}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn-primary"
                style={{ flex: 1 }}
                onClick={() => handleVerify('VERIFIED')}
                disabled={actionLoading || !canVerify}
                title={!canVerify ? 'All documents must be approved before verifying this driver' : undefined}
              >
                Verify Driver
              </button>
              <button
                className="btn-secondary"
                style={{ flex: 1 }}
                onClick={() => handleVerify('REJECTED')}
                disabled={actionLoading || !canReject}
              >
                Reject Driver
              </button>
            </div>
            {!hasDocuments && (
              <p style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 8 }}>
                No documents uploaded yet — nothing to approve or reject.
              </p>
            )}
            {hasDocuments && !allApproved && canReject && (
              <p style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 8 }}>
                Approve every document above to enable "Verify Driver".
              </p>
            )}
          </>
        )}

        {/* ---- Suspend / Reactivate ---- */}
        {canSuspend && (
          <>
            <div className="label" style={{ marginTop: 16 }}>Suspend Driver</div>
            <ReasonPicker
              checked={suspendChecked}
              onToggle={(opt) => setSuspendChecked((prev) => prev.includes(opt) ? prev.filter((c) => c !== opt) : [...prev, opt])}
              comment={suspendComment}
              onCommentChange={setSuspendComment}
            />
            <button className="btn-secondary" style={{ width: '100%' }} onClick={handleSuspend} disabled={actionLoading}>
              Suspend Driver
            </button>
          </>
        )}
        {canReactivate && (
          <>
            <div className="label" style={{ marginTop: 16 }}>Reactivate Driver</div>
            <button className="btn-primary" style={{ width: '100%' }} onClick={handleReactivate} disabled={actionLoading}>
              Reactivate Driver
            </button>
          </>
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // List view
  // ------------------------------------------------------------------
  return (
    <div>
      {/* ---- Verification Dashboard summary cards ---- */}
      {summary && (
        <div className="stats-strip" style={{ gridTemplateColumns: 'repeat(5, 1fr)', paddingBottom: 20 }}>
          {SUMMARY_CARDS.map((c) => (
            <div key={c.label} className="stat-card">
              <div className="stat-icon">{c.icon}</div>
              <div className="stat-value">{c.value}</div>
              <div className="stat-label">{c.label}</div>
            </div>
          ))}
        </div>
      )}

      {expiringDocs.length > 0 && (
        <div className="card" style={{ marginBottom: 14, borderColor: '#E5484D' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div className="label" style={{ marginBottom: 0 }}>⚠️ Documents Expiring Soon</div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: 11, padding: '5px 10px', width: 'auto' }}
              onClick={handleScanExpiring}
              disabled={scanLoading}
            >
              {scanLoading ? 'Scanning...' : '🔔 Notify admins'}
            </button>
          </div>
          {scanMessage && <div style={{ fontSize: 11, color: 'var(--transit-mint)', marginBottom: 8 }}>{scanMessage}</div>}
          {Object.entries(
            expiringDocs.reduce((acc, d) => {
              acc[d.document_type] = (acc[d.document_type] || 0) + 1;
              return acc;
            }, {})
          ).map(([type, count]) => (
            <div key={type} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '4px 0' }}>
              <span>{type}</span>
              <span style={{ color: '#E5484D', fontWeight: 600 }}>{count} driver{count > 1 ? 's' : ''}</span>
            </div>
          ))}
          <div style={{ marginTop: 10 }}>
            {expiringDocs.slice(0, 5).map((d) => (
              <div key={d.document_id} style={{ fontSize: 11.5, color: 'var(--paper-dim)', padding: '3px 0' }}>
                {d.driverName} &middot; {d.document_type} &middot; {d.expired ? 'expired' : `${d.daysLeft}d left`} ({new Date(d.expiry_date).toLocaleDateString()})
              </div>
            ))}
            {expiringDocs.length > 5 && (
              <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 4 }}>
                +{expiringDocs.length - 5} more
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---- Status tabs (Pending / Verified / Rejected / Suspended) ---- */}
      <div className="admin-tab-row">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            className={`admin-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>Loading...</p>}
      {!loading && drivers.length === 0 && <p style={{ fontSize: 13, color: 'var(--paper-dim)' }}>No drivers in this category.</p>}
      {!loading && drivers.map((d) => (
        <div
          key={d.driver_id}
          className="card"
          style={{ marginBottom: 10, cursor: 'pointer' }}
          onClick={() => openDriver(d.driver_id)}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{d.full_name}</div>
              <div style={{ fontSize: 11, color: 'var(--paper-dim)' }}>{d.email}</div>
            </div>
            <StatusPill status={d.verification_status} />
          </div>
        </div>
      ))}
    </div>
  );
}