import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { findUserById, type UserRole } from "../models/User";
import { findActiveSessionByToken } from "../models/Session";
import { env } from "../config/env";

// Extend Express Request type to include authenticated user & role
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; name: string; email: string; role: UserRole };
    }
  }
}

export const auth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const decoded = jwt.verify(token, env.jwtSecret) as { userId: string };

    const session = await findActiveSessionByToken(token);
    if (!session) {
      return res
        .status(401)
        .json({ message: "Session expired or invalidated" });
    }

    const user = await findUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    if (!user.isActive) {
      return res
        .status(403)
        .json({ message: "Akun ini sedang dinonaktifkan oleh admin." });
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch {
    res.status(401).json({ message: "Invalid authentication token" });
  }
};

/**
 * Role-Based Access Control guard. Always run after `auth`.
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: "Forbidden: insufficient role permissions" });
    }
    next();
  };
};
