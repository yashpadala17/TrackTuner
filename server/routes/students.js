import express from 'express';
import { getDb } from '../db.js';
import { authenticateToken, requireRole } from '../authMiddleware.js';

const router = express.Router();

// Apply auth middleware to all student routes
router.use(authenticateToken);
router.use(requireRole('student'));

// Get Student Overview & Live Bus Status
router.get('/dashboard', async (req, res) => {
  try {
    const db = await getDb();

    // Fetch student info
    const student = await db.get(`
      SELECT s.*, u.name, u.email, u.phone,
             r.routeName, r.destination, r.destLatitude, r.destLongitude,
             bp.name as boardingPointName, bp.latitude as bpLat, bp.longitude as bpLng
      FROM students s
      JOIN users u ON s.userId = u.id
      LEFT JOIN routes r ON s.assignedRouteId = r.id
      LEFT JOIN boardingPoints bp ON s.boardingPointId = bp.id
      WHERE s.userId = ?
    `, [req.user.id]);

    if (!student) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    // Fetch assigned bus details
    let bus = null;
    let driver = null;
    let boardingPoints = [];

    if (student.assignedRouteId) {
      bus = await db.get(`
        SELECT b.*
        FROM buses b
        WHERE b.assignedRouteId = ?
      `, [student.assignedRouteId]);

      if (bus && bus.assignedDriverId) {
        driver = await db.get(`
          SELECT d.driverId, u.name as driverName, u.phone as driverPhone
          FROM drivers d
          JOIN users u ON d.userId = u.id
          WHERE d.id = ?
        `, [bus.assignedDriverId]);
      }

      boardingPoints = await db.all(`
        SELECT * FROM boardingPoints
        WHERE routeId = ?
        ORDER BY sequence ASC
      `, [student.assignedRouteId]);
    }

    // Fetch active trip to know direction ('pickup' vs 'return')
    const activeTrip = bus ? await db.get(`
      SELECT * FROM trips
      WHERE busId = ? AND status IN ('ongoing', 'delayed')
      ORDER BY startedAt DESC LIMIT 1
    `, [bus.id]) : null;

    // Fetch unread notifications count
    const unreadCount = await db.get(`
      SELECT COUNT(*) as count FROM notifications WHERE recipientId = ? AND read = 0
    `, [req.user.id]);

    res.json({
      student,
      bus,
      driver,
      boardingPoints,
      activeTrip,
      unreadNotificationsCount: unreadCount ? unreadCount.count : 0
    });

  } catch (err) {
    console.error('Student dashboard error:', err);
    res.status(500).json({ error: 'Failed to fetch student dashboard details' });
  }
});

// Notifications list
router.get('/notifications', async (req, res) => {
  try {
    const db = await getDb();
    const { unreadOnly } = req.query;

    let query = `
      SELECT * FROM notifications
      WHERE recipientId = ?
    `;
    const params = [req.user.id];

    if (unreadOnly === 'true' || unreadOnly === '1') {
      query += ` AND read = 0`;
    }

    query += ` ORDER BY createdAt DESC LIMIT 50`;

    const notifications = await db.all(query, params);
    const unreadCount = await db.get(
      `SELECT COUNT(*) as count FROM notifications WHERE recipientId = ? AND read = 0`,
      [req.user.id]
    );

    res.json({
      notifications,
      unreadCount: unreadCount ? unreadCount.count : 0
    });
  } catch (err) {
    console.error('Failed to load student notifications:', err);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// Mark notification as read
router.patch('/notifications/:id/read', async (req, res) => {
  try {
    const db = await getDb();
    await db.run(
      `UPDATE notifications SET read = 1 WHERE id = ? AND recipientId = ?`,
      [req.params.id, req.user.id]
    );
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (err) {
    console.error('Failed to mark notification read:', err);
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

export default router;
