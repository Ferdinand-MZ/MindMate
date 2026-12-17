import { pool } from "../utils/db";

export const USER_ROLES = ["user", "moderator", "counselor", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

function mapUser(row: any): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: (row.role || "user") as UserRole,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUserWithPassword(row: any): UserWithPassword {
  return { ...mapUser(row), passwordHash: row.password_hash };
}

export async function createUser(
  name: string,
  email: string,
  passwordHash: string,
  role: UserRole = "user"
): Promise<User> {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *`,
    [name, email, passwordHash, role]
  );
  return mapUser(rows[0]);
}

// Includes password_hash: only for the login flow. Never pass this
// through to req.user or a JSON response.
export async function findUserByEmailWithPassword(
  email: string
): Promise<UserWithPassword | null> {
  const { rows } = await pool.query(`SELECT * FROM users WHERE email = $1`, [
    email,
  ]);
  return rows[0] ? mapUserWithPassword(rows[0]) : null;
}

// Safe projection: no password_hash. Used by auth middleware and identity lookups.
export async function findUserById(id: string): Promise<User | null> {
  const { rows } = await pool.query(
    `SELECT id, name, email, role, is_active, created_at, updated_at FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function listUsersForAdmin(params: {
  search?: string;
  role?: string;
  limit?: number;
  offset?: number;
}): Promise<{ users: User[]; total: number }> {
  const conditions: string[] = [];
  const values: any[] = [];

  if (params.search?.trim()) {
    values.push(`%${params.search.trim()}%`);
    conditions.push(`(name ILIKE $${values.length} OR email ILIKE $${values.length})`);
  }
  if (params.role && USER_ROLES.includes(params.role as UserRole)) {
    values.push(params.role);
    conditions.push(`role = $${values.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = Math.min(100, Math.max(1, params.limit ?? 30));
  const offset = Math.max(0, params.offset ?? 0);

  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM users ${whereClause}`,
    values
  );

  const listValues = [...values, limit, offset];
  const { rows } = await pool.query(
    `SELECT id, name, email, role, is_active, created_at, updated_at
     FROM users ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
    listValues
  );

  return {
    users: rows.map(mapUser),
    total: countRes.rows[0].total,
  };
}

export async function updateUserRole(
  userId: string,
  role: UserRole
): Promise<User | null> {
  const { rows } = await pool.query(
    `UPDATE users SET role = $2 WHERE id = $1
     RETURNING id, name, email, role, is_active, created_at, updated_at`,
    [userId, role]
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function updateUserActiveStatus(
  userId: string,
  isActive: boolean
): Promise<User | null> {
  const { rows } = await pool.query(
    `UPDATE users SET is_active = $2 WHERE id = $1
     RETURNING id, name, email, role, is_active, created_at, updated_at`,
    [userId, isActive]
  );
  return rows[0] ? mapUser(rows[0]) : null;
}
