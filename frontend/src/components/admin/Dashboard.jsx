// frontend/src/pages/admin/Dashboard.jsx
//
// Full admin panel matching the recommended admin menu:
// Driver Verification, Users, Rides, AI Matching, Payments &
// Transactions, Safety (SOS + Complaints), Anomaly Detection,
// Analytics/Reports.
//
// Not included: "Rewards & Coins" - there is no coin/points system
// anywhere else in the app (no schema, no earning/redeeming logic),
// so an admin page for it would have nothing real to manage. Adding
// it would mean designing a brand-new feature, not just an admin view.

import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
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

const TABS = [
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

export default function AdminDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('drivers');

  const ActiveComponent = TABS.find((tb) => tb.key === activeTab).Component;

  return (
    <SidebarLayout title="Admin Dashboard" subtitle={`Signed in as ${user?.fullName}`}>
      <div className="admin-tab-row" style={{ flexWrap: 'wrap' }}>
        {TABS.map((tb) => (
          <button
            key={tb.key}
            onClick={() => setActiveTab(tb.key)}
            className={`admin-tab ${activeTab === tb.key ? 'active' : ''}`}
          >
            <span>{tb.icon}</span>
            {tb.label}
          </button>
        ))}
      </div>

      <ActiveComponent />
    </SidebarLayout>
  );
}