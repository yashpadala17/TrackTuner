import express from 'express';
import { getDb } from '../db.js';
import { authenticateToken, requireRole } from '../authMiddleware.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole('driver'));

// Driver Overview & Active Bus Details
router.get('/dashboard', async (req, res) => {
  try {
    const db = await getDb();

    const driver = await db.get(`
      SELECT d.*, u.name as driverName, u.email, u.phone,
             b.id as busId, b.busNumber, b.registrationNumber, b.status as busStatus, b.lastLatitude, b.lastLongitude, b.lastLocationTime,
             r.id as routeId, r.routeName, r.destination, r.destLatitude, r.destLongitude
      FROM drivers d
      JOIN users u ON d.userId = u.id
      LEFT JOIN buses b ON d.assignedBusId = b.id
      LEFT JOIN routes r ON d.assignedRouteId = r.id
      WHERE d.userId = ?
    `, [req.user.id]);

    if (!driver) {
      return res.status(404).json({ error: 'Driver profile not found' });
    }

    // Check active trip
    const activeTrip = await db.get(`
      SELECT * FROM trips
      WHERE driverId = ? AND status IN ('ongoing', 'delayed')
      ORDER BY startedAt DESC LIMIT 1
    `, [driver.id]);

    res.json({
      driver,
      activeTrip
    });
  } catch (err) {
    console.error('Driver dashboard error:', err);
    res.status(500).json({ error: 'Failed to load driver dashboard' });
  }
});

// START TRIP
router.post('/start-trip', async (req, res) => {
  try {
    const { tripType } = req.body;
    const db = await getDb();
    const driver = await db.get(`SELECT * FROM drivers WHERE userId = ?`, [req.user.id]);
    if (!driver || !driver.assignedBusId || !driver.assignedRouteId) {
      return res.status(400).json({ error: 'No bus or route assigned to driver' });
    }

    const selectedTripType = tripType === 'return' ? 'return' : 'pickup';
    const tripId = 'trip_' + Date.now();
    await db.run(`
      INSERT INTO trips (id, busId, driverId, routeId, tripType, status, startedAt)
      VALUES (?, ?, ?, ?, ?, 'ongoing', CURRENT_TIMESTAMP)
    `, [tripId, driver.assignedBusId, driver.id, driver.assignedRouteId, selectedTripType]);

    await db.run(`UPDATE buses SET status = 'in_transit' WHERE id = ?`, [driver.assignedBusId]);

    // Send notification to students on this route
    const studentsOnRoute = await db.all(`SELECT userId FROM students WHERE assignedRouteId = ?`, [driver.assignedRouteId]);
    for (const student of studentsOnRoute) {
      await db.run(`
        INSERT INTO notifications (id, recipientId, type, title, message)
        VALUES (?, ?, 'success', 'Trip Started!', 'Your bus has started its trip. Track it live now!')
      `, ['notif_' + Date.now() + Math.random(), student.userId]);
    }

    res.json({ message: 'Trip started successfully', tripId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to start trip' });
  }
});

// STOP TRIP
router.post('/stop-trip', async (req, res) => {
  try {
    const db = await getDb();
    const driver = await db.get(`SELECT * FROM drivers WHERE userId = ?`, [req.user.id]);
    if (!driver) return res.status(404).json({ error: 'Driver profile missing' });

    await db.run(`
      UPDATE trips SET status = 'completed', endedAt = CURRENT_TIMESTAMP
      WHERE driverId = ? AND status IN ('ongoing', 'delayed')
    `, [driver.id]);

    if (driver.assignedBusId) {
      await db.run(`UPDATE buses SET status = 'idle' WHERE id = ?`, [driver.assignedBusId]);
    }

    res.json({ message: 'Trip ended successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to stop trip' });
  }
});

// REPORT DELAY
router.post('/report-delay', async (req, res) => {
  try {
    const { minutes, reason } = req.body;
    const db = await getDb();
    const driver = await db.get(`SELECT * FROM drivers WHERE userId = ?`, [req.user.id]);

    if (driver && driver.assignedBusId) {
      await db.run(`UPDATE buses SET status = 'delayed' WHERE id = ?`, [driver.assignedBusId]);
      await db.run(`UPDATE trips SET status = 'delayed' WHERE driverId = ? AND status = 'ongoing'`, [driver.id]);

      // Notify route students
      const studentsOnRoute = await db.all(`SELECT userId FROM students WHERE assignedRouteId = ?`, [driver.assignedRouteId]);
      const delayText = minutes ? `${minutes} mins` : 'traffic';
      for (const student of studentsOnRoute) {
        await db.run(`
          INSERT INTO notifications (id, recipientId, type, title, message)
          VALUES (?, ?, 'warning', 'Bus Delayed', ?)
        `, ['notif_' + Date.now() + Math.random(), student.userId, `Your bus is delayed by ~${delayText}. ${reason || ''}`.trim()]);
      }
    }

    res.json({ message: 'Delay reported to dispatch and students' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to report delay' });
  }
});

// REPORT BUS PROBLEM
router.post('/report-problem', async (req, res) => {
  try {
    const { problemType, notes } = req.body;
    const db = await getDb();
    const driver = await db.get(`SELECT * FROM drivers WHERE userId = ?`, [req.user.id]);

    if (driver && driver.assignedBusId) {
      await db.run(`UPDATE buses SET status = 'maintenance' WHERE id = ?`, [driver.assignedBusId]);

      // Alert admins
      const admins = await db.all(`SELECT userId FROM admins`);
      for (const admin of admins) {
        await db.run(`
          INSERT INTO notifications (id, recipientId, type, title, message)
          VALUES (?, ?, 'danger', 'Bus Emergency / Breakdown Alert', ?)
        `, ['notif_' + Date.now() + Math.random(), admin.userId, `Driver reported breakdown (${problemType || 'Issue'}): ${notes || 'Immediate assistance required.'}`]);
      }
    }

    res.json({ message: 'Emergency / Problem reported to Admin dispatch' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to report problem' });
  }
});

// REQUEST DRIVER CHANGE
router.post('/driver-change', async (req, res) => {
  try {
    const { reason } = req.body;
    const db = await getDb();
    const driver = await db.get(`SELECT * FROM drivers WHERE userId = ?`, [req.user.id]);

    // Alert admins
    const admins = await db.all(`SELECT userId FROM admins`);
    for (const admin of admins) {
      await db.run(`
        INSERT INTO notifications (id, recipientId, type, title, message)
        VALUES (?, ?, 'warning', 'Driver Replacement Requested', ?)
      `, ['notif_' + Date.now() + Math.random(), admin.userId, `Driver ID ${driver ? driver.driverId : ''} requested replacement shift. Reason: ${reason || 'N/A'}`]);
    }

    res.json({ message: 'Driver change request sent to Admin dispatch' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to request driver change' });
  }
});

/**
 * Calculates distance in kilometers between two GPS coordinates using Haversine formula
 */
function calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

// GPS Location Ping from Driver App
router.post('/location-ping', async (req, res) => {
  try {
    const { latitude, longitude, accuracy } = req.body;
    const db = await getDb();
    const driver = await db.get(`SELECT * FROM drivers WHERE userId = ?`, [req.user.id]);

    if (driver && driver.assignedBusId) {
      await db.run(`
        UPDATE buses
        SET lastLatitude = ?, lastLongitude = ?, lastLocationTime = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [latitude, longitude, driver.assignedBusId]);

      // Record in busLocations if ongoing trip
      const activeTrip = await db.get(`SELECT id FROM trips WHERE driverId = ? AND status IN ('ongoing', 'delayed') LIMIT 1`, [driver.id]);
      if (activeTrip) {
        await db.run(`
          INSERT INTO busLocations (id, tripId, latitude, longitude, accuracy)
          VALUES (?, ?, ?, ?, ?)
        `, ['loc_' + Date.now(), activeTrip.id, latitude, longitude, accuracy || null]);
      }

      // Proximity check for route boarding points (within 1.5km)
      if (driver.assignedRouteId && latitude != null && longitude != null) {
        const boardingPoints = await db.all(
          `SELECT * FROM boardingPoints WHERE routeId = ?`,
          [driver.assignedRouteId]
        );

        for (const bp of boardingPoints) {
          const distanceKm = calculateHaversineDistanceKm(latitude, longitude, bp.latitude, bp.longitude);
          if (distanceKm !== null && distanceKm <= 1.5) {
            // Find active students assigned to this stop on this route
            const studentsAtStop = await db.all(
              `SELECT s.userId, u.name 
               FROM students s
               JOIN users u ON s.userId = u.id
               WHERE s.assignedRouteId = ? 
                 AND s.boardingPointId = ? 
                 AND (s.status = 'active' OR s.status IS NULL)
                 AND (u.status = 'active' OR u.status IS NULL)`,
              [driver.assignedRouteId, bp.id]
            );

            for (const student of studentsAtStop) {
              // Avoid duplicates within 20 minutes
              const recentAlert = await db.get(
                `SELECT id FROM notifications 
                 WHERE recipientId = ? 
                   AND type = 'proximity_alert' 
                   AND createdAt > datetime('now', '-20 minutes')
                 LIMIT 1`,
                [student.userId]
              );

              if (!recentAlert) {
                const notifId = 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
                const distStr = distanceKm < 0.1 ? 'approaching' : `~${distanceKm} km away`;
                await db.run(
                  `INSERT INTO notifications (id, recipientId, type, title, message, createdAt, read)
                   VALUES (?, ?, 'proximity_alert', 'Bus Approaching: Leave Now!', ?, CURRENT_TIMESTAMP, 0)`,
                  [
                    notifId,
                    student.userId,
                    `Your bus is ${distStr} from ${bp.name}. Leave the house now to reach the stop on time!`
                  ]
                );
              }
            }
          }
        }
      }
    }

    res.json({ success: true, timestamp: new Date() });
  } catch (err) {
    console.error('Location ping error:', err);
    res.status(500).json({ error: 'Failed to record location ping' });
  }
});

export default router;
