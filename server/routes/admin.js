import express from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db.js';
import { authenticateToken, requireRole } from '../authMiddleware.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole('admin'));

// Admin Dashboard Overview Metrics
router.get('/overview', async (req, res) => {
  try {
    const db = await getDb();

    const totalBuses = await db.get(`SELECT COUNT(*) as count FROM buses`);
    const activeBuses = await db.get(`SELECT COUNT(*) as count FROM buses WHERE status IN ('active', 'in_transit')`);
    const delayedBuses = await db.get(`SELECT COUNT(*) as count FROM buses WHERE status = 'delayed'`);
    const maintenanceBuses = await db.get(`SELECT COUNT(*) as count FROM buses WHERE status = 'maintenance'`);

    const totalDrivers = await db.get(`SELECT COUNT(*) as count FROM drivers`);
    const activeDrivers = await db.get(`SELECT COUNT(*) as count FROM drivers WHERE active = 1`);

    const totalRoutes = await db.get(`SELECT COUNT(*) as count FROM routes`);
    const activeTrips = await db.get(`SELECT COUNT(*) as count FROM trips WHERE status IN ('ongoing', 'delayed')`);
    const totalStudents = await db.get(`SELECT COUNT(*) as count FROM students WHERE status = 'active'`);
    const pendingStudents = await db.get(`SELECT COUNT(*) as count FROM students WHERE status = 'pending'`);

    res.json({
      metrics: {
        totalBuses: totalBuses.count,
        activeBuses: activeBuses.count,
        delayedBuses: delayedBuses.count,
        problemBuses: maintenanceBuses.count,
        totalDrivers: totalDrivers.count,
        activeDrivers: activeDrivers.count,
        totalRoutes: totalRoutes.count,
        activeTrips: activeTrips.count,
        totalStudents: totalStudents.count,
        pendingStudents: pendingStudents.count
      }
    });

  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to fetch admin overview' });
  }
});

// GET Pending Students Approval Queue
router.get('/pending-students', async (req, res) => {
  try {
    const db = await getDb();
    const pending = await db.all(`
      SELECT s.*, u.name, u.email, u.phone, u.createdAt
      FROM students s
      JOIN users u ON s.userId = u.id
      WHERE s.status = 'pending' OR u.status = 'pending'
      ORDER BY u.createdAt ASC
    `);
    res.json({ pending });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch pending students' });
  }
});

// APPROVE Student & Assign Route / Boarding Point
router.post('/students/:id/approve', async (req, res) => {
  try {
    const { assignedRouteId, boardingPointId } = req.body;
    if (!assignedRouteId || !boardingPointId) {
      return res.status(400).json({ error: 'Assigned Route and Boarding Point are required' });
    }

    const db = await getDb();
    const student = await db.get(`SELECT * FROM students WHERE id = ?`, [req.params.id]);
    if (!student) return res.status(404).json({ error: 'Student record not found' });

    // Update user and student status to 'active'
    await db.run(`UPDATE users SET status = 'active' WHERE id = ?`, [student.userId]);
    await db.run(
      `UPDATE students SET status = 'active', assignedRouteId = ?, boardingPointId = ? WHERE id = ?`,
      [assignedRouteId, boardingPointId, req.params.id]
    );

    // Fetch route and boarding point names for welcome notification
    const route = await db.get(`SELECT routeName FROM routes WHERE id = ?`, [assignedRouteId]);
    const bp = await db.get(`SELECT name FROM boardingPoints WHERE id = ?`, [boardingPointId]);

    await db.run(`
      INSERT INTO notifications (id, recipientId, type, title, message)
      VALUES (?, ?, 'success', 'Account Approved!', ?)
    `, [
      'notif_' + Date.now(),
      student.userId,
      `Your student transportation account has been approved! Assigned Route: ${route ? route.routeName : assignedRouteId}, Stop: ${bp ? bp.name : boardingPointId}.`
    ]);

    res.json({ message: 'Student approved and route assigned successfully' });
  } catch (err) {
    console.error('Approval error:', err);
    res.status(500).json({ error: 'Failed to approve student' });
  }
});

// CHANGE Student Route & Boarding Point
router.post('/students/:id/change-route', async (req, res) => {
  try {
    const { assignedRouteId, boardingPointId } = req.body;
    if (!assignedRouteId || !boardingPointId) {
      return res.status(400).json({ error: 'Assigned Route and Boarding Point are required' });
    }

    const db = await getDb();
    await db.run(
      `UPDATE students SET assignedRouteId = ?, boardingPointId = ? WHERE id = ?`,
      [assignedRouteId, boardingPointId, req.params.id]
    );

    res.json({ message: 'Student route and boarding point updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update student route' });
  }
});

// DEACTIVATE Student Account
router.post('/students/:id/deactivate', async (req, res) => {
  try {
    const db = await getDb();
    const student = await db.get(`SELECT userId FROM students WHERE id = ?`, [req.params.id]);
    if (!student) return res.status(404).json({ error: 'Student not found' });

    await db.run(`UPDATE users SET status = 'deactivated' WHERE id = ?`, [student.userId]);
    await db.run(`UPDATE students SET status = 'deactivated' WHERE id = ?`, [req.params.id]);

    res.json({ message: 'Student account deactivated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to deactivate student' });
  }
});

// GET All Drivers
router.get('/drivers', async (req, res) => {
  try {
    const db = await getDb();
    const drivers = await db.all(`
      SELECT d.*, u.name, u.email, u.phone, u.createdAt, u.status as userStatus,
             b.busNumber, r.routeName
      FROM drivers d
      JOIN users u ON d.userId = u.id
      LEFT JOIN buses b ON d.assignedBusId = b.id
      LEFT JOIN routes r ON d.assignedRouteId = r.id
      ORDER BY d.driverId ASC
    `);
    res.json({ drivers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch drivers list' });
  }
});

// CREATE New Driver Account (Admin-Only)
router.post('/drivers', async (req, res) => {
  try {
    const { name, driverId, email, phone, password, assignedBusId, assignedRouteId } = req.body;

    if (!name || !driverId || !email || !password) {
      return res.status(400).json({ error: 'Name, Driver ID, Email, and Password are required' });
    }

    const db = await getDb();

    // Check duplicate email or driverId
    const existingEmail = await db.get(`SELECT id FROM users WHERE email = ?`, [email.toLowerCase().trim()]);
    if (existingEmail) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    const existingDriverId = await db.get(`SELECT id FROM drivers WHERE driverId = ?`, [driverId.trim()]);
    if (existingDriverId) {
      return res.status(400).json({ error: 'Driver ID already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userId = 'user_' + Date.now();
    const drvTableId = 'drv_' + Date.now();

    await db.run(
      `INSERT INTO users (id, name, email, phone, role, status, passwordHash) VALUES (?, ?, ?, ?, 'driver', 'active', ?)`,
      [userId, name.trim(), email.toLowerCase().trim(), phone || '', passwordHash]
    );

    await db.run(
      `INSERT INTO drivers (id, userId, driverId, assignedBusId, assignedRouteId, active, status) VALUES (?, ?, ?, ?, ?, 1, 'active')`,
      [drvTableId, userId, driverId.trim(), assignedBusId || null, assignedRouteId || null]
    );

    if (assignedBusId) {
      await db.run(`UPDATE buses SET assignedDriverId = ? WHERE id = ?`, [drvTableId, assignedBusId]);
    }

    res.status(201).json({ message: 'Driver account created successfully', driverId: drvTableId });

  } catch (err) {
    console.error('Driver creation error:', err);
    res.status(500).json({ error: 'Failed to create driver account' });
  }
});

// TOGGLE Driver active status
router.patch('/drivers/:id/toggle-active', async (req, res) => {
  try {
    const db = await getDb();
    const driver = await db.get(`SELECT active, userId FROM drivers WHERE id = ?`, [req.params.id]);
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const newStatus = driver.active ? 0 : 1;
    const userStatus = newStatus ? 'active' : 'deactivated';

    await db.run(`UPDATE drivers SET active = ?, status = ? WHERE id = ?`, [newStatus, userStatus, req.params.id]);
    await db.run(`UPDATE users SET status = ? WHERE id = ?`, [userStatus, driver.userId]);

    res.json({ success: true, active: newStatus });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update driver status' });
  }
});

// DELETE Driver
router.delete('/drivers/:id', async (req, res) => {
  try {
    const db = await getDb();
    const driver = await db.get(`SELECT id, userId FROM drivers WHERE id = ?`, [req.params.id]);

    if (!driver) {
      return res.status(404).json({ error: 'Driver record not found' });
    }

    // 1. Unassign driver from any assigned buses
    await db.run(`UPDATE buses SET assignedDriverId = NULL WHERE assignedDriverId = ?`, [driver.id]);

    // 2. Delete driver and user records
    await db.run(`DELETE FROM drivers WHERE id = ?`, [driver.id]);
    await db.run(`DELETE FROM users WHERE id = ?`, [driver.userId]);

    res.json({ success: true, message: 'Driver deleted successfully' });
  } catch (err) {
    console.error('Delete driver error:', err);
    res.status(500).json({ error: 'Failed to delete driver record' });
  }
});

// CREATE Route
router.post('/routes', async (req, res) => {
  try {
    const { routeName, destination, destLatitude, destLongitude } = req.body;
    if (!routeName || !destination) {
      return res.status(400).json({ error: 'Route Name and Destination are required' });
    }

    const db = await getDb();
    const routeId = 'route_' + Date.now();
    await db.run(
      `INSERT INTO routes (id, routeName, destination, destLatitude, destLongitude) VALUES (?, ?, ?, ?, ?)`,
      [routeId, routeName.trim(), destination.trim(), destLatitude || 17.3208, destLongitude || 78.2429]
    );

    res.status(201).json({ message: 'Route created successfully', routeId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create route' });
  }
});

// ADD Boarding Point to Route
router.post('/routes/:id/boarding-points', async (req, res) => {
  try {
    const { name, latitude, longitude, sequence } = req.body;
    if (!name || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'Boarding Point Name, Latitude, and Longitude are required' });
    }

    const db = await getDb();
    const bpId = 'bp_' + Date.now();
    const seq = sequence || (await db.get(`SELECT COUNT(*) as count FROM boardingPoints WHERE routeId = ?`, [req.params.id])).count + 1;

    await db.run(
      `INSERT INTO boardingPoints (id, name, latitude, longitude, routeId, sequence) VALUES (?, ?, ?, ?, ?, ?)`,
      [bpId, name.trim(), latitude, longitude, req.params.id, seq]
    );

    res.status(201).json({ message: 'Boarding Point added successfully', boardingPointId: bpId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add boarding point' });
  }
});

// DELETE Individual Boarding Point / Stop
router.delete('/routes/:routeId/boarding-points/:stopId', async (req, res) => {
  try {
    const db = await getDb();
    const { stopId } = req.params;

    // Unassign students from this boarding point
    await db.run(`UPDATE students SET boardingPointId = NULL WHERE boardingPointId = ?`, [stopId]);

    // Delete the boarding point
    await db.run(`DELETE FROM boardingPoints WHERE id = ?`, [stopId]);

    res.json({ success: true, message: 'Stop deleted successfully' });
  } catch (err) {
    console.error('Delete stop error:', err);
    res.status(500).json({ error: 'Failed to delete stop' });
  }
});

// GET All Buses
router.get('/buses', async (req, res) => {
  try {
    const db = await getDb();
    const buses = await db.all(`
      SELECT b.*, r.routeName, u.name as driverName, d.driverId
      FROM buses b
      LEFT JOIN routes r ON b.assignedRouteId = r.id
      LEFT JOIN drivers d ON b.assignedDriverId = d.id
      LEFT JOIN users u ON d.userId = u.id
      ORDER BY b.busNumber ASC
    `);
    res.json({ buses });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch buses' });
  }
});

// CREATE Bus
router.post('/buses', async (req, res) => {
  try {
    const { busNumber, registrationNumber, assignedRouteId, assignedDriverId } = req.body;
    if (!busNumber || !registrationNumber) {
      return res.status(400).json({ error: 'Bus number and Registration number are required' });
    }

    const db = await getDb();
    const busId = 'bus_' + Date.now();
    await db.run(
      `INSERT INTO buses (id, busNumber, registrationNumber, assignedRouteId, assignedDriverId, status) VALUES (?, ?, ?, ?, ?, 'idle')`,
      [busId, busNumber.trim(), registrationNumber.trim(), assignedRouteId || null, assignedDriverId || null]
    );

    res.status(201).json({ message: 'Bus created successfully', busId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create bus' });
  }
});

// GET All Students List
router.get('/students', async (req, res) => {
  try {
    const db = await getDb();
    const students = await db.all(`
      SELECT s.*, u.name, u.email, u.phone, u.createdAt, u.status as userStatus,
             r.routeName, bp.name as boardingPointName
      FROM students s
      JOIN users u ON s.userId = u.id
      LEFT JOIN routes r ON s.assignedRouteId = r.id
      LEFT JOIN boardingPoints bp ON s.boardingPointId = bp.id
      ORDER BY s.collegeId ASC
    `);
    res.json({ students });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch students list' });
  }
});

// DELETE Student (Deletes both student record & user account)
router.delete('/students/:id', async (req, res) => {
  try {
    const db = await getDb();
    const student = await db.get(`SELECT userId FROM students WHERE id = ?`, [req.params.id]);

    if (student) {
      await db.run(`DELETE FROM students WHERE id = ?`, [req.params.id]);
      await db.run(`DELETE FROM users WHERE id = ?`, [student.userId]);
      await db.run(`DELETE FROM notifications WHERE recipientId = ?`, [student.userId]);
    } else {
      await db.run(`DELETE FROM students WHERE id = ?`, [req.params.id]);
    }

    res.json({ success: true, message: 'Student deleted successfully' });
  } catch (err) {
    console.error('Delete student error:', err);
    res.status(500).json({ error: 'Failed to delete student record' });
  }
});

// DELETE Bus from Fleet
router.delete('/buses/:id', async (req, res) => {
  try {
    const db = await getDb();
    await db.run(`DELETE FROM buses WHERE id = ?`, [req.params.id]);
    res.json({ success: true, message: 'Bus removed from fleet successfully' });
  } catch (err) {
    console.error('Delete bus error:', err);
    res.status(500).json({ error: 'Failed to delete bus record' });
  }
});

// DELETE Route & its dependencies safely
router.delete('/routes/:id', async (req, res) => {
  try {
    const db = await getDb();
    const { id } = req.params;

    // Temporarily bypass foreign key checks in SQLite
    await db.run('PRAGMA foreign_keys = OFF;');

    // 1. Delete associated trips
    await db.run('DELETE FROM trips WHERE routeId = ?', [id]).catch(() => { });

    // 2. Unassign students using this route
    await db.run('UPDATE students SET assignedRouteId = NULL, boardingPointId = NULL WHERE assignedRouteId = ?', [id]).catch(() => { });

    // 3. Unassign buses linked to this route
    await db.run('UPDATE buses SET assignedRouteId = NULL WHERE assignedRouteId = ?', [id]).catch(() => { });

    // 4. Unassign drivers linked to this route
    await db.run('UPDATE drivers SET assignedRouteId = NULL WHERE assignedRouteId = ?', [id]).catch(() => { });

    // 5. Delete intermediate stops/boarding points
    await db.run('DELETE FROM boardingPoints WHERE routeId = ?', [id]).catch(() => { });

    // 6. Delete the route record
    await db.run('DELETE FROM routes WHERE id = ?', [id]);

    // Re-enable foreign key enforcement
    await db.run('PRAGMA foreign_keys = ON;');

    return res.status(200).json({ success: true, message: 'Route and all linked dependencies deleted successfully' });
  } catch (err) {
    console.error('Delete Route Backend Error:', err);
    return res.status(500).json({ error: err.message || 'Failed to delete route' });
  }
});

export default router;
