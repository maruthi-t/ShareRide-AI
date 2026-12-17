// frontend/src/pages/admin/AdminSectionPage.jsx
//
// Replaces the old single-page tab-switcher (pages/admin/Dashboard.jsx)
// with real per-section URLs, matching how Passenger/Driver already
// work: each admin section is its own route (/admin/drivers,
// /admin/users, /admin/rides, ...) and shows up as a real vertical
// link in the left sidebar (see SidebarLayout.jsx's ADMIN_NAV), not a
// row of horizontal buttons at the top of one mega-page.
//
// One file handles all 11 sections (rather than 11 near-identical
// page files) by reading the :section URL param and looking it up
// here - less duplication, and only one place to ever touch again.

import { useParams, Navigate } from 'react-router-dom';
import SidebarLayout from '../../components/SidebarLayout.jsx';
import DriverVerificationPanel from '../../components/admin/DriverVerificationPanel.jsx';
import UsersPanel from '../../components/admin/UsersPanel.jsx';
import RidesPanel from '../../components/admin/RidesPanel.jsx';
import MatchingStatsPanel from '../../components/admin/MatchingStatsPanel.jsx';
import PaymentsPanel from '../../components/admin/PaymentsPanel.jsx';
import SOSAlertsPanel from '../../components/admin/SOSAlertsPanel.jsx';
import ComplaintsPanel from '../../components/admin/ComplaintsPanel.jsx';
import AnomalyPanel from '../../components/admin/AnomalyPanel.jsx';
import AnalyticsPanel from '../../components/admin/AnalyticsPanel.jsx';
import ActivityLogPanel from '../../components/admin/ActivityLogPanel.jsx';
import BroadcastPanel from '../../components/admin/BroadcastPanel.jsx';

export const ADMIN_SECTIONS = [
  { key: 'drivers', label: 'Driver Verification', icon: '🪪', Component: DriverVerificationPanel },
  { key: 'users', label: 'Users', icon: '👥', Component: UsersPanel },
  { key: 'rides', label: 'Rides', icon: '🚕', Component: RidesPanel },
  { key: 'matching', label: 'AI Matching', icon: '🤖', Component: MatchingStatsPanel },
  { key: 'payments', label: 'Payments', icon: '💰', Component: PaymentsPanel },
  { key: 'sos', label: 'SOS Alerts', icon: '🆘', Component: SOSAlertsPanel },
  { key: 'complaints', label: 'Complaints', icon: '📋', Component: ComplaintsPanel },
  { key: 'anomaly', label: 'Anomaly Detection', icon: '🛰️', Component: AnomalyPanel },
  { key: 'analytics', label: 'Analytics', icon: '📊', Component: AnalyticsPanel },
  { key: 'activity', label: 'Activity Log', icon: '📜', Component: ActivityLogPanel },
  { key: 'broadcast', label: 'Broadcast', icon: '📢', Component: BroadcastPanel },
];

export default function AdminSectionPage() {
  const { section } = useParams();
  const entry = ADMIN_SECTIONS.find((s) => s.key === section);

  // Unknown/old section in the URL - send to the default section
  // instead of showing a blank page.
  if (!entry) {
    return <Navigate to="/admin/drivers" replace />;
  }

  const { label, Component } = entry;

  return (
    <SidebarLayout title={label}>
      <Component />
    </SidebarLayout>
  );
}