import React from 'react';
import { useAuth } from '../context/AuthContext';
import TrackTunerLogo from './TrackTunerLogo';
import { LogOut, User, Shield, Bus } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();

  if (!user) return null;

  const roleBadges = {
    student: { text: 'Student', class: 'badge-blue', icon: User },
    driver: { text: 'Bus Driver', class: 'badge-active', icon: Bus },
    admin: { text: 'Admin', class: 'badge-danger', icon: Shield }
  };

  const currentBadge = roleBadges[user.role] || roleBadges.student;
  const RoleIcon = currentBadge.icon;

  return (
    <header className="app-header">
      <TrackTunerLogo size={36} />

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <div style={{ textAlign: 'right', display: 'none', smDisplay: 'block' }}>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0F172A' }}>{user.name}</div>
          <span className={`badge ${currentBadge.class}`}>
            <RoleIcon size={12} /> {currentBadge.text}
          </span>
        </div>

        <button
          onClick={logout}
          className="btn btn-outline"
          style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
          title="Sign Out"
        >
          <LogOut size={16} />
          <span style={{ display: 'none', mdDisplay: 'inline' }}>Logout</span>
        </button>
      </div>
    </header>
  );
}
