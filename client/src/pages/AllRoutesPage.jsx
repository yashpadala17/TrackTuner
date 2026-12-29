import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Route, MapPin, Bus, User, Trash2, RefreshCw } from 'lucide-react';

export default function AllRoutesPage({ onDeleteRoute, onDeleteStop }) {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRoutes = async () => {
    try {
      setLoading(true);
      const res = await api.getAllRoutes();
      setRoutes(res.routes || []);
    } catch (err) {
      console.error('Failed to load routes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoutes();
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }}>
        <RefreshCw className="spin" size={32} color="#2563EB" />
        <p style={{ marginTop: '1rem' }}>Loading all college routes...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Route size={22} color="#2563EB" /> All College Bus Routes
        </h2>
        <p style={{ fontSize: '0.85rem', color: '#64748B' }}>
          Explore transport schedules, manage stops, and delete unwanted routes.
        </p>
      </div>

      {routes.length === 0 ? (
        <div className="card" style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>
          No routes added yet. Click "+ Add Route with Stops" to create one.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {routes.map((route) => (
            <div key={route.id} className="card" style={{ borderLeft: '4px solid #2563EB', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#2563EB', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    KG REDDY CET ROUTE
                  </span>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0F172A', margin: '0.2rem 0' }}>
                    {route.routeName}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#64748B', marginTop: '4px' }}>
                    <MapPin size={14} color="#EF4444" />
                    <span>Destination: {route.destination || 'KG Reddy College of Engineering & Technology, Moinabad'}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span className="badge badge-warning" style={{ fontSize: '0.75rem' }}>ACTIVE SCHEDULE</span>

                  {/* DELETE ENTIRE ROUTE BUTTON */}
                  {onDeleteRoute && (
                    <button
                      onClick={async () => {
                        await onDeleteRoute(route.id);
                        loadRoutes();
                      }}
                      className="btn btn-outline"
                      style={{ padding: '0.35rem 0.65rem', color: '#DC2626', borderColor: '#FCA5A5', fontSize: '0.75rem' }}
                      title="Delete entire route"
                    >
                      <Trash2 size={14} /> Delete Route
                    </button>
                  )}
                </div>
              </div>

              {/* Driver and Bus Details */}
              <div style={{ display: 'flex', gap: '2rem', marginTop: '1rem', padding: '0.75rem', background: '#F8FAFC', borderRadius: '10px', fontSize: '0.85rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={15} color="#2563EB" />
                  <span><strong>Assigned Driver:</strong> {route.driverName || 'Unassigned'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Bus size={15} color="#2563EB" />
                  <span><strong>Bus:</strong> {route.busNumber || 'Unassigned'} {route.registrationNumber ? `(${route.registrationNumber})` : ''}</span>
                </div>
              </div>

              {/* Boarding Points Chips with Remove '✕' button */}
              <div style={{ marginTop: '1rem' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem' }}>
                  Boarding Points Sequence:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {(route.boardingPoints || []).map((bp, bpIdx) => (
                    <div
                      key={bp.id || bpIdx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: '#EFF6FF',
                        border: '1px solid #BFDBFE',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '20px',
                        fontSize: '0.8rem',
                        color: '#1E40AF',
                        fontWeight: 600
                      }}
                    >
                      <span style={{ background: '#2563EB', color: '#FFFFFF', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem' }}>
                        {bpIdx + 1}
                      </span>
                      <span>{bp.name}</span>

                      {/* DELETE INDIVIDUAL STOP BUTTON */}
                      {onDeleteStop && (
                        <button
                          onClick={async () => {
                            await onDeleteStop(route.id, bp.id);
                            loadRoutes();
                          }}
                          style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer', padding: '0 2px', display: 'flex', alignItems: 'center', fontWeight: 'bold' }}
                          title="Remove stop"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}