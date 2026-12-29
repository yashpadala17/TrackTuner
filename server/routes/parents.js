import express from 'express';
import { getDb } from '../db.js';
import { authenticateToken, requireRole } from '../authMiddleware.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole('parent'));

// GET Parent Dashboard - Only linked students
router.get('/dashboard', async (req, res) => {
  try {
    const db = await getDb();
    const parent = await db.get(`SELECT * FROM parents WHERE userId = ?`, [req.user.id]);

    if (!parent) {
      return res.status(404).json({ error: 'Parent record not found' });
    }

    let linkedStudentIds = [];
    try {
      linkedStudentIds = JSON.parse(parent.linkedStudentIds || '[]');
    } catch (e) {
      linkedStudentIds = [];
    }

    if (linkedStudentIds.length === 0) {
      return res.json({
        students: [],
        message: 'No students currently linked to this parent account. Contact Transport Office with your student College ID.'
      });
    }

    const placeholders = linkedStudentIds.map(() => '?').join(',');
    const students = await db.all(`
      SELECT s.*, u.name as studentName, u.phone as studentPhone,
             r.routeName, r.destination,
             bp.name as boardingPointName, bp.latitude as bpLat, bp.longitude as bpLng,
             b.busNumber, b.registrationNumber, b.status as busStatus, b.lastLatitude, b.lastLongitude
      FROM students s
      JOIN users u ON s.userId = u.id
      LEFT JOIN routes r ON s.assignedRouteId = r.id
      LEFT JOIN boardingPoints bp ON s.boardingPointId = bp.id
      LEFT JOIN buses b ON s.assignedRouteId = b.assignedRouteId
      WHERE s.id IN (${placeholders}) OR s.collegeId IN (${placeholders})
    `, [...linkedStudentIds, ...linkedStudentIds]);

    res.json({ students });
  } catch (err) {
    console.error('Parent dashboard error:', err);
    res.status(500).json({ error: 'Failed to fetch parent dashboard' });
  }
});

export default router;
