import express from 'express';
import { getDb } from '../db.js';

const router = express.Router();

// GET all routes with full boarding points list and assigned bus/driver info
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const routes = await db.all(`
      SELECT r.*, 
             b.busNumber, b.registrationNumber, b.status as busStatus, b.lastLatitude, b.lastLongitude, b.lastLocationTime,
             u.name as driverName, u.phone as driverPhone
      FROM routes r
      LEFT JOIN buses b ON r.id = b.assignedRouteId
      LEFT JOIN drivers d ON b.assignedDriverId = d.id
      LEFT JOIN users u ON d.userId = u.id
    `);

    for (const route of routes) {
      route.boardingPoints = await db.all(`
        SELECT * FROM boardingPoints
        WHERE routeId = ?
        ORDER BY sequence ASC
      `, [route.id]);
    }

    res.json({ routes });
  } catch (err) {
    console.error('Error fetching routes:', err);
    res.status(500).json({ error: 'Failed to fetch routes' });
  }
});

// GET single route by ID
router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const route = await db.get(`
      SELECT r.*, 
             b.busNumber, b.registrationNumber, b.status as busStatus, b.lastLatitude, b.lastLongitude, b.lastLocationTime,
             u.name as driverName, u.phone as driverPhone
      FROM routes r
      LEFT JOIN buses b ON r.id = b.assignedRouteId
      LEFT JOIN drivers d ON b.assignedDriverId = d.id
      LEFT JOIN users u ON d.userId = u.id
      WHERE r.id = ?
    `, [req.params.id]);

    if (!route) {
      return res.status(404).json({ error: 'Route not found' });
    }

    route.boardingPoints = await db.all(`
      SELECT * FROM boardingPoints
      WHERE routeId = ?
      ORDER BY sequence ASC
    `, [route.id]);

    res.json({ route });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch route details' });
  }
});

export default router;
