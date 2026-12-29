import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { calculateDistanceKm, calculateETA, calculateTravelTime } from '../services/mapService';
import MapView from '../components/MapView';
import BottomNav from '../components/BottomNav';
import AllRoutesPage from './AllRoutesPage';
import { Bus, MapPin, Clock, Bell, User, Navigation, RefreshCw, AlertTriangle, ShieldCheck, CheckCircle2, Footprints, ExternalLink, X, Zap, AlertCircle } from 'lucide-react';

export default function StudentDashboard() {
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [dashData, setDashData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [dismissedAlertIds, setDismissedAlertIds] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch student data & location
  const loadDashboard = async () => {
    try {
      setRefreshing(true);
      const data = await api.getStudentDashboard();
      setDashData(data);
      const notifs = await api.getStudentNotifications();
      setNotifications(notifs.notifications || []);
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Silent background refresh for real-time bus tracking
  const refreshBusLocation = async () => {
    try {
      const data = await api.getStudentDashboard();
      setDashData(data);
    } catch (err) {
      console.warn('Live tracking update failed:', err);
    }
  };

  // Silent polling for notifications (5-second interval)
  const pollNotifications = async () => {
    try {
      const notifs = await api.getStudentNotifications();
      if (notifs && notifs.notifications) {
        setNotifications(notifs.notifications);
      }
    } catch (err) {
      console.warn('Silent notifications poll error:', err);
    }
  };

  useEffect(() => {
    loadDashboard();

    // Browser Geolocation API to get dynamic current user position
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude
          });
        },
        (err) => console.log('Geolocation prompt status:', err.message)
      );
    }

    // Set up 4-second auto-tracking interval
    const trackingInterval = setInterval(() => {
      refreshBusLocation();
    }, 4000);

    // Set up 5-second notifications polling interval
    const notifInterval = setInterval(() => {
      pollNotifications();
    }, 5000);

    return () => {
      clearInterval(trackingInterval);
      clearInterval(notifInterval);
    };
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '80vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <RefreshCw className="animate-spin" size={36} color="#2563EB" />
          <p style={{ marginTop: '1rem', fontWeight: 600, color: '#64748B' }}>Loading Student Transportation Portal...</p>
        </div>
      </div>
    );
  }

  const { student, bus, driver, boardingPoints, activeTrip, unreadNotificationsCount } = dashData || {};

  // Compute active unread proximity alert
  const activeProximityAlert = notifications.find(
    (n) => n.type === 'proximity_alert' && (n.read === 0 || !n.read) && !dismissedAlertIds.includes(n.id)
  );

  const handleDismissAlert = async (alertId) => {
    setDismissedAlertIds((prev) => [...prev, alertId]);
    try {
      await api.markNotificationRead(alertId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === alertId ? { ...n, read: 1 } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  // Compute live calculations
  // Boarding Point Coords
  const bpLat = student?.bpLat || 17.3980;
  const bpLng = student?.bpLng || 78.3892;

  // Bus Coords
  const busLat = bus?.lastLatitude || 17.3970;
  const busLng = bus?.lastLongitude || 78.3880;

  // Distance from Student's Dynamic GPS to Boarding Point
  const distToBoardingPoint = userLocation
    ? calculateDistanceKm(userLocation.latitude, userLocation.longitude, bpLat, bpLng)
    : calculateDistanceKm(17.3980, 78.3892, bpLat, bpLng); // fallback proximity

  // Distance from Bus to Boarding Point
  const distBusToBp = calculateDistanceKm(busLat, busLng, bpLat, bpLng);
  const estimatedArrival = calculateETA(distBusToBp, 30);

  const getStatusBadge = (status) => {
    if (status === 'in_transit' || status === 'active') return <span className="badge badge-active"><CheckCircle2 size={12} /> ON ROUTE</span>;
    if (status === 'delayed') return <span className="badge badge-warning"><AlertTriangle size={12} /> DELAYED</span>;
    if (status === 'maintenance') return <span className="badge badge-danger">MAINTENANCE</span>;
    return <span className="badge badge-blue">IDLE / SCHEDULED</span>;
  };

  return (
    <div className="page-container">
      {/* Fixed Top-Right Proximity Alert Popup Modal */}
      {activeProximityAlert && (
        <div
          id="proximity-alert-modal"
          style={{
            position: 'fixed',
            top: '1.25rem',
            right: '1.25rem',
            zIndex: 9999,
            width: 'calc(100% - 2.5rem)',
            maxWidth: '430px',
            background: 'linear-gradient(135deg, #1E1B4B 0%, #0F172A 100%)',
            borderRadius: '16px',
            border: '2px solid #EF4444',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4), 0 0 25px rgba(239, 68, 68, 0.35)',
            color: '#FFFFFF',
            padding: '1.25rem',
            animation: 'slideInTopRight 0.35s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 14px rgba(239, 68, 68, 0.5)',
                flexShrink: 0
              }}>
                <Bus size={22} color="#FFFFFF" />
              </div>
              <div>
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.8px',
                  color: '#FCD34D',
                  marginBottom: '0.15rem'
                }}>
                  <span style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: '#EF4444',
                    display: 'inline-block',
                    boxShadow: '0 0 8px #EF4444'
                  }} />
                  BUS ARRIVING • WITHIN 1.5 KM
                </div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#FFFFFF', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                  Leave the house now! 🏃‍♂️💨
                </h3>
              </div>
            </div>

            <button
              id="dismiss-proximity-alert-btn"
              onClick={() => handleDismissAlert(activeProximityAlert.id)}
              aria-label="Dismiss Alert"
              style={{
                background: 'rgba(255, 255, 255, 0.15)',
                border: 'none',
                borderRadius: '8px',
                padding: '6px',
                color: '#E2E8F0',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={18} />
            </button>
          </div>

          <div style={{
            marginTop: '0.85rem',
            padding: '0.8rem 1rem',
            borderRadius: '10px',
            background: 'rgba(254, 243, 199, 0.12)',
            border: '1px solid rgba(251, 191, 36, 0.3)',
            fontSize: '0.88rem',
            color: '#FEF3C7',
            lineHeight: 1.45
          }}>
            {activeProximityAlert.message}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.9rem' }}>
            <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
              {new Date(activeProximityAlert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <button
              id="confirm-dismiss-btn"
              onClick={() => handleDismissAlert(activeProximityAlert.id)}
              className="btn"
              style={{
                background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                color: '#0F172A',
                fontWeight: 800,
                fontSize: '0.82rem',
                padding: '0.45rem 1rem',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.35)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <CheckCircle2 size={14} />
              Got it / Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Tab Switcher for Desktop / Mobile Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0F172A' }}>
            Welcome, {student?.name || 'Student'}! 👋
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#64748B' }}>
            College ID: <strong>{student?.collegeId}</strong> • KG Reddy College of Engineering & Technology
          </p>
        </div>

        <button onClick={loadDashboard} className="btn btn-outline" style={{ padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}>
          <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {activeTab === 'home' && (
        <>
          {/* Main "Where is my bus?" Banner Card */}
          <div className="card card-navy" style={{ marginBottom: '1.5rem', position: 'relative', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                  <Bus size={22} color="#60A5FA" />
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: '#93C5FD' }}>
                    Assigned Transport Service
                  </span>
                </div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>
                  {student?.routeName || 'Manikonda → KG Reddy College'}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.4rem', color: '#CBD5E1', fontSize: '0.9rem' }}>
                  <MapPin size={16} color="#F59E0B" />
                  Boarding Point: <strong>{student?.boardingPointName || 'Babai Hotel, Manikonda'}</strong>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ marginBottom: '0.4rem' }}>{getStatusBadge(bus?.status)}</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#60A5FA', lineHeight: 1 }}>
                  {estimatedArrival}
                </div>
                <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>Est. Arrival at Boarding Point</span>
              </div>
            </div>

            {/* Quick Metrics Strip */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '0.75rem',
              marginTop: '1.25rem',
              paddingTop: '1rem',
              borderTop: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Bus Number</span>
                <p style={{ fontWeight: 700, fontSize: '0.95rem', color: '#FFF' }}>{bus?.busNumber || 'Bus 08'}</p>
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Reg Number</span>
                <p style={{ fontWeight: 700, fontSize: '0.95rem', color: '#FFF' }}>{bus?.registrationNumber || 'TS 09 UB 1008'}</p>
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Driver Contact</span>
                <p style={{ fontWeight: 700, fontSize: '0.95rem', color: '#FFF' }}>{driver?.driverName || 'Ramesh Kumar'}</p>
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Your Distance</span>
                <p style={{ fontWeight: 700, fontSize: '0.95rem', color: '#10B981' }}>
                  {distToBoardingPoint ? `${distToBoardingPoint} km to stop` : 'Acquiring GPS...'}
                </p>
              </div>
            </div>
          </div>

          {/* Route from Home to Boarding Point Guidance Card */}
          <div className="card" style={{ marginBottom: '1.5rem', background: 'linear-gradient(135deg, #ECFDF5 0%, #EFF6FF 100%)', border: '1px solid #A7F3D0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                  <Footprints size={20} color="#059669" />
                  <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#065F46' }}>
                    Route from Home to Boarding Point
                  </h3>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#334155' }}>
                  Destination Stop: <strong>{student?.boardingPointName || 'Babai Hotel, Manikonda'}</strong>
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#047857', lineHeight: 1 }}>
                    {distToBoardingPoint ? `${distToBoardingPoint} km` : 'Acquiring GPS...'}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                    ~{distToBoardingPoint ? calculateTravelTime(distToBoardingPoint, 'walking') : 'Calculating...'}
                  </span>
                </div>

                {userLocation && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${userLocation.latitude},${userLocation.longitude}&destination=${bpLat},${bpLng}&travelmode=walking`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-primary"
                    style={{ padding: '0.5rem 0.85rem', fontSize: '0.8rem', background: '#059669' }}
                  >
                    <ExternalLink size={14} /> Open Maps
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Live Bus GPS Map */}
          <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem', background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Navigation size={20} color="#2563EB" />
                <h3 style={{ fontWeight: 700, fontSize: '1.1rem', margin: 0, color: '#0F172A' }}>
                  Live GPS Map Tracking
                </h3>
              </div>
              <span className="badge badge-active" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981', display: 'inline-block' }}></span>
                LIVE BUS AUTO-TRACKING
              </span>
            </div>

            <div style={{ height: '360px', width: '100%', borderRadius: '12px', overflow: 'hidden', border: '1px solid #CBD5E1' }}>
              <MapView
                busLocation={{ latitude: busLat, longitude: busLng, busNumber: bus?.busNumber || 'Bus 08' }}
                boardingPoint={{ name: student?.boardingPointName || 'Babai Hotel, Manikonda', latitude: bpLat, longitude: bpLng }}
                destination={{ name: 'KG Reddy College of Engineering & Technology', latitude: 17.3457, longitude: 78.2323 }}
                tripType={activeTrip?.tripType || 'pickup'}
                height="100%"
              />
            </div>
          </div>


          {/* Boarding Points Timeline */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '1rem' }}>
              Route Boarding Points Sequence
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {(boardingPoints || []).map((bp, idx) => {
                const isSelected = bp.id === student?.boardingPointId;
                return (
                  <div
                    key={bp.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1rem',
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      background: isSelected ? '#EFF6FF' : '#F8FAFC',
                      border: isSelected ? '2px solid #2563EB' : '1px solid #E2E8F0'
                    }}
                  >
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      background: isSelected ? '#2563EB' : '#94A3B8',
                      color: 'white',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {idx + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem', color: isSelected ? '#1E40AF' : '#0F172A' }}>
                        {bp.name} {isSelected && '(Your Designated Stop)'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        GPS: {bp.latitude}, {bp.longitude}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {activeTab === 'live' && (
        <div className="card">
          <h2 style={{ fontWeight: 800, marginBottom: '1rem' }}>Live Bus GPS Monitor</h2>
          <MapView
            busLocation={{ latitude: busLat, longitude: busLng, busNumber: bus?.busNumber || 'Bus 08' }}
            boardingPoint={{ name: student?.boardingPointName || 'Babai Hotel, Manikonda', latitude: bpLat, longitude: bpLng }}
            destination={{ name: 'KG Reddy College of Engineering & Technology', latitude: 17.3208, longitude: 78.2429 }}
            tripType={activeTrip?.tripType || 'pickup'}
            height="500px"
          />
        </div>
      )}

      {activeTab === 'routes' && <AllRoutesPage />}

      {activeTab === 'notifications' && (
        <div className="card">
          <h2 style={{ fontWeight: 800, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Bell size={22} color="#2563EB" />
            Transportation Notifications
          </h2>
          {notifications.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>
              No notifications at this time.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {notifications.map((n) => {
                const isProximity = n.type === 'proximity_alert';
                const isUnread = n.read === 0 || !n.read;
                return (
                  <div
                    key={n.id}
                    style={{
                      padding: '1rem 1.25rem',
                      borderRadius: '14px',
                      background: isProximity
                        ? 'linear-gradient(135deg, #FEF2F2 0%, #FFFBEB 100%)'
                        : n.type === 'warning'
                        ? '#FEF3C7'
                        : n.type === 'danger'
                        ? '#FEE2E2'
                        : '#EFF6FF',
                      border: isProximity
                        ? '2px solid #F87171'
                        : '1px solid rgba(0,0,0,0.06)',
                      boxShadow: isProximity ? '0 4px 12px rgba(239, 68, 68, 0.1)' : 'none',
                      position: 'relative'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                        {isProximity && (
                          <span style={{
                            background: '#EF4444',
                            color: '#FFF',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '0.2rem 0.55rem',
                            borderRadius: '9999px',
                            letterSpacing: '0.5px'
                          }}>
                            🚨 LEAVE NOW
                          </span>
                        )}
                        <div style={{ fontWeight: 800, fontSize: '0.98rem', color: isProximity ? '#991B1B' : '#0F172A' }}>
                          {n.title}
                        </div>
                      </div>

                      {isUnread && (
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: '#2563EB',
                          background: '#DBEAFE',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '9999px'
                        }}>
                          NEW
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.88rem', color: isProximity ? '#7F1D1D' : '#334155', marginTop: '0.2rem', lineHeight: 1.4 }}>
                      {n.message}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                      <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                      {isUnread && (
                        <button
                          onClick={() => handleDismissAlert(n.id)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#2563EB',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textDecoration: 'underline'
                          }}
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="card card-navy">
          <h2 style={{ fontWeight: 800, marginBottom: '1rem' }}>Student Profile</h2>
          <p><strong>Name:</strong> {student?.name}</p>
          <p><strong>College ID:</strong> {student?.collegeId}</p>
          <p><strong>Email:</strong> {student?.email}</p>
          <p><strong>Phone:</strong> {student?.phone || 'Not provided'}</p>
          <p><strong>Assigned Route:</strong> {student?.routeName}</p>
          <p><strong>Boarding Point:</strong> {student?.boardingPointName}</p>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}
