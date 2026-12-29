import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getDb } from './db.js';

import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import driverRoutes from './routes/drivers.js';
import adminRoutes from './routes/admin.js';
import parentRoutes from './routes/parents.js';
import routeRoutes from './routes/routes.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Restrict CORS using ALLOWED_ORIGIN (comma-separated list supported)
const defaultDevOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173'
];
const envOrigins = (process.env.ALLOWED_ORIGIN || process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = envOrigins.length > 0
  ? envOrigins
  : (process.env.NODE_ENV === 'production' ? [] : defaultDevOrigins);

app.use(cors({
  origin(origin, callback) {
    // Allow non-browser requests (health checks, curl, server-to-server)
    if (!origin) return callback(null, true);
    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }
    const corsError = new Error(`CORS policy blocked origin: ${origin}`);
    corsError.status = 403;
    return callback(corsError);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Initialize SQLite Database
getDb()
  .then(() => console.log('TrackTuner SQLite Database initialized successfully.'))
  .catch((err) => console.error('Database connection error:', err));

// Root info route
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    app: 'TrackTuner API',
    health: '/api/health'
  });
});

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

// Error handler (returns clean JSON for CORS / malformed JSON / unexpected errors)
app.use((err, req, res, next) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  res.status(status).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`TrackTuner server running on http://localhost:${PORT}`);
});
