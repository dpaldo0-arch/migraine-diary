import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { AttackFormModal } from './components/AttackFormModal';
import { AttackDetailModal } from './components/AttackDetailModal';
import { DailyCheckInModal } from './components/DailyCheckInModal';
import { LockScreen } from './components/LockScreen';
import { DashboardPage } from './pages/DashboardPage';
import { CalendarPage } from './pages/CalendarPage';
import { DiaryPage } from './pages/DiaryPage';
import { MedicationsPage } from './pages/MedicationsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppContent: React.FC = () => {
  const { isReady, isLocked, activePage } = useApp();

  if (!isReady) {
    return (
      <div className="lock-screen">
        <div className="lock-card stack-sm">
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <img src="./icons/icon-192.png" alt="Migraine Diary" style={{ width: 56, height: 56, borderRadius: 12 }} />
          </div>
          <h1 style={{ fontSize: '1.2rem' }}>Migraine Diary</h1>
          <p className="text-muted text-sm">Loading your local database…</p>
        </div>
      </div>
    );
  }

  if (isLocked) {
    return <LockScreen />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'calendar':
        return <CalendarPage />;
      case 'diary':
        return <DiaryPage />;
      case 'medications':
        return <MedicationsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'dashboard':
      default:
        return <DashboardPage />;
    }
  };

  return (
    <AppShell>
      {renderPage()}
      <AttackFormModal />
      <AttackDetailModal />
      <DailyCheckInModal />
    </AppShell>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
