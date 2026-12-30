import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDb } from './db.js';

import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import driverRoutes from './routes/drivers.js';
import adminRoutes from './routes/admin.js';
import parentRoutes from './routes/parents.js';
import routeRoutes from './routes/routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Render runs behind a reverse proxy
app.set('trust proxy', 1);

// Configure CORS (always allows same-origin requests, Render external URL, and configured ALLOWED_ORIGIN)
const defaultDevOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
  'http://127.0.0.1:5173'
];
const envOrigins = [
  ...(process.env.ALLOWED_ORIGIN || '').split(','),
  ...(process.env.ALLOWED_ORIGINS || '').split(','),
  process.env.RENDER_EXTERNAL_URL || ''
]
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = process.env.NODE_ENV === 'production'
  ? envOrigins
  : [...new Set([...envOrigins, ...defaultDevOrigins])];

app.use(cors((req, callback) => {
  const origin = req.headers.origin;
  const corsOptions = {
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  };

  // Allow non-browser requests (health checks, curl, server-to-server)
  if (!origin) {
    return callback(null, { ...corsOptions, origin: true });
  }

  const normalizedOrigin = origin.replace(/\/+$/, '');

  // Always allow same-host requests (unified frontend + backend deployment)
  try {
    const originHost = new URL(normalizedOrigin).host;
    if (originHost && req.headers.host && originHost === req.headers.host) {
      return callback(null, { ...corsOptions, origin: true });
    }
  } catch {
    // Fall through to explicit allow-list check
  }

  if (allowedOrigins.includes(normalizedOrigin)) {
    return callback(null, { ...corsOptions, origin: true });
  }

  const corsError = new Error(`CORS policy blocked origin: ${origin}`);
  corsError.status = 403;
  return callback(corsError, { ...corsOptions, origin: false });
}));

app.use(express.json());

// Optional initial admin bootstrap from environment variables (safe for platforms without shell access)
async function seedInitialAdminIfConfigured(db) {
  const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (!adminEmail || !adminPassword) return;

  const existing = await db.get(`SELECT id FROM users WHERE LOWER(email) = ?`, [adminEmail]);
  if (existing) return;

  const adminName = (process.env.ADMIN_NAME || 'System Admin').trim();
  const adminPhone = (process.env.ADMIN_PHONE || '').trim();
  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const userId = 'user_admin_' + crypto.randomUUID();
  const adminId = 'admin_' + crypto.randomUUID().slice(0, 12);

  await db.run(
    `INSERT INTO users (id, name, email, phone, role, status, passwordHash) VALUES (?, ?, ?, ?, 'admin', 'active', ?)`,
    [userId, adminName, adminEmail, adminPhone, passwordHash]
  );
  await db.run(
    `INSERT INTO admins (id, userId) VALUES (?, ?)`,
    [adminId, userId]
  );
  console.log(`Initial admin account provisioned for ${adminEmail} from environment variables.`);
}

// Initialize SQLite Database
getDb()
  .then(async (db) => {
    console.log('TrackTuner SQLite Database initialized successfully.');
    await seedInitialAdminIfConfigured(db);
  })
  .catch((err) => console.error('Database connection error:', err));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/parents', parentRoutes);
app.use('/api/routes', routeRoutes);

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'TrackTuner API',
    institution: 'KG Reddy College of Engineering & Technology',
    timestamp: new Date()
  });
});

// Return 404 JSON for unknown API routes (never return HTML index for /api/*)
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Serve built React frontend (client/dist) on the same domain when available
const clientDistPath = path.resolve(__dirname, '../client/dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');

if (fs.existsSync(clientIndexPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res) => {
    res.sendFile(clientIndexPath);
  });
  console.log(`Serving React frontend build from ${clientDistPath}`);
} else {
  app.get('/', (req, res) => {
    res.json({
      status: 'online',
      app: 'TrackTuner API',
      health: '/api/health',
      note: 'Frontend build (client/dist) not found. Run npm run build to serve the full app.'
    });
  });
}

// Error handler (returns clean JSON for CORS / malformed JSON / unexpected errors)
app.use((err, req, res, next) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  res.status(status).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TrackTuner server running on port ${PORT}`);
});
