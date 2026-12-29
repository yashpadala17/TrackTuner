import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getDb } from './db.js';

import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import driverRoutes from './routes/drivers.js';
import adminRoutes from './routes/admin.js';
import parentRoutes from './routes/parents.js';
import routeRoutes from './routes/routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Initialize SQLite Database
getDb()
  .then(() => console.log('TrackTuner SQLite Database initialized successfully.'))
  .catch(err => console.error('Database connection error:', err));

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

app.listen(PORT, () => {
  console.log(`TrackTuner server running on http://localhost:${PORT}`);
});
