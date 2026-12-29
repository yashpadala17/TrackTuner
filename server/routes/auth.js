import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../db.js';
import { JWT_SECRET, authenticateToken } from '../authMiddleware.js';
import { verifyFirebaseToken, isFirebaseAdminConfigured } from '../firebaseAdmin.js';

const router = express.Router();

// Student Registration Endpoint (Self-registration)
router.post('/register', async (req, res) => {
  try {
    const { name, collegeId, email, phone, password, confirmPassword, idToken } = req.body;

    if (!name || !collegeId || !email) {
      return res.status(400).json({ error: 'Name, College ID, and Email are required' });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const db = await getDb();

    // Check existing email or collegeId
    const existingUser = await db.get(`SELECT id FROM users WHERE LOWER(email) = ?`, [cleanEmail]);
    if (existingUser) {
      return res.status(400).json({ error: 'Email is already registered' });
    }

    const existingStudent = await db.get(`SELECT id FROM students WHERE collegeId = ?`, [collegeId.trim()]);
    if (existingStudent) {
      return res.status(400).json({ error: 'College ID is already registered' });
    }

    // Verify Firebase ID token server-side when Firebase Admin is configured
    let verifiedFirebaseUser = null;
    if (idToken && isFirebaseAdminConfigured()) {
      verifiedFirebaseUser = await verifyFirebaseToken(idToken);
      if (!verifiedFirebaseUser) {
        return res.status(401).json({ error: 'Invalid or expired Firebase authentication token' });
      }
      if (verifiedFirebaseUser.email && verifiedFirebaseUser.email.toLowerCase() !== cleanEmail) {
        return res.status(403).json({ error: 'Firebase token email does not match registration email' });
      }
    }

    // Never trust unverified client-supplied firebaseUid; require password if not verified via Firebase
    if (!verifiedFirebaseUser && !password) {
      return res.status(400).json({ error: 'Password is required for registration' });
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : 'FIREBASE_AUTH_USER';
    const userId = verifiedFirebaseUser ? verifiedFirebaseUser.uid : ('user_' + crypto.randomUUID());
    const studentId = 'std_' + crypto.randomUUID().slice(0, 12);

    // Create user with status 'pending' (requires Admin approval)
    await db.run(
      `INSERT INTO users (id, name, email, phone, role, status, passwordHash) VALUES (?, ?, ?, ?, 'student', 'pending', ?)`,
      [userId, name.trim(), cleanEmail, phone || '', passwordHash]
    );

    // Create student record with routeId = null, boardingPointId = null
    await db.run(
      `INSERT INTO students (id, userId, collegeId, assignedRouteId, boardingPointId, status) VALUES (?, ?, ?, NULL, NULL, 'pending')`,
      [studentId, userId, collegeId.trim()]
    );

    res.status(201).json({
      message: 'Registration successful. Your account is waiting for Transport Office approval.'
    });

  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// Role-Based Login Endpoint
router.post('/login', async (req, res) => {
  try {
    const { emailOrPhone, password, role, idToken } = req.body;

    if (!emailOrPhone || !role) {
      return res.status(400).json({ error: 'Email/Phone and Role are required' });
    }

    const db = await getDb();
    const cleanEmail = emailOrPhone.toLowerCase().trim();

    let user = null;
    let authenticatedViaFirebase = false;

    // 1. If a Firebase ID token is provided and Firebase Admin is configured, verify it server-side
    if (idToken && isFirebaseAdminConfigured()) {
      const decodedToken = await verifyFirebaseToken(idToken);
      if (decodedToken) {
        const tokenEmail = (decodedToken.email || '').toLowerCase().trim();
        user = await db.get(
          `SELECT * FROM users WHERE id = ? OR (? != '' AND LOWER(email) = ?)`,
          [decodedToken.uid, tokenEmail, tokenEmail]
        );
        if (!user) {
          return res.status(401).json({ error: 'Invalid email/phone or password' });
        }
        authenticatedViaFirebase = true;
      } else if (!password) {
        return res.status(401).json({ error: 'Invalid or expired Firebase authentication token' });
      }
    }

    // 2. Fallback to strict local password verification (never skip password based on raw client firebaseUid)
    if (!authenticatedViaFirebase) {
      user = await db.get(
        `SELECT * FROM users WHERE LOWER(email) = ? OR phone = ?`,
        [cleanEmail, emailOrPhone.trim()]
      );

      if (!user || !password) {
        return res.status(401).json({ error: 'Invalid email/phone or password' });
      }

      if (user.passwordHash === 'FIREBASE_AUTH_USER') {
        return res.status(401).json({ error: 'This account requires Firebase authentication. Please contact Transport Office.' });
      }

      const isValid = await bcrypt.compare(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid email/phone or password' });
      }
    }

    // STRICT ROLE CHECK: Verify requested UI role against backend database role
    if (user.role !== role) {
      return res.status(403).json({ error: 'Your account does not have permission for this role.' });
    }

    // ACCOUNT STATUS CHECK
    if (user.status === 'pending') {
      return res.status(403).json({ error: 'Your account is waiting for Transport Office approval.' });
    }

    if (user.status === 'deactivated') {
      return res.status(403).json({ error: 'Your account has been deactivated.' });
    }

    // Load role specific profile data
    let roleProfile = null;
    if (role === 'student') {
      roleProfile = await db.get(`
        SELECT s.*, r.routeName, bp.name as boardingPointName, bp.latitude as bpLat, bp.longitude as bpLng
        FROM students s
        LEFT JOIN routes r ON s.assignedRouteId = r.id
        LEFT JOIN boardingPoints bp ON s.boardingPointId = bp.id
        WHERE s.userId = ?
      `, [user.id]);
    } else if (role === 'driver') {
      roleProfile = await db.get(`
        SELECT d.*, b.busNumber, b.registrationNumber, b.status as busStatus, r.routeName
        FROM drivers d
        LEFT JOIN buses b ON d.assignedBusId = b.id
        LEFT JOIN routes r ON d.assignedRouteId = r.id
        WHERE d.userId = ? AND d.active = 1
      `, [user.id]);

      if (!roleProfile) {
        return res.status(403).json({ error: 'Driver account is not active or not authorized by Transport Office.' });
      }
    } else if (role === 'admin') {
      roleProfile = await db.get(`SELECT * FROM admins WHERE userId = ?`, [user.id]);
    } else if (role === 'parent') {
      roleProfile = await db.get(`SELECT * FROM parents WHERE userId = ?`, [user.id]);
    }

    if (!JWT_SECRET) {
      return res.status(500).json({ error: 'Server authentication is not configured (missing JWT_SECRET).' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        preferredLanguage: user.preferredLanguage,
        roleProfile
      }
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Current User Profile Verification
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    const user = await db.get(`SELECT id, name, email, phone, role, status, preferredLanguage, createdAt FROM users WHERE id = ?`, [req.user.id]);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    let roleProfile = null;
    if (user.role === 'student') {
      roleProfile = await db.get(`
        SELECT s.*, r.routeName, bp.name as boardingPointName, bp.latitude as bpLat, bp.longitude as bpLng
        FROM students s
        LEFT JOIN routes r ON s.assignedRouteId = r.id
        LEFT JOIN boardingPoints bp ON s.boardingPointId = bp.id
        WHERE s.userId = ?
      `, [user.id]);
    } else if (user.role === 'driver') {
      roleProfile = await db.get(`
        SELECT d.*, b.busNumber, b.registrationNumber, b.status as busStatus, r.routeName
        FROM drivers d
        LEFT JOIN buses b ON d.assignedBusId = b.id
        LEFT JOIN routes r ON d.assignedRouteId = r.id
        WHERE d.userId = ?
      `, [user.id]);
    } else if (user.role === 'admin') {
      roleProfile = await db.get(`SELECT * FROM admins WHERE userId = ?`, [user.id]);
    } else if (user.role === 'parent') {
      roleProfile = await db.get(`SELECT * FROM parents WHERE userId = ?`, [user.id]);
    }

    res.json({ user: { ...user, roleProfile } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user context' });
  }
});

export default router;
