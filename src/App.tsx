import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/common/Navbar';
import { Sidebar } from './components/common/Sidebar';
import { MobileNavigation } from './components/common/MobileNavigation';
import { Dashboard } from './components/Dashboard';
import { EmergencyModal } from './components/common/EmergencyModal';
import { ArchitectureModal } from './components/common/ArchitectureModal';
import { SafeExitModal } from './components/common/SafeExitModal';
import { NotificationDrawer } from './components/common/NotificationDrawer';
import { LoginPage } from './components/auth/LoginPage';
import { SignupPage } from './components/auth/SignupPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './components/auth/ResetPasswordPage';
import { useAuth } from './context/AuthContext';

const AppLayout: React.FC = () => {
  const { 
    isEmergencyModalOpen, 
    setEmergencyModalOpen,
    isArchitectureModalOpen,
    setArchitectureModalOpen,
    isSafeExitActive,
    deactivateSafeExit
  } = useApp();

  const [isNotificationsOpen, setNotificationsOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col font-sans antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* Universal Top Header with Role & Scenario Switcher */}
      <Navbar onOpenNotifications={() => setNotificationsOpen(true)} />

      {/* Main Body Shell */}
      <div className="flex-1 flex overflow-hidden">
        {/* Persistent Desktop Sidebar */}
        <Sidebar />

        {/* Scrollable Main View Container */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
          <Dashboard />
        </main>
      </div>

      {/* Mobile Sticky Navigation (Visible on small screens for victims) */}
      <MobileNavigation />

      {/* Global Modals & Drawers */}
      <EmergencyModal 
        isOpen={isEmergencyModalOpen} 
        onClose={() => setEmergencyModalOpen(false)} 
      />
      <ArchitectureModal 
        isOpen={isArchitectureModalOpen} 
        onClose={() => setArchitectureModalOpen(false)} 
      />
      {isSafeExitActive && (
        <SafeExitModal onReturn={deactivateSafeExit} />
      )}
      <NotificationDrawer 
        isOpen={isNotificationsOpen} 
        onClose={() => setNotificationsOpen(false)} 
      />
    </div>
  );
};

export default function App() {
  const { session, loading } = useAuth();
  const pathname = window.location.pathname;

  if (loading) {
    return <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-600">Loading secure session…</div>;
  }

  if (session && pathname === '/') {
    window.location.replace('/dashboard');
    return <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-600">Opening your dashboard…</div>;
  }

  if (pathname === '/signup') return session ? <AppProvider><AppLayout /></AppProvider> : <SignupPage />;
  if (pathname === '/forgot-password') return session ? <AppProvider><AppLayout /></AppProvider> : <ForgotPasswordPage />;
  if (pathname === '/reset-password') return session ? <ResetPasswordPage /> : <LoginPage />;
  if (!session) return <LoginPage />;

  return (
    <AppProvider>
      <AppLayout />
    </AppProvider>
  );
}
