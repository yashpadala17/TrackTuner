import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Play, Square, Clock, AlertTriangle, UserCheck, Navigation, RefreshCw, CheckCircle2, ShieldAlert } from 'lucide-react';

export default function DriverDashboard() {
  const [loading, setLoading] = useState(true);
  const [driverData, setDriverData] = useState(null);
  const [activeTrip, setActiveTrip] = useState(null);
  const [gpsActive, setGpsActive] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [watchId, setWatchId] = useState(null);

  const loadDriverData = async () => {
    try {
      const data = await api.getDriverDashboard();
      setDriverData(data.driver);
      setActiveTrip(data.activeTrip);
      if (data.activeTrip && data.activeTrip.status === 'ongoing') {
        setGpsActive(true);
      }
    } catch (err) {
      console.error('Failed to load driver dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDriverData();
  }, []);

  // Real GPS location watcher when GPS is active
  useEffect(() => {
    if (gpsActive && 'geolocation' in navigator) {
      const id = navigator.geolocation.watchPosition(
        async (position) => {
          try {
            await api.pingDriverLocation({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy
            });
          } catch (err) {
            console.error('GPS ping failed:', err);
          }
        },
        (err) => console.warn('GPS position watch error:', err.message),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
      setWatchId(id);
      return () => {
        if (id) navigator.geolocation.clearWatch(id);
      };
    } else {
      if (watchId) {
        navigator.geolocation.clearWatch(watchId);
        setWatchId(null);
      }
    }
  }, [gpsActive]);

  const showMsg = (msg) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(''), 4000);
  };

  const [selectedTripType, setSelectedTripType] = useState('pickup');

  const handleStartTrip = async () => {
    try {
      const res = await api.startTrip(selectedTripType);
      setGpsActive(true);
      showMsg(`Trip Started (${selectedTripType === 'pickup' ? 'To KG Reddy College' : 'Return to Boarding Points'})! GPS Location Broadcast Active.`);
      loadDriverData();
    } catch (err) {
      showMsg(err.message || 'Failed to start trip');
    }
  };

  const handleStopTrip = async () => {
    try {
      await api.stopTrip();
      setGpsActive(false);
      showMsg('Trip Completed Successfully! Bus is now idle.');
      loadDriverData();
    } catch (err) {
      showMsg(err.message || 'Failed to stop trip');
    }
  };

  const handleReportDelay = async () => {
    const mins = prompt('Enter delay in minutes (e.g. 15):', '15');
    if (!mins) return;
    try {
      await api.reportDelay({ minutes: parseInt(mins, 10), reason: 'Heavy traffic' });
      showMsg(`Delay of ${mins} minutes reported to students & dispatch.`);
      loadDriverData();
    } catch (err) {
      showMsg(err.message || 'Failed to report delay');
    }
  };

  const handleReportProblem = async () => {
    const notes = prompt('Describe bus breakdown/problem:', 'Tire puncture near Narsingi');
    if (!notes) return;
    try {
      await api.reportProblem({ problemType: 'Breakdown', notes });
      showMsg('Emergency problem alert sent to Admin dispatch!');
      loadDriverData();
    } catch (err) {
      showMsg(err.message || 'Failed to report problem');
    }
  };

  const handleDriverChange = async () => {
    const reason = prompt('Enter reason for replacement driver request:', 'End of shift / Personal emergency');
    if (!reason) return;
    try {
      await api.requestDriverChange({ reason });
      showMsg('Driver change request dispatched to Admin.');
    } catch (err) {
      showMsg(err.message || 'Failed to request driver change');
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }}>
        <RefreshCw className="spin" size={32} color="#2563EB" />
        <p style={{ marginTop: '1rem' }}>Loading Driver Terminal...</p>
      </div>
    );
  }

  return (
    <div className="page-container" style={{ maxWidth: '700px' }}>
      {/* Driver Header Card */}
      <div className="card card-navy" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#93C5FD', textTransform: 'uppercase' }}>
              Driver Terminal
            </div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {driverData?.driverName || 'Driver'}
            </h1>
            <p style={{ fontSize: '0.85rem', color: '#CBD5E1' }}>
              Driver ID: <strong>{driverData?.driverId}</strong> • Phone: {driverData?.phone}
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span className={`badge ${gpsActive ? 'badge-active' : 'badge-warning'}`}>
              <Navigation size={12} /> {gpsActive ? 'GPS BROADCASTING' : 'GPS STANDBY'}
            </span>
          </div>
        </div>

        {/* Assigned Bus Info */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '1rem',
          marginTop: '1.25rem',
          paddingTop: '1rem',
          borderTop: '1px solid rgba(255,255,255,0.1)'
        }}>
          <div>
            <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>Assigned Bus</span>
            <p style={{ fontWeight: 800, fontSize: '1.1rem', color: '#FFF' }}>{driverData?.busNumber || 'Bus 08'}</p>
            <span style={{ fontSize: '0.75rem', color: '#CBD5E1' }}>{driverData?.registrationNumber}</span>
          </div>

          <div>
            <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>Assigned Route</span>
            <p style={{ fontWeight: 800, fontSize: '0.95rem', color: '#60A5FA' }}>
              {driverData?.routeName || 'Manikonda → KG Reddy College'}
            </p>
          </div>
        </div>
      </div>

      {actionMessage && (
        <div style={{
          background: '#D1FAE5',
          border: '1px solid #6EE7B7',
          color: '#065F46',
          padding: '0.85rem 1rem',
          borderRadius: '12px',
          fontWeight: 700,
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <CheckCircle2 size={20} />
          {actionMessage}
        </div>
      )}

      {/* Large Touch-Friendly Driver Action Buttons */}
      <h3 style={{ fontWeight: 800, fontSize: '1.1rem', marginBottom: '0.75rem', color: '#0F172A' }}>
        Driver Operational Controls
      </h3>

      {/* Trip Direction Selection Pills */}
      <div style={{ marginBottom: '1rem' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748B', display: 'block', marginBottom: '0.4rem' }}>
          Select Trip Route Direction:
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => setSelectedTripType('pickup')}
            disabled={gpsActive}
            style={{
              padding: '0.75rem 0.5rem',
              borderRadius: '10px',
              border: selectedTripType === 'pickup' ? '2px solid #2563EB' : '1px solid #CBD5E1',
              background: selectedTripType === 'pickup' ? '#EFF6FF' : '#FFFFFF',
              color: selectedTripType === 'pickup' ? '#1E40AF' : '#64748B',
              fontWeight: 700,
              fontSize: '0.85rem'
            }}
          >
            ☀️ Morning Pickup<br />
            <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Stops → KG Reddy College</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedTripType('return')}
            disabled={gpsActive}
            style={{
              padding: '0.75rem 0.5rem',
              borderRadius: '10px',
              border: selectedTripType === 'return' ? '2px solid #2563EB' : '1px solid #CBD5E1',
              background: selectedTripType === 'return' ? '#EFF6FF' : '#FFFFFF',
              color: selectedTripType === 'return' ? '#1E40AF' : '#64748B',
              fontWeight: 700,
              fontSize: '0.85rem'
            }}
          >
            🌙 Evening Return<br />
            <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>KG Reddy College → Stops</span>
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem', marginBottom: '1.5rem' }}>
        {/* START TRIP BUTTON */}
        <button
          onClick={handleStartTrip}
          disabled={gpsActive}
          className="btn btn-primary btn-lg"
          style={{
            padding: '1.3rem',
            fontSize: '1.2rem',
            background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
            boxShadow: '0 8px 16px rgba(16, 185, 129, 0.3)',
            opacity: gpsActive ? 0.6 : 1
          }}
        >
          <Play size={26} fill="white" />
          START TRIP (BROADCAST GPS)
        </button>

        {/* STOP TRIP BUTTON */}
        <button
          onClick={handleStopTrip}
          disabled={!gpsActive}
          className="btn btn-danger btn-lg"
          style={{
            padding: '1.1rem',
            fontSize: '1.1rem',
            boxShadow: '0 8px 16px rgba(239, 68, 68, 0.25)',
            opacity: !gpsActive ? 0.6 : 1
          }}
        >
          <Square size={22} fill="white" />
          STOP TRIP
        </button>
      </div>

      {/* Auxiliary Driver Action Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
        <button
          onClick={handleReportDelay}
          className="btn btn-warning"
          style={{ flexDirection: 'column', padding: '1rem 0.5rem', height: '90px', gap: '0.4rem', fontSize: '0.85rem' }}
        >
          <Clock size={24} />
          REPORT DELAY
        </button>

        <button
          onClick={handleReportProblem}
          className="btn btn-danger"
          style={{ flexDirection: 'column', padding: '1rem 0.5rem', height: '90px', gap: '0.4rem', fontSize: '0.85rem', background: '#DC2626' }}
        >
          <ShieldAlert size={24} />
          BUS PROBLEM
        </button>

        <button
          onClick={handleDriverChange}
          className="btn btn-outline"
          style={{ flexDirection: 'column', padding: '1rem 0.5rem', height: '90px', gap: '0.4rem', fontSize: '0.85rem' }}
        >
          <UserCheck size={24} color="#2563EB" />
          DRIVER CHANGE
        </button>
      </div>
    </div>
  );
}
