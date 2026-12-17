import express from "express";
import { auth, requireRole } from "../middleware/auth";
import {
  getAdminOverview,
  getAdminUsers,
  getModerationPosts,
  getSafetyAlerts,
  moderateCommunityPost,
  patchUserRole,
  patchUserStatus,
} from "../controllers/adminController";

const router = express.Router();

// Every route under /api/admin requires a valid authenticated session
router.use(auth);

// Overview & de-identified telemetry: accessible to admin, counselor, moderator
router.get("/overview", requireRole("admin", "counselor", "moderator"), getAdminOverview);

// User & Role management: strictly admin only
router.get("/users", requireRole("admin"), getAdminUsers);
router.patch("/users/:userId/role", requireRole("admin"), patchUserRole);
router.patch("/users/:userId/status", requireRole("admin"), patchUserStatus);

// Community moderation: admin + moderator
router.get("/community/posts", requireRole("admin", "moderator"), getModerationPosts);
router.patch("/community/posts/:postId", requireRole("admin", "moderator"), moderateCommunityPost);

// De-identified safety triage alerts: admin + counselor
router.get("/safety-alerts", requireRole("admin", "counselor"), getSafetyAlerts);

export default router;
