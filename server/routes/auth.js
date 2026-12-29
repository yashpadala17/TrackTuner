import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../db.js';
import { JWT_SECRET, authenticateToken } from '../authMiddleware.js';

const router = express.Router();

// Student Registration Endpoint (Self-registration)
router.post('/register', async (req, res) => {
  try {
    const { name, collegeId, email, phone, password, confirmPassword, firebaseUid } = req.body;

    if (!name || !collegeId || !email) {
      return res.status(400).json({ error: 'Name, College ID, and Email are required' });
    }

    if (password && confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const db = await getDb();

    // Check existing email or collegeId
    const existingUser = await db.get(`SELECT id FROM users WHERE email = ?`, [email.toLowerCase().trim()]);
    if (existingUser) {
      return res.status(400).json({ error: 'Email is already registered' });
    }

    const existingStudent = await db.get(`SELECT id FROM students WHERE collegeId = ?`, [collegeId.trim()]);
    if (existingStudent) {
      return res.status(400).json({ error: 'College ID is already registered' });
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : 'FIREBASE_AUTH_USER';
    const userId = firebaseUid || ('user_' + Date.now());
    const studentId = 'std_' + Date.now();

    // Create user with status 'pending' (requires Admin approval)
    await db.run(
      `INSERT INTO users (id, name, email, phone, role, status, passwordHash) VALUES (?, ?, ?, ?, 'student', 'pending', ?)`,
      [userId, name.trim(), email.toLowerCase().trim(), phone || '', passwordHash]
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
    const { emailOrPhone, password, role, firebaseUid } = req.body;

    if (!emailOrPhone || !role) {
      return res.status(400).json({ error: 'Email/Phone and Role are required' });
    }

    const db = await getDb();
    const cleanEmail = emailOrPhone.toLowerCase().trim();

    // Query user profile by firebaseUid, email, or phone
    let user = null;
    if (firebaseUid) {
      user = await db.get(`SELECT * FROM users WHERE id = ? OR LOWER(email) = ?`, [firebaseUid, cleanEmail]);
    } else {
      user = await db.get(`SELECT * FROM users WHERE LOWER(email) = ? OR phone = ?`, [cleanEmail, emailOrPhone.trim()]);
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid email/phone or password' });
    }

    // Verify Password if not authenticated via Firebase UID token
    if (!firebaseUid && password) {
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
