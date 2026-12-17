import { Request, Response, NextFunction } from "express";
import { pool } from "../utils/db";
import {
  listUsersForAdmin,
  updateUserActiveStatus,
  updateUserRole,
  USER_ROLES,
  type UserRole,
} from "../models/User";
import { isValidUuid } from "../models/CommunityPost";
import { logger } from "../utils/logger";

async function writeAuditLog(params: {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}) {
  try {
    await pool.query(
      `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        params.actorId,
        params.action,
        params.targetType,
        params.targetId,
        params.details ? JSON.stringify(params.details) : null,
      ]
    );
  } catch (err) {
    logger.warn("writeAuditLog skipped:", err);
  }
}

// GET /api/admin/overview
// Privacy-preserving platform health & anonymized ML safety telemetry.
// NEVER exposes raw therapy transcripts or private user journals.
export const getAdminOverview = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const [
      userStats,
      sessionStats,
      moodStats,
      communityStats,
      emotionStats,
      crisisStats,
      auditRows,
    ] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_users,
          COUNT(*) FILTER (WHERE is_active)::int AS active_users,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS new_users_7d,
          COUNT(*) FILTER (WHERE role = 'admin')::int AS admin_count,
          COUNT(*) FILTER (WHERE role = 'counselor')::int AS counselor_count,
          COUNT(*) FILTER (WHERE role = 'moderator')::int AS moderator_count
        FROM users
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_sessions,
          COUNT(*) FILTER (WHERE start_time >= now() - interval '7 days')::int AS sessions_7d
        FROM chat_sessions
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_moods,
          ROUND(AVG(score))::int AS avg_mood_7d
        FROM moods
        WHERE "timestamp" >= now() - interval '7 days'
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE is_active)::int AS active_posts,
          COUNT(*) FILTER (WHERE NOT is_active)::int AS hidden_posts
        FROM community_posts
      `),
      pool
        .query(`
          SELECT dominant_emotion, COUNT(*)::int AS count
          FROM emotion_logs
          WHERE created_at >= now() - interval '7 days'
          GROUP BY dominant_emotion
          ORDER BY count DESC
        `)
        .catch(() => ({ rows: [] })),
      pool
        .query(`
          SELECT
            COUNT(*) FILTER (WHERE risk_level >= 6)::int AS high_risk_7d,
            COUNT(*) FILTER (WHERE risk_level >= 8)::int AS critical_risk_7d
          FROM emotion_logs
          WHERE created_at >= now() - interval '7 days'
        `)
        .catch(() => ({ rows: [{ high_risk_7d: 0, critical_risk_7d: 0 }] })),
      pool
        .query(`
          SELECT l.id, l.action, l.target_type, l.target_id, l.details, l.created_at,
                 u.name AS actor_name, u.role AS actor_role
          FROM admin_audit_logs l
          JOIN users u ON u.id = l.actor_id
          ORDER BY l.created_at DESC
          LIMIT 10
        `)
        .catch(() => ({ rows: [] })),
    ]);

    res.json({
      success: true,
      data: {
        users: userStats.rows[0],
        sessions: sessionStats.rows[0],
        moods: moodStats.rows[0],
        community: communityStats.rows[0],
        emotionPulse7d: emotionStats.rows,
        safetyAlerts7d: crisisStats.rows[0],
        recentAuditLogs: auditRows.rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/users
export const getAdminUsers = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const search = req.query.search as string | undefined;
    const role = req.query.role as string | undefined;
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = 25;
    const offset = (page - 1) * limit;

    const result = await listUsersForAdmin({ search, role, limit, offset });
    res.json({
      success: true,
      data: result.users,
      pagination: {
        page,
        limit,
        total: result.total,
        pages: Math.ceil(result.total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/users/:userId/role
export const patchUserRole = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { userId } = req.params;
    const { role } = req.body as { role?: UserRole };

    if (!isValidUuid(userId)) {
      return res.status(400).json({ message: "Invalid userId" });
    }
    if (!role || !USER_ROLES.includes(role)) {
      return res.status(400).json({
        message: `Invalid role. Allowed roles: ${USER_ROLES.join(", ")}`,
      });
    }
    if (userId === req.user?.id && role !== "admin") {
      return res
        .status(400)
        .json({ message: "Admin tidak dapat menurunkan role akunnya sendiri." });
    }

    const updated = await updateUserRole(userId, role);
    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    await writeAuditLog({
      actorId: req.user!.id,
      action: "user.role_updated",
      targetType: "user",
      targetId: userId,
      details: { newRole: role },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/users/:userId/status
export const patchUserStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body as { isActive?: boolean };

    if (!isValidUuid(userId)) {
      return res.status(400).json({ message: "Invalid userId" });
    }
    if (typeof isActive !== "boolean") {
      return res.status(400).json({ message: "isActive boolean is required" });
    }
    if (userId === req.user?.id && !isActive) {
      return res
        .status(400)
        .json({ message: "Admin tidak dapat menonaktifkan akunnya sendiri." });
    }

    const updated = await updateUserActiveStatus(userId, isActive);
    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    // Revoke active sessions immediately on suspension
    if (!isActive) {
      await pool.query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
    }

    await writeAuditLog({
      actorId: req.user!.id,
      action: isActive ? "user.reactivated" : "user.suspended",
      targetType: "user",
      targetId: userId,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/community/posts
export const getModerationPosts = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const status = (req.query.status as string) || "all";
    const where =
      status === "active"
        ? "WHERE is_active = true"
        : status === "hidden"
        ? "WHERE is_active = false"
        : "";

    const { rows } = await pool.query(
      `SELECT id, anon_id, content, reactions, is_active, created_at
       FROM community_posts
       ${where}
       ORDER BY created_at DESC
       LIMIT 50`
    );

    res.json({
      success: true,
      data: rows.map((r: any) => ({
        id: r.id,
        anonTag: `Anon-${String(r.anon_id).slice(0, 6)}`,
        content: r.content,
        reactions: r.reactions,
        isActive: r.is_active,
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/community/posts/:postId
export const moderateCommunityPost = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { postId } = req.params;
    const { isActive } = req.body as { isActive?: boolean };

    if (!isValidUuid(postId)) {
      return res.status(400).json({ message: "Invalid postId" });
    }
    if (typeof isActive !== "boolean") {
      return res.status(400).json({ message: "isActive boolean is required" });
    }

    const { rows } = await pool.query(
      `UPDATE community_posts SET is_active = $2 WHERE id = $1
       RETURNING id, is_active`,
      [postId, isActive]
    );
    if (!rows[0]) {
      return res.status(404).json({ message: "Post not found" });
    }

    await writeAuditLog({
      actorId: req.user!.id,
      action: isActive ? "community.post_restored" : "community.post_hidden",
      targetType: "community_post",
      targetId: postId,
    });

    res.json({ success: true, data: { id: rows[0].id, isActive: rows[0].is_active } });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/safety-alerts
// De-identified high-risk triage events for counselors & admins (no private message content)
export const getSafetyAlerts = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { rows } = await pool
      .query(
        `SELECT id, source, dominant_emotion, sentiment_polarity, risk_level, triggers, created_at
         FROM emotion_logs
         WHERE risk_level >= 6
         ORDER BY created_at DESC
         LIMIT 30`
      )
      .catch(() => ({ rows: [] }));

    res.json({
      success: true,
      data: rows.map((r: any) => ({
        id: r.id,
        source: r.source,
        dominantEmotion: r.dominant_emotion,
        sentimentPolarity: Number(r.sentiment_polarity ?? 0),
        riskLevel: r.risk_level,
        triggers: r.triggers || [],
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
};
