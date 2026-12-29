import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import LoginScreen from './pages/LoginScreen';
import StudentDashboard from './pages/StudentDashboard';
import DriverDashboard from './pages/DriverDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ParentDashboard from './pages/ParentDashboard';
import { RefreshCw } from 'lucide-react';

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#F8FAFC'
      }}>
        <RefreshCw className="spin" size={40} color="#2563EB" />
        <p style={{ marginTop: '1rem', fontWeight: 700, color: '#0F172A' }}>Initializing TrackTuner...</p>
      </div>
    );
  }

  // Not logged in -> render LoginScreen
  if (!user) {
    return <LoginScreen />;
  }

  // Role-Based Router Guard
  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <Navbar />
      <main>
        {user.role === 'student' && <StudentDashboard />}
        {user.role === 'driver' && <DriverDashboard />}
        {user.role === 'admin' && <AdminDashboard />}
        {user.role === 'parent' && <ParentDashboard />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
