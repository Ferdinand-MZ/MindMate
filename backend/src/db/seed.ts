// Idempotent seed script to bootstrap an initial Admin account (and optional demo user)
// Run via: npm run db:seed
import bcrypt from "bcryptjs";
import { pool } from "../utils/db";
import { logger } from "../utils/logger";

async function seed() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@mindmate.app";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin1234!";
  const adminName = process.env.SEED_ADMIN_NAME || "MindMate Admin";

  try {
    const hash = await bcrypt.hash(adminPassword, 10);

    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'admin', true)
       ON CONFLICT (email)
       DO UPDATE SET role = 'admin', is_active = true`,
      [adminName, adminEmail, hash]
    );

    logger.info(`Admin account ready: ${adminEmail}`);
    console.log(`\n✓ Admin account seeded successfully:`);
    console.log(`  Email   : ${adminEmail}`);
    console.log(`  Password: ${adminPassword}`);
    console.log(`  Role    : admin\n`);
  } catch (err) {
    logger.error("Seed failed:", err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
