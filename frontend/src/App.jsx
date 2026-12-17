// frontend/src/App.jsx

import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ShareBotWidget from './chatbot/ShareBotWidget.jsx';

import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPassengerPage from './pages/RegisterPassengerPage.jsx';
import RegisterDriverPage from './pages/RegisterDriverPage.jsx';
import OTPVerificationPage from './pages/OTPVerificationPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import Safety from './pages/Safety.jsx';
import Profile from './pages/Profile.jsx';
import PublicShareView from './pages/PublicShareView.jsx';
import ReportIssue from './pages/ReportIssue.jsx';
import InsuranceSafety from './pages/InsuranceSafety.jsx';
import TermsPassenger from './pages/TermsPassenger.jsx';
import TermsDriver from './pages/TermsDriver.jsx';
import AboutUs from './pages/AboutUs.jsx';
import ContactUs from './pages/ContactUs.jsx';
import AdminSetupPage from './pages/AdminSetupPage.jsx';

import PassengerDashboard from './pages/passenger/Dashboard.jsx';
import RideHistory from './pages/passenger/RideHistory.jsx';
import ScheduledRides from './pages/passenger/ScheduledRides.jsx';
import DriverDashboard from './pages/driver/Dashboard.jsx';
import AdminSectionPage from './pages/admin/AdminSectionPage.jsx';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/about" element={<AboutUs />} />
      <Route path="/contact" element={<ContactUs />} />
      <Route path="/admin-setup" element={<AdminSetupPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register/passenger" element={<RegisterPassengerPage />} />
      <Route path="/register/driver" element={<RegisterDriverPage />} />
      <Route path="/verify-otp" element={<OTPVerificationPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/share/:token" element={<PublicShareView />} />
      <Route path="/insurance-safety" element={<InsuranceSafety />} />
      <Route path="/terms/passenger" element={<TermsPassenger />} />
      <Route path="/terms/driver" element={<TermsDriver />} />

      <Route path="/safety" element={<ProtectedRoute><Safety /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/report-issue" element={<ProtectedRoute><ReportIssue /></ProtectedRoute>} />

      <Route
        path="/passenger/dashboard"
        element={
          <ProtectedRoute allowedRoles={['PASSENGER']}>
            <PassengerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/passenger/rides"
        element={
          <ProtectedRoute allowedRoles={['PASSENGER']}>
            <RideHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/passenger/scheduled"
        element={
          <ProtectedRoute allowedRoles={['PASSENGER']}>
            <ScheduledRides />
          </ProtectedRoute>
        }
      />
      <Route
        path="/driver/dashboard"
        element={
          <ProtectedRoute allowedRoles={['DRIVER']}>
            <DriverDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dashboard"
        element={<Navigate to="/admin/drivers" replace />}
      />
      <Route
        path="/admin/:section"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AdminSectionPage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <AppRoutes />
          <ShareBotWidget />
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;