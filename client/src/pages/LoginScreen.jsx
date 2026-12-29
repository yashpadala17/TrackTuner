import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import TrackTunerLogo from '../components/TrackTunerLogo';
import { User, Bus, Shield, AlertCircle, Clock, ArrowRight } from 'lucide-react';

export default function LoginScreen() {
  const { login, registerStudent, resetPassword, error } = useAuth();

  const [isRegistering, setIsRegistering] = useState(false);
  const [selectedRole, setSelectedRole] = useState('student');
  const [localError, setLocalError] = useState('');
  const [regSuccessMsg, setRegSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login Form State
  const [loginData, setLoginData] = useState({
    emailOrPhone: '',
    password: ''
  });

  // Student Registration Form State
  const [regData, setRegData] = useState({
    name: '',
    collegeId: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setRegSuccessMsg('');
    if (!loginData.emailOrPhone || !loginData.password) {
      setLocalError('Please enter Email/Phone and Password');
      return;
    }
    setSubmitting(true);
    try {
      await login({
        emailOrPhone: loginData.emailOrPhone,
        password: loginData.password,
        role: selectedRole
      });
    } catch (err) {
      setLocalError(err.message || 'Login failed. Check your credentials and role.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setLocalError('');
    setRegSuccessMsg('');
    if (!loginData.emailOrPhone || !loginData.emailOrPhone.includes('@')) {
      setLocalError('Please enter your valid registered email address in the field above first.');
      return;
    }
    try {
      const res = await resetPassword(loginData.emailOrPhone);
      setRegSuccessMsg(res.message || 'Password reset link sent to your email.');
    } catch (err) {
      setLocalError(err.message || 'Failed to send password reset email');
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setRegSuccessMsg('');
    if (regData.password !== regData.confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerStudent(regData);
      setRegSuccessMsg(res.message || 'Registration successful. Your account is waiting for Transport Office approval.');
      setRegData({
        name: '',
        collegeId: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: ''
      });
    } catch (err) {
      setLocalError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 50%, #1E40AF 100%)',
      padding: '1.5rem 1rem'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '460px',
        background: '#FFFFFF',
        borderRadius: '24px',
        padding: '2.5rem 2rem',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
        border: '1px solid rgba(255, 255, 255, 0.2)'
      }}>

        {/* Branding Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <TrackTunerLogo size={54} className="mb-2" />
          <p style={{ fontSize: '0.85rem', color: '#64748B', marginTop: '0.5rem' }}>
            Campus Transportation & Live Bus Tracking Portal
          </p>
        </div>

        {/* Form Toggle Tabs */}
        <div style={{
          display: 'flex',
          background: '#F1F5F9',
          borderRadius: '12px',
          padding: '4px',
          marginBottom: '1.75rem'
        }}>
          <button
            type="button"
            onClick={() => { setIsRegistering(false); setLocalError(''); setRegSuccessMsg(''); }}
            style={{
              flex: 1,
              padding: '0.6rem',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.9rem',
              background: !isRegistering ? '#FFFFFF' : 'transparent',
              color: !isRegistering ? '#2563EB' : '#64748B',
              boxShadow: !isRegistering ? '0 2px 4px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setIsRegistering(true); setLocalError(''); setRegSuccessMsg(''); }}
            style={{
              flex: 1,
              padding: '0.6rem',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.9rem',
              background: isRegistering ? '#FFFFFF' : 'transparent',
              color: isRegistering ? '#2563EB' : '#64748B',
              boxShadow: isRegistering ? '0 2px 4px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            Student Register
          </button>
        </div>

        {(localError || error) && (
          <div style={{
            background: '#FEE2E2',
            border: '1px solid #FCA5A5',
            color: '#B91C1C',
            borderRadius: '10px',
            padding: '0.75rem 1rem',
            fontSize: '0.85rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <AlertCircle size={18} />
            <span>{localError || error}</span>
          </div>
        )}

        {regSuccessMsg && (
          <div style={{
            background: '#FEF3C7',
            border: '1px solid #FCD34D',
            color: '#92400E',
            borderRadius: '10px',
            padding: '0.85rem 1rem',
            fontSize: '0.85rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem'
          }}>
            <Clock size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{regSuccessMsg}</span>
          </div>
        )}

        {!isRegistering ? (
          <form onSubmit={handleLoginSubmit}>
            <div className="form-group">
              <label className="form-label">Select Account Role</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                {[
                  { id: 'student', label: 'Student', icon: User },
                  { id: 'driver', label: 'Driver', icon: Bus },
                  { id: 'admin', label: 'Admin', icon: Shield }
                ].map((roleItem) => {
                  const Icon = roleItem.icon;
                  const isSel = selectedRole === roleItem.id;
                  return (
                    <button
                      key={roleItem.id}
                      type="button"
                      onClick={() => setSelectedRole(roleItem.id)}
                      style={{
                        padding: '0.65rem 0.25rem',
                        borderRadius: '10px',
                        border: isSel ? '2px solid #2563EB' : '1px solid #E2E8F0',
                        background: isSel ? '#EFF6FF' : '#FFFFFF',
                        color: isSel ? '#2563EB' : '#64748B',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontSize: '0.8rem',
                        fontWeight: 700
                      }}
                    >
                      <Icon size={18} />
                      {roleItem.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Email or Phone Number</label>
              <input
                type="text"
                className="form-input"
                placeholder={selectedRole === 'student' ? 'student@kgr.ac.in' : selectedRole === 'driver' ? 'driver@kgr.ac.in' : 'admin@kgr.ac.in'}
                value={loginData.emailOrPhone}
                onChange={(e) => setLoginData({ ...loginData, emailOrPhone: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">Password</label>
                <a href="#forgot" onClick={handleForgotPassword} style={{ fontSize: '0.75rem', color: '#2563EB', fontWeight: 600 }}>
                  Forgot password?
                </a>
              </div>
              <input
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={loginData.password}
                onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={submitting} style={{ marginTop: '1rem' }}>
              {submitting ? 'Authenticating...' : 'Sign In'}
              <ArrowRight size={18} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit}>
            <div style={{ background: '#EFF6FF', borderRadius: '10px', padding: '0.6rem 0.75rem', fontSize: '0.75rem', color: '#1E40AF', marginBottom: '1rem' }}>
              ℹ️ Drivers & Admins are registered directly by Transport Office. Students can self-register below.
            </div>

            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Sai Teja"
                value={regData.name}
                onChange={(e) => setRegData({ ...regData, name: e.target.value })}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label">College ID</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="21KGR001"
                  value={regData.collegeId}
                  onChange={(e) => setRegData({ ...regData, collegeId: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="+91 9876543210"
                  value={regData.phone}
                  onChange={(e) => setRegData({ ...regData, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="form-input"
                placeholder="student@kgr.ac.in"
                value={regData.email}
                onChange={(e) => setRegData({ ...regData, email: e.target.value })}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={regData.password}
                  onChange={(e) => setRegData({ ...regData, password: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={regData.confirmPassword}
                  onChange={(e) => setRegData({ ...regData, confirmPassword: e.target.value })}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={submitting} style={{ marginTop: '0.5rem' }}>
              {submitting ? 'Creating Account...' : 'Register Student Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}