import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Home, Bus, Route, Bell, User } from 'lucide-react';

export default function BottomNav({ activeTab, setActiveTab }) {
  const { user } = useAuth();

  // Only display bottom nav for student role or mobile viewport
  if (!user || user.role !== 'student') return null;

  const items = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'routes', label: 'Routes', icon: Route },
    { id: 'notifications', label: 'Alerts', icon: Bell },
    { id: 'profile', label: 'Profile', icon: User }
  ];

  return (
    <nav className="bottom-nav">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`bottom-nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={20} color={isActive ? '#2563EB' : '#64748B'} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
