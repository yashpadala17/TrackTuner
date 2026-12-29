import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import MapView from '../components/MapView';
import { User, Bus, MapPin, Clock, RefreshCw, AlertCircle } from 'lucide-react';

export default function ParentDashboard() {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const fetchParentData = async () => {
    try {
      setLoading(true);
      const res = await api.getParentDashboard();
      setStudents(res.students || []);
      if (res.message) setMessage(res.message);
    } catch (err) {
      setError(err.message || 'Failed to load parent dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParentData();
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }}>
        <RefreshCw className="spin" size={32} color="#2563EB" />
        <p style={{ marginTop: '1rem' }}>Loading Parent Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0F172A' }}>
          Parent Transportation Portal
        </h1>
        <p style={{ fontSize: '0.85rem', color: '#64748B' }}>
          Live Bus Tracking & Safety Status for Linked Students
        </p>
      </div>

      {error && (
        <div style={{ background: '#FEE2E2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '1rem', borderRadius: '12px', marginBottom: '1.5rem' }}>
          <AlertCircle size={20} /> {error}
        </div>
      )}

      {students.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <User size={48} color="#94A3B8" style={{ marginBottom: '1rem' }} />
          <h3 style={{ fontWeight: 700, fontSize: '1.2rem', marginBottom: '0.5rem' }}>No Linked Students Found</h3>
          <p style={{ color: '#64748B', maxWidth: '400px', margin: '0 auto 1.5rem' }}>
            {message || 'Your parent account currently has no linked student IDs. Please contact the Transport Office with your ward’s College ID to link accounts.'}
          </p>
        </div>
      ) : (
        students.map((student) => (
          <div key={student.id} className="card" style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#1E293B' }}>{student.studentName}</h2>
                <span style={{ fontSize: '0.85rem', color: '#64748B' }}>College ID: {student.collegeId}</span>
              </div>
              <span className="badge badge-blue">
                {student.busNumber ? `Assigned Bus: ${student.busNumber}` : 'Pending Assignment'}
              </span>
            </div>

            <div className="grid-3" style={{ marginBottom: '1rem' }}>
              <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 700 }}>ROUTE</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1E40AF', marginTop: '0.2rem' }}>
                  {student.routeName || 'Unassigned'}
                </div>
              </div>

              <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 700 }}>BOARDING POINT</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1E40AF', marginTop: '0.2rem' }}>
                  {student.boardingPointName || 'Unassigned'}
                </div>
              </div>

              <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 700 }}>BUS STATUS</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#10B981', marginTop: '0.2rem' }}>
                  {student.busStatus || 'Idle'}
                </div>
              </div>
            </div>

            {student.bpLat && (
              <div style={{ height: '380px', borderRadius: '16px', overflow: 'hidden', border: '1px solid #E2E8F0' }}>
                <MapView
                  boardingPoint={{
                    name: student.boardingPointName,
                    latitude: student.bpLat,
                    longitude: student.bpLng
                  }}
                  busLocation={student.lastLatitude ? {
                    latitude: student.lastLatitude,
                    longitude: student.lastLongitude
                  } : null}
                  destination={{
                    name: student.destination || 'KG Reddy College of Engineering & Technology',
                    latitude: 17.3208,
                    longitude: 78.2429
                  }}
                />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
