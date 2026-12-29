import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import AllRoutesPage from './AllRoutesPage';
import { Bus, Users, Route, AlertTriangle, ShieldCheck, Plus, RefreshCw, CheckCircle2, XCircle, Phone, Mail, Settings, UserPlus, Lock, Clock, Check, Trash2, MapPin } from 'lucide-react';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [pendingStudents, setPendingStudents] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [students, setStudents] = useState([]);

  // Modals State
  const [showDriverModal, setShowDriverModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [showBusModal, setShowBusModal] = useState(false);

  // Approval Selection State per pending student
  const [approvals, setApprovals] = useState({});

  // New Route Form State
  const [newRoute, setNewRoute] = useState({
    routeName: '',
    destination: 'KG Reddy College of Engineering & Technology, Moinabad',
    destLatitude: 17.3208,
    destLongitude: 78.2429
  });

  const [routeStops, setRouteStops] = useState([
    { name: '', latitude: '', longitude: '' }
  ]);

  // Dynamic Suggestion States
  const [stopSuggestions, setStopSuggestions] = useState({});
  const [activeDropdownIndex, setActiveDropdownIndex] = useState(null);
  const searchTimers = useRef({});

  // New Driver Form State
  const [newDriver, setNewDriver] = useState({
    name: '',
    driverId: '',
    email: '',
    phone: '',
    password: '',
    assignedBusId: '',
    assignedRouteId: ''
  });

  // New Bus Form State
  const [newBus, setNewBus] = useState({
    busNumber: '',
    registrationNumber: '',
    assignedRouteId: '',
    assignedDriverId: ''
  });

  const [modalMsg, setModalMsg] = useState('');
  const [modalError, setModalError] = useState('');

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const data = await api.getAdminOverview();
      setOverview(data.metrics);

      const pendingRes = await api.getPendingStudents();
      setPendingStudents(pendingRes.pending || []);

      const drv = await api.getAdminDrivers();
      setDrivers(drv.drivers || []);

      const bs = await api.getAdminBuses();
      setBuses(bs.buses || []);

      const rt = await api.getAllRoutes();
      setRoutes(rt.routes || []);

      const std = await api.getAdminStudents();
      setStudents(std.students || []);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  // Multi-stop Form Handlers
  const handleAddStopField = () => {
    setRouteStops([
      ...routeStops,
      { name: '', latitude: '', longitude: '' }
    ]);
  };

  const handleRemoveStopField = (index) => {
    const list = [...routeStops];
    list.splice(index, 1);
    setRouteStops(list);
  };

  const handleStopChange = (index, field, value) => {
    const list = [...routeStops];
    list[index][field] = value;
    setRouteStops(list);
  };

  // Search Live Database
  const handleSearchPlace = (index, query) => {
    const list = [...routeStops];
    list[index].name = query;
    // Clear coordinates if they change the text so it auto-analyzes later
    list[index].latitude = '';
    list[index].longitude = '';
    setRouteStops(list);
    setActiveDropdownIndex(index);

    if (!query || query.trim().length < 3) {
      setStopSuggestions(prev => ({ ...prev, [index]: [] }));
      return;
    }

    if (searchTimers.current[index]) clearTimeout(searchTimers.current[index]);

    searchTimers.current[index] = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query.trim() + ', Telangana, India')}&limit=5&addressdetails=1`;
        const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
        const data = await res.json();

        const places = (data || []).map(item => ({
          display_name: item.display_name,
          main_text: item.display_name.split(',')[0].trim(),
          lat: parseFloat(item.lat),
          lon: parseFloat(item.lon)
        }));

        setStopSuggestions(prev => ({ ...prev, [index]: places }));
      } catch (err) {
        console.error('Search error:', err);
      }
    }, 400);
  };

  // Lock coordinates if user manually clicks a suggestion
  const handleSelectPlace = (index, place) => {
    const list = [...routeStops];
    list[index].name = place.main_text || place.display_name;
    list[index].latitude = place.lat;
    list[index].longitude = place.lon;

    setRouteStops(list);
    setStopSuggestions(prev => ({ ...prev, [index]: [] }));
    setActiveDropdownIndex(null);
  };

  const handleApproveStudent = async (studentId) => {
    const assign = approvals[studentId];
    if (!assign || !assign.assignedRouteId || !assign.boardingPointId) {
      alert('Please select both Assigned Route and Boarding Point before approving.');
      return;
    }
    try {
      await api.approveStudent(studentId, assign);
      alert('Student approved and route assigned successfully!');
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Failed to approve student');
    }
  };

  const handleDeleteOrRejectStudent = async (studentId) => {
    if (!confirm('Are you sure you want to permanently delete/reject this registration?')) return;
    try {
      if (api.deleteStudent) {
        await api.deleteStudent(studentId);
      } else {
        await api.deactivateStudent(studentId);
      }
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Failed to delete student');
    }
  };

  // 🚀 BACKGROUND AUTO-ANALYZER WHEN YOU CLICK "CREATE ROUTE"
  const handleCreateRouteSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalMsg('⏳ Analyzing and resolving coordinates automatically... Please wait.');

    try {
      const resolvedStops = [...routeStops];

      // Auto-fetch missing coordinates in the background
      for (let i = 0; i < resolvedStops.length; i++) {
        const stop = resolvedStops[i];

        if (!stop.name) {
          setModalError(`Stop #${i + 1} cannot be empty.`);
          setModalMsg('');
          return;
        }

        // If coordinates are missing, let the backend/background fetch them instantly!
        if (!stop.latitude || !stop.longitude) {
          try {
            const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(stop.name + ', Telangana, India')}&limit=1`;
            const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
            const data = await res.json();

            if (data && data.length > 0) {
              stop.latitude = parseFloat(data[0].lat);
              stop.longitude = parseFloat(data[0].lon);
            } else {
              // Try secondary map engine if first fails
              const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(stop.name + ' Telangana')}&limit=1`;
              const photonRes = await fetch(photonUrl);
              const photonData = await photonRes.json();
              if (photonData.features && photonData.features.length > 0) {
                stop.latitude = parseFloat(photonData.features[0].geometry.coordinates[1]);
                stop.longitude = parseFloat(photonData.features[0].geometry.coordinates[0]);
              } else {
                setModalError(`Could not find map coordinates for "${stop.name}". Please try adding more details like the area name.`);
                setModalMsg('');
                return;
              }
            }
          } catch (err) {
            setModalError(`Network error resolving coordinates for "${stop.name}".`);
            setModalMsg('');
            return;
          }
        }
      }

      // Now that all GPS coordinates are resolved, create the route!
      const res = await api.createRoute(newRoute);

      for (let i = 0; i < resolvedStops.length; i++) {
        const stop = resolvedStops[i];
        await api.addBoardingPoint(res.routeId || res.id, {
          name: stop.name,
          latitude: stop.latitude,
          longitude: stop.longitude,
          timeOffsetMinutes: i * 5 // Automatically estimate time
        });
      }

      setModalMsg('✅ Route and all coordinates automatically mapped and saved!');
      setTimeout(() => {
        setShowRouteModal(false);
        setModalMsg('');
        setRouteStops([{ name: '', latitude: '', longitude: '' }]);
        setNewRoute({ routeName: '', destination: 'KG Reddy College of Engineering & Technology, Moinabad', destLatitude: 17.3208, destLongitude: 78.2429 });
        loadAdminData();
      }, 1500);
    } catch (err) {
      setModalError(err.message || 'Failed to create route');
      setModalMsg('');
    }
  };

  const handleDeleteRoute = async (routeId) => {
    if (!confirm('Are you sure you want to delete this route? This will remove all associated stops.')) return;
    try {
      if (api.deleteRoute) {
        await api.deleteRoute(routeId);
      }
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Failed to delete route');
    }
  };

  // ✅ ADDED: DELETE STOP LOGIC
  const handleDeleteStop = async (routeId, stopId) => {
    if (!confirm('Are you sure you want to remove this stop from the route?')) return;
    try {
      if (api.deleteBoardingPoint) {
        await api.deleteBoardingPoint(routeId, stopId);
      }
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Failed to remove stop');
    }
  };

  // ✅ ADDED: DELETE DRIVER LOGIC
  const handleDeleteDriver = async (driverId) => {
    if (!confirm('Are you sure you want to permanently delete this driver account?')) return;
    try {
      if (api.deleteDriver) {
        await api.deleteDriver(driverId);
      }
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Failed to delete driver');
    }
  };

  const handleCreateBusSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    try {
      await api.createBus(newBus);
      setModalMsg('Bus registered in transport fleet successfully!');
      setTimeout(() => {
        setShowBusModal(false);
        setModalMsg('');
        loadAdminData();
      }, 1200);
    } catch (err) {
      setModalError(err.message || 'Failed to create bus');
    }
  };

  const handleDeleteBus = async (busId) => {
    if (!confirm('Are you sure you want to remove this bus from fleet?')) return;
    try {
      if (api.deleteBus) {
        await api.deleteBus(busId);
      }
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Failed to delete bus');
    }
  };

  const handleCreateDriverSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    try {
      await api.createDriver(newDriver);
      setModalMsg('Driver provisioned successfully!');
      setTimeout(() => {
        setShowDriverModal(false);
        setModalMsg('');
        loadAdminData();
      }, 1200);
    } catch (err) {
      setModalError(err.message || 'Failed to create driver');
    }
  };

  const navItems = [
    { id: 'overview', label: 'Dashboard' },
    { id: 'pending', label: `Pending Approvals (${overview?.pendingStudents || 0})` },
    { id: 'students', label: 'Students' },
    { id: 'drivers', label: 'Drivers' },
    { id: 'buses', label: 'Buses' },
    { id: 'routes', label: 'Routes & Stops' }
  ];

  if (loading && !overview) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }}>
        <RefreshCw className="spin" size={32} color="#2563EB" />
        <p style={{ marginTop: '1rem' }}>Loading Transport Office Console...</p>
      </div>
    );
  }

  return (
    <div className="page-container" onClick={() => setActiveDropdownIndex(null)}>
      {/* Title Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0F172A' }}>
            Transport Office Administration
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#64748B' }}>
            KG Reddy College of Engineering & Technology Transport Management System
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button onClick={() => setShowRouteModal(true)} className="btn btn-outline" style={{ fontSize: '0.8rem' }}>
            + Add Route with Stops
          </button>
          <button onClick={() => setShowBusModal(true)} className="btn btn-outline" style={{ fontSize: '0.8rem' }}>
            + Add Bus
          </button>
          <button onClick={() => setShowDriverModal(true)} className="btn btn-primary" style={{ fontSize: '0.8rem' }}>
            <UserPlus size={16} /> Add Driver
          </button>
        </div>
      </div>

      {/* Admin Nav Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid #E2E8F0' }}>
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            style={{
              padding: '0.55rem 1rem',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.85rem',
              whiteSpace: 'nowrap',
              background: activeTab === item.id ? '#2563EB' : 'transparent',
              color: activeTab === item.id ? '#FFFFFF' : '#64748B'
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid-3" style={{ marginBottom: '1.5rem' }}>
          <div className="card" style={{ borderLeft: '4px solid #F59E0B' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Pending Registrations</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#F59E0B', margin: '0.3rem 0' }}>
              {overview?.pendingStudents || 0}
            </div>
            <span style={{ fontSize: '0.75rem', color: '#B45309', fontWeight: 600 }}>Awaiting Route Assignment</span>
          </div>

          <div className="card" style={{ borderLeft: '4px solid #2563EB' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Active Buses</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#2563EB', margin: '0.3rem 0' }}>
              {overview?.activeBuses} / {overview?.totalBuses}
            </div>
            <span style={{ fontSize: '0.75rem', color: '#10B981', fontWeight: 600 }}>Operational Fleet</span>
          </div>

          <div className="card" style={{ borderLeft: '4px solid #10B981' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Active Drivers</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10B981', margin: '0.3rem 0' }}>
              {overview?.activeDrivers} / {overview?.totalDrivers}
            </div>
            <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Authorized Drivers</span>
          </div>
        </div>
      )}

      {/* PENDING APPROVALS QUEUE */}
      {(activeTab === 'pending' || activeTab === 'overview') && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Clock size={20} color="#F59E0B" />
              Pending Student Approval Queue
            </h3>
            <span className="badge badge-warning">{pendingStudents.length} Pending</span>
          </div>

          {pendingStudents.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>
              No pending student registrations waiting for approval.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', color: '#64748B' }}>
                    <th style={{ padding: '0.75rem' }}>College ID</th>
                    <th style={{ padding: '0.75rem' }}>Student Name</th>
                    <th style={{ padding: '0.75rem' }}>Email / Phone</th>
                    <th style={{ padding: '0.75rem' }}>Assign Route</th>
                    <th style={{ padding: '0.75rem' }}>Assign Boarding Point</th>
                    <th style={{ padding: '0.75rem' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingStudents.map((std) => {
                    const selRoute = approvals[std.id]?.assignedRouteId || (routes[0]?.id || '');
                    const availableBps = routes.find(r => r.id === selRoute)?.boardingPoints || [];
                    const selBp = approvals[std.id]?.boardingPointId || (availableBps[0]?.id || '');

                    return (
                      <tr key={std.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                        <td style={{ padding: '0.75rem', fontWeight: 700 }}>{std.collegeId}</td>
                        <td style={{ padding: '0.75rem', fontWeight: 600 }}>{std.name}</td>
                        <td style={{ padding: '0.75rem', color: '#64748B' }}>{std.email}<br />{std.phone}</td>
                        <td style={{ padding: '0.75rem' }}>
                          <select
                            className="form-select"
                            style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                            value={selRoute}
                            onChange={(e) => {
                              const newRouteId = e.target.value;
                              const bps = routes.find(r => r.id === newRouteId)?.boardingPoints || [];
                              setApprovals({
                                ...approvals,
                                [std.id]: {
                                  assignedRouteId: newRouteId,
                                  boardingPointId: bps[0]?.id || ''
                                }
                              });
                            }}
                          >
                            <option value="">Select Route</option>
                            {routes.map(r => (
                              <option key={r.id} value={r.id}>{r.routeName}</option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <select
                            className="form-select"
                            style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                            value={selBp}
                            onChange={(e) => {
                              setApprovals({
                                ...approvals,
                                [std.id]: {
                                  ...approvals[std.id],
                                  assignedRouteId: selRoute,
                                  boardingPointId: e.target.value
                                }
                              });
                            }}
                          >
                            <option value="">Select Stop</option>
                            {availableBps.map(bp => (
                              <option key={bp.id} value={bp.id}>{bp.name}</option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              onClick={() => {
                                if (!approvals[std.id]) {
                                  approvals[std.id] = { assignedRouteId: selRoute, boardingPointId: selBp };
                                }
                                handleApproveStudent(std.id);
                              }}
                              className="btn btn-primary"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button
                              onClick={() => handleDeleteOrRejectStudent(std.id)}
                              className="btn btn-outline"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', color: '#DC2626', borderColor: '#FCA5A5' }}
                              title="Delete/Reject Student"
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ACTIVE STUDENTS DIRECTORY */}
      {activeTab === 'students' && (
        <div className="card">
          <h3 style={{ fontWeight: 800, fontSize: '1.1rem', marginBottom: '1rem' }}>Active Approved Students</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', color: '#64748B' }}>
                  <th style={{ padding: '0.75rem' }}>College ID</th>
                  <th style={{ padding: '0.75rem' }}>Name</th>
                  <th style={{ padding: '0.75rem' }}>Email / Phone</th>
                  <th style={{ padding: '0.75rem' }}>Assigned Route</th>
                  <th style={{ padding: '0.75rem' }}>Boarding Point</th>
                  <th style={{ padding: '0.75rem' }}>Status</th>
                  <th style={{ padding: '0.75rem' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.75rem', fontWeight: 700 }}>{s.collegeId}</td>
                    <td style={{ padding: '0.75rem', fontWeight: 600 }}>{s.name}</td>
                    <td style={{ padding: '0.75rem', color: '#64748B' }}>{s.email}<br />{s.phone}</td>
                    <td style={{ padding: '0.75rem' }}>{s.routeName || 'Unassigned'}</td>
                    <td style={{ padding: '0.75rem' }}>{s.boardingPointName || 'Unassigned'}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <span className={`badge ${s.status === 'active' ? 'badge-active' : 'badge-warning'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      <button
                        onClick={() => handleDeleteOrRejectStudent(s.id)}
                        className="btn btn-outline"
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', color: '#DC2626', borderColor: '#FCA5A5' }}
                        title="Delete Student"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DRIVERS DIRECTORY */}
      {activeTab === 'drivers' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ fontWeight: 800, fontSize: '1.1rem' }}>Managed Drivers Directory</h3>
            <button onClick={() => setShowDriverModal(true)} className="btn btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>
              + Provision New Driver
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', color: '#64748B' }}>
                  <th style={{ padding: '0.75rem' }}>Driver ID</th>
                  <th style={{ padding: '0.75rem' }}>Driver Name</th>
                  <th style={{ padding: '0.75rem' }}>Email / Phone</th>
                  <th style={{ padding: '0.75rem' }}>Assigned Bus</th>
                  <th style={{ padding: '0.75rem' }}>Assigned Route</th>
                  <th style={{ padding: '0.75rem' }}>Status</th>
                  <th style={{ padding: '0.75rem' }}>Actions</th> {/* ✅ ADDED ACTIONS COLUMN */}
                </tr>
              </thead>
              <tbody>
                {drivers.map((drv) => (
                  <tr key={drv.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.75rem', fontWeight: 700 }}>{drv.driverId}</td>
                    <td style={{ padding: '0.75rem', fontWeight: 600 }}>{drv.name}</td>
                    <td style={{ padding: '0.75rem', color: '#64748B' }}>{drv.email}<br />{drv.phone}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <span className="badge badge-blue">{drv.busNumber || 'Unassigned'}</span>
                    </td>
                    <td style={{ padding: '0.75rem' }}>{drv.routeName || 'Unassigned'}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <span className={`badge ${drv.active ? 'badge-active' : 'badge-danger'}`}>
                        {drv.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {/* ✅ ADDED DELETE BUTTON FOR DRIVERS */}
                    <td style={{ padding: '0.75rem' }}>
                      <button
                        onClick={() => handleDeleteDriver(drv.id)}
                        className="btn btn-outline"
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', color: '#DC2626', borderColor: '#FCA5A5' }}
                        title="Delete Driver"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BUSES DIRECTORY */}
      {activeTab === 'buses' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ fontWeight: 800, fontSize: '1.1rem' }}>Transport Fleet Buses</h3>
            <button onClick={() => setShowBusModal(true)} className="btn btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>
              + Add Bus
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0' }}>
                  <th style={{ padding: '0.75rem' }}>Bus No.</th>
                  <th style={{ padding: '0.75rem' }}>Registration</th>
                  <th style={{ padding: '0.75rem' }}>Assigned Route</th>
                  <th style={{ padding: '0.75rem' }}>Assigned Driver</th>
                  <th style={{ padding: '0.75rem' }}>Status</th>
                  <th style={{ padding: '0.75rem' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {buses.map((b) => (
                  <tr key={b.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.75rem', fontWeight: 700 }}>{b.busNumber}</td>
                    <td style={{ padding: '0.75rem' }}>{b.registrationNumber}</td>
                    <td style={{ padding: '0.75rem' }}>{b.routeName || 'Unassigned'}</td>
                    <td style={{ padding: '0.75rem' }}>{b.driverName || 'Unassigned'}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <span className="badge badge-active">{b.status}</span>
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      <button
                        onClick={() => handleDeleteBus(b.id)}
                        className="btn btn-outline"
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', color: '#DC2626' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROUTES DIRECTORY WITH PASSED DELETE PROPS */}
      {activeTab === 'routes' && (
        <AllRoutesPage
          onDeleteRoute={handleDeleteRoute}
          onDeleteStop={handleDeleteStop}
        />
      )}

      {/* MODAL: CREATE ROUTE WITH AUTO-ANALYZER */}
      {showRouteModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(5px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: '#FFFFFF', borderRadius: '20px', maxWidth: '620px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '2rem', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ fontWeight: 800, fontSize: '1.25rem', margin: 0 }}>Add Route with Exact Stops</h2>
              <button onClick={() => setShowRouteModal(false)} className="btn btn-outline" style={{ padding: '0.2rem 0.5rem' }}>✕</button>
            </div>

            {modalError && <div style={{ color: '#DC2626', background: '#FEE2E2', padding: '0.8rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem', fontWeight: 600 }}>{modalError}</div>}
            {modalMsg && <div style={{ color: '#065F46', background: '#D1FAE5', padding: '0.8rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem', fontWeight: 600 }}>{modalMsg}</div>}

            <form onSubmit={handleCreateRouteSubmit}>
              <div className="form-group">
                <label className="form-label">Route Name / Code</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Route 04 - Manikonda → Campus"
                  value={newRoute.routeName}
                  onChange={(e) => setNewRoute({ ...newRoute, routeName: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Final Destination</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="KG Reddy College, Moinabad"
                  value={newRoute.destination}
                  onChange={(e) => setNewRoute({ ...newRoute, destination: e.target.value })}
                  required
                />
              </div>

              {/* DYNAMIC MULTI-STOPS LIST */}
              <div style={{ marginTop: '1.5rem', marginBottom: '1.5rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <label className="form-label" style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem' }}>
                    All Sequential Stops ({routeStops.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleAddStopField}
                    className="btn btn-outline"
                    style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', fontWeight: 600 }}
                  >
                    + Add Another Stop
                  </button>
                </div>

                {routeStops.map((stop, idx) => (
                  <div key={idx} style={{ background: '#F8FAFC', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', marginBottom: '0.75rem', position: 'relative' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#2563EB', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={14} /> Stop #{idx + 1}
                      </span>
                      {routeStops.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStopField(idx)}
                          style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer', padding: '2px' }}
                          title="Remove Stop"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>

                    <div style={{ position: 'relative', width: '100%' }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Search local database or live map..."
                        value={stop.name}
                        onChange={(e) => handleSearchPlace(idx, e.target.value)}
                        onFocus={() => {
                          setActiveDropdownIndex(idx);
                          if (stop.name) handleSearchPlace(idx, stop.name);
                        }}
                        required
                        style={{ width: '100%', fontSize: '0.85rem' }}
                      />

                      {activeDropdownIndex === idx && stopSuggestions[idx] && stopSuggestions[idx].length > 0 && (
                        <div style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          right: 0,
                          background: '#FFFFFF',
                          borderRadius: '12px',
                          boxShadow: '0 25px 30px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2)',
                          border: '2px solid #2563EB',
                          zIndex: 999999,
                          maxHeight: '260px',
                          overflowY: 'auto'
                        }}>
                          {stopSuggestions[idx].map((place, pIdx) => (
                            <div
                              key={pIdx}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectPlace(idx, place);
                              }}
                              style={{
                                padding: '0.7rem 0.9rem',
                                fontSize: '0.83rem',
                                borderBottom: '1px solid #F1F5F9',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = '#EFF6FF';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = '#FFFFFF';
                              }}
                            >
                              <MapPin size={17} color="#2563EB" style={{ flexShrink: 0 }} />
                              <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 700, color: '#0F172A' }}>{place.display_name}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {stop.latitude && stop.longitude ? (
                      <div style={{ fontSize: '0.75rem', color: '#059669', marginTop: '6px', fontWeight: 700 }}>
                        ✓ Analysed GPS Match: {typeof stop.latitude === 'number' ? stop.latitude.toFixed(4) : stop.latitude}, {typeof stop.longitude === 'number' ? stop.longitude.toFixed(4) : stop.longitude}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.75rem', color: '#F59E0B', marginTop: '6px', fontWeight: 700 }}>
                        ⚡ GPS will auto-calculate when you click Create
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button type="submit" className="btn btn-primary btn-full btn-lg">
                Create Route With Analyzed Stops
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE BUS */}
      {showBusModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(5px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: '#FFFFFF', borderRadius: '20px', maxWidth: '450px', width: '100%', padding: '2rem' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ fontWeight: 800, fontSize: '1.2rem' }}>Add Bus to Fleet</h2>
              <button onClick={() => setShowBusModal(false)} className="btn btn-outline" style={{ padding: '0.2rem 0.5rem' }}>✕</button>
            </div>

            {modalError && <div style={{ color: '#DC2626', background: '#FEE2E2', padding: '0.5rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem' }}>{modalError}</div>}
            {modalMsg && <div style={{ color: '#065F46', background: '#D1FAE5', padding: '0.5rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem' }}>{modalMsg}</div>}

            <form onSubmit={handleCreateBusSubmit}>
              <div className="form-group">
                <label className="form-label">Bus Number</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Bus 08"
                  value={newBus.busNumber}
                  onChange={(e) => setNewBus({ ...newBus, busNumber: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Registration Number</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="TS 09 UB 1008"
                  value={newBus.registrationNumber}
                  onChange={(e) => setNewBus({ ...newBus, registrationNumber: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Assign Route</label>
                <select
                  className="form-select"
                  value={newBus.assignedRouteId}
                  onChange={(e) => setNewBus({ ...newBus, assignedRouteId: e.target.value })}
                >
                  <option value="">Select Route</option>
                  {routes.map(r => (
                    <option key={r.id} value={r.id}>{r.routeName}</option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn btn-primary btn-full btn-lg" style={{ marginTop: '1rem' }}>
                Save Bus Record
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE DRIVER */}
      {showDriverModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(5px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: '#FFFFFF', borderRadius: '20px', maxWidth: '500px', width: '100%', padding: '2rem' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ fontWeight: 800, fontSize: '1.2rem' }}>Provision Driver Account</h2>
              <button onClick={() => setShowDriverModal(false)} className="btn btn-outline" style={{ padding: '0.2rem 0.5rem' }}>✕</button>
            </div>

            {modalError && <div style={{ color: '#DC2626', background: '#FEE2E2', padding: '0.5rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem' }}>{modalError}</div>}
            {modalMsg && <div style={{ color: '#065F46', background: '#D1FAE5', padding: '0.5rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem' }}>{modalMsg}</div>}

            <form onSubmit={handleCreateDriverSubmit}>
              <div className="form-group">
                <label className="form-label">Driver Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Ramesh Kumar"
                  value={newDriver.name}
                  onChange={(e) => setNewDriver({ ...newDriver, name: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="form-group">
                  <label className="form-label">Driver ID</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="DRV-101"
                    value={newDriver.driverId}
                    onChange={(e) => setNewDriver({ ...newDriver, driverId: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="+91 9876543211"
                    value={newDriver.phone}
                    onChange={(e) => setNewDriver({ ...newDriver, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="driver@kgr.ac.in"
                  value={newDriver.email}
                  onChange={(e) => setNewDriver({ ...newDriver, email: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Temporary Password</label>
                <input
                  type="password"
                  className="form-input"
                  value={newDriver.password}
                  onChange={(e) => setNewDriver({ ...newDriver, password: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Assign Bus</label>
                <select
                  className="form-select"
                  value={newDriver.assignedBusId}
                  onChange={(e) => setNewDriver({ ...newDriver, assignedBusId: e.target.value })}
                >
                  <option value="">Select Bus</option>
                  {buses.map(b => (
                    <option key={b.id} value={b.id}>{b.busNumber} ({b.registrationNumber})</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Assign Route</label>
                <select
                  className="form-select"
                  value={newDriver.assignedRouteId}
                  onChange={(e) => setNewDriver({ ...newDriver, assignedRouteId: e.target.value })}
                >
                  <option value="">Select Route</option>
                  {routes.map(r => (
                    <option key={r.id} value={r.id}>{r.routeName}</option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn btn-primary btn-full btn-lg" style={{ marginTop: '1rem' }}>
                Create Authorized Driver Account
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}