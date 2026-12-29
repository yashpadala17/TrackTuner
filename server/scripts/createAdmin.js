import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { getDb } from '../db.js';

dotenv.config();

async function main() {
  const name = process.env.ADMIN_NAME || process.argv[2] || 'System Admin';
  const email = process.env.ADMIN_EMAIL || process.argv[3] || '';
  const phone = process.env.ADMIN_PHONE || process.argv[4] || '';
  const password = process.env.ADMIN_PASSWORD || process.argv[5] || '';

  if (!email || !password) {
    console.error('Usage: node server/scripts/createAdmin.js <Name> <Email> <Phone> <Password>');
    console.error('Or set ADMIN_EMAIL and ADMIN_PASSWORD environment variables.');
    process.exit(1);
  }

  const db = await getDb();
  const passwordHash = await bcrypt.hash(password, 10);
  const cleanEmail = email.toLowerCase().trim();

  const existing = await db.get(`SELECT id FROM users WHERE email = ?`, [cleanEmail]);

  if (existing) {
    // Update existing user password and role to admin
    await db.run(
      `UPDATE users SET name = ?, phone = ?, role = 'admin', status = 'active', passwordHash = ? WHERE id = ?`,
      [name, phone, passwordHash, existing.id]
    );

    // Ensure admin record exists
    const adminRec = await db.get(`SELECT id FROM admins WHERE userId = ?`, [existing.id]);
    if (!adminRec) {
      await db.run(`INSERT INTO admins (id, userId) VALUES (?, ?)`, ['admin_' + Date.now(), existing.id]);
    }

    console.log(`========================================`);
    console.log(`✅ EXISTING ADMIN ACCOUNT UPDATED SUCCESSFULLY`);
    console.log(`   Email:    ${cleanEmail}`);
    console.log(`   Password: (set via CLI/env)`);
    console.log(`========================================`);
    process.exit(0);
  }

  const userId = 'user_admin_' + Date.now();
  const adminId = 'admin_' + Date.now();

  await db.run(
    `INSERT INTO users (id, name, email, phone, role, status, passwordHash) VALUES (?, ?, ?, ?, 'admin', 'active', ?)`,
    [userId, name, cleanEmail, phone, passwordHash]
  );

  await db.run(
    `INSERT INTO admins (id, userId) VALUES (?, ?)`,
    [adminId, userId]
  );

  console.log(`========================================`);
  console.log(`✅ NEW ADMIN ACCOUNT PROVISIONED SUCCESSFULLY`);
  console.log(`   Name:     ${name}`);
  console.log(`   Email:    ${cleanEmail}`);
  console.log(`   Password: (set via CLI/env)`);
  console.log(`   Role:     admin`);
  console.log(`   Status:   active`);
  console.log(`========================================`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Error creating admin:', err);
  process.exit(1);
});
