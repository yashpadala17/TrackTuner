import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { getDb } from './db.js';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.warn('[Security Warning] JWT_SECRET is not set. Add JWT_SECRET to server/.env.');
}

export async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  if (!JWT_SECRET) {
    return res.status(500).json({ error: 'Server authentication is not configured (missing JWT_SECRET).' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    // Verify current user status and role from database
    const db = await getDb();
    const user = await db.get(`SELECT id, email, role, status FROM users WHERE id = ?`, [decoded.id]);

    if (!user) {
      return res.status(401).json({ error: 'User profile no longer exists' });
    }

    if (user.status === 'pending') {
      return res.status(403).json({ error: 'Your account is waiting for Transport Office approval.' });
    }

    if (user.status === 'deactivated') {
      return res.status(403).json({ error: 'Your account has been deactivated.' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role, // Enforce backend role strictly
      status: user.status
    };

    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthenticated' });
    }
    // Verify database role strictly
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Your account does not have permission for this role.' });
    }
    next();
  };
}

export { JWT_SECRET };
