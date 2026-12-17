// frontend/src/components/ProtectedRoute.jsx
// Wraps a page so it's only reachable when logged in (and, optionally,
// only for specific roles). Usage:
//   <ProtectedRoute allowedRoles={['PASSENGER']}><PassengerDashboard /></ProtectedRoute>

import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="app-shell">Loading...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}