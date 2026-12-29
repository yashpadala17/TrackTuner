import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(__dirname, 'tracktuner.db');

let dbInstance = null;

export async function getDb() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  dbInstance = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  await initSchema(dbInstance);
  return dbInstance;
}

async function initSchema(db) {
  await db.exec(`PRAGMA foreign_keys = ON;`);

  // 1. Users table (stores backend role and status)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      role TEXT CHECK(role IN ('student', 'driver', 'admin', 'parent')) NOT NULL,
      status TEXT CHECK(status IN ('pending', 'active', 'deactivated')) DEFAULT 'active',
      preferredLanguage TEXT DEFAULT 'en',
      passwordHash TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migration: Add status column to users if it doesn't exist
  try {
    await db.exec(`ALTER TABLE users ADD COLUMN status TEXT CHECK(status IN ('pending', 'active', 'deactivated')) DEFAULT 'active';`);
  } catch (e) {
    // Column already exists
  }

  // 2. Students table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      userId TEXT UNIQUE NOT NULL,
      collegeId TEXT UNIQUE NOT NULL,
      assignedRouteId TEXT,
      boardingPointId TEXT,
      parentIds TEXT,
      status TEXT CHECK(status IN ('pending', 'active', 'deactivated')) DEFAULT 'pending',
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  try {
    await db.exec(`ALTER TABLE students ADD COLUMN status TEXT CHECK(status IN ('pending', 'active', 'deactivated')) DEFAULT 'pending';`);
  } catch (e) {
    // Column already exists
  }

  // 3. Drivers table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS drivers (
      id TEXT PRIMARY KEY,
      userId TEXT UNIQUE NOT NULL,
      driverId TEXT UNIQUE NOT NULL,
      assignedBusId TEXT,
      assignedRouteId TEXT,
      active INTEGER DEFAULT 1,
      status TEXT DEFAULT 'active',
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  try {
    await db.exec(`ALTER TABLE drivers ADD COLUMN status TEXT DEFAULT 'active';`);
  } catch (e) {
    // Column already exists
  }

  // 4. Admins table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      userId TEXT UNIQUE NOT NULL,
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 5. Parents table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS parents (
      id TEXT PRIMARY KEY,
      userId TEXT UNIQUE NOT NULL,
      linkedStudentIds TEXT DEFAULT '[]',
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 6. Routes table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS routes (
      id TEXT PRIMARY KEY,
      routeName TEXT NOT NULL,
      busId TEXT,
      destination TEXT NOT NULL,
      destLatitude REAL,
      destLongitude REAL
    );
  `);

  // 7. BoardingPoints table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS boardingPoints (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      routeId TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      active INTEGER DEFAULT 1,
      FOREIGN KEY(routeId) REFERENCES routes(id) ON DELETE CASCADE
    );
  `);

  // 8. Buses table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS buses (
      id TEXT PRIMARY KEY,
      busNumber TEXT UNIQUE NOT NULL,
      registrationNumber TEXT NOT NULL,
      assignedRouteId TEXT,
      assignedDriverId TEXT,
      status TEXT DEFAULT 'idle',
      active INTEGER DEFAULT 1,
      lastLatitude REAL,
      lastLongitude REAL,
      lastLocationTime DATETIME,
      FOREIGN KEY(assignedRouteId) REFERENCES routes(id) ON DELETE SET NULL
    );
  `);

  // 9. Trips table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY,
      busId TEXT NOT NULL,
      driverId TEXT NOT NULL,
      routeId TEXT NOT NULL,
      tripType TEXT DEFAULT 'pickup',
      status TEXT DEFAULT 'scheduled',
      startedAt DATETIME,
      endedAt DATETIME,
      FOREIGN KEY(busId) REFERENCES buses(id),
      FOREIGN KEY(routeId) REFERENCES routes(id)
    );
  `);

  // 10. BusLocations / locations table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS busLocations (
      id TEXT PRIMARY KEY,
      tripId TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      accuracy REAL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(tripId) REFERENCES trips(id)
    );
  `);

  // 11. Notifications table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipientId TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      read INTEGER DEFAULT 0,
      FOREIGN KEY(recipientId) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  console.log('TrackTuner database schema verified.');
}
