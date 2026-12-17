// frontend/src/components/DocumentUpload.jsx
// Checklist of the 5 required driver documents. Each row shows its
// own status and an Upload/Replace control - re-uploading a type
// replaces the existing document rather than creating a duplicate
// (enforced by the backend's upsert-by-type logic).

import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { uploadDocument } from '../services/driverService.js';

const DOC_TYPES = [
  { value: 'LICENSE', labelKey: 'driver.doc_licence', hasExpiry: true },
  { value: 'RC_BOOK', labelKey: 'driver.doc_rc_book', hasExpiry: false },
  { value: 'INSURANCE', labelKey: 'driver.doc_insurance', hasExpiry: true },
  { value: 'ID_PROOF', labelKey: 'driver.doc_id_proof', hasExpiry: false },
  { value: 'PHOTO', labelKey: 'driver.doc_photo', hasExpiry: false },
];

const STATUS_STYLE = {
  APPROVED: { color: 'var(--transit-mint)', labelKey: 'driver.doc_status_approved' },
  REJECTED: { color: '#E5484D', labelKey: 'driver.doc_status_rejected' },
  PENDING: { color: 'var(--signal-yellow)', labelKey: 'driver.doc_status_pending' },
};

function DocumentRow({ docType, existingDoc, onUploaded }) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [expiryDate, setExpiryDate] = useState(existingDoc?.expiry_date ? existingDoc.expiry_date.slice(0, 10) : '');

  async function handleFileChosen(e) {
    const file = e.target.files[0];
    e.target.value = ''; // allow choosing the same file again later
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      await uploadDocument(docType.value, file, docType.hasExpiry ? expiryDate : undefined);
      onUploaded?.();
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  const status = existingDoc ? STATUS_STYLE[existingDoc.status] : null;

  return (
    <div className="card" style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{t(docType.labelKey)}</div>
          {existingDoc ? (
            <div style={{ fontSize: 11, color: status.color, marginTop: 2 }}>{t(status.labelKey)}</div>
          ) : (
            <div style={{ fontSize: 11, color: 'var(--paper-dim)', marginTop: 2 }}>{t('driver.not_uploaded')}</div>
          )}
          {existingDoc?.expiry_date && (
            <div style={{ fontSize: 11, marginTop: 2, color: existingDoc.expired ? '#E5484D' : existingDoc.expiringSoon ? 'var(--signal-yellow)' : 'var(--paper-dim)' }}>
              {existingDoc.expired ? '⚠️ Expired' : existingDoc.expiringSoon ? '⚠️ Expiring soon' : 'Valid until'} {new Date(existingDoc.expiry_date).toLocaleDateString()}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {docType.hasExpiry && (
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              title="Expiry date"
              style={{ fontSize: 11, padding: '6px 8px' }}
            />
          )}
          {existingDoc && (
            <a
              href={`${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace('/api', '')}${existingDoc.file_path}`}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: 11, color: 'var(--transit-mint)' }}
            >
              {t('driver.view')}
            </a>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            style={{ display: 'none' }}
            onChange={handleFileChosen}
          />
          <button
            type="button"
            className={existingDoc ? 'btn-secondary' : 'btn-primary'}
            style={{ width: 'auto', padding: '7px 12px', fontSize: 11.5 }}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? t('driver.uploading') : existingDoc ? t('driver.replace') : t('driver.upload')}
          </button>
        </div>
      </div>
      {error && <p className="error-text" style={{ marginTop: 8 }}>{error}</p>}
    </div>
  );
}

export default function DocumentUpload({ documents, onUploaded }) {
  const byType = Object.fromEntries((documents || []).map((d) => [d.document_type, d]));

  return (
    <div>
      {DOC_TYPES.map((docType) => (
        <DocumentRow
          key={docType.value}
          docType={docType}
          existingDoc={byType[docType.value]}
          onUploaded={onUploaded}
        />
      ))}
    </div>
  );
}
