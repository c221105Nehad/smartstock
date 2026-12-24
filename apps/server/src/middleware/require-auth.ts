import type { RequestHandler } from "express";
import { and, eq, gt, isNull } from "drizzle-orm";

import { db } from "../db/index.js";
import { refreshSessions, users } from "../db/schema.js";

import {
  ACCESS_COOKIE_NAME,
  verifyAccessToken,
} from "../modules/auth/tokens.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
  const accessToken = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;

  if (!accessToken) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
    return;
  }

  const claims = await verifyAccessToken(accessToken);

  if (!claims) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired access token",
    });
    return;
  }

  const now = new Date();

  const [session] = await db
    .select({
      id: refreshSessions.id,
    })
    .from(refreshSessions)
    .where(
      and(
        eq(refreshSessions.id, claims.sessionId),
        isNull(refreshSessions.revokedAt),
        gt(refreshSessions.expiresAt, now),
      ),
    )
    .limit(1);

  if (!session) {
    res.status(401).json({
      success: false,
      message: "Session expired or revoked",
    });
    return;
  }

  const [user] = await db
    .select({
      id: users.id,
      isActive: users.isActive,
    })
    .from(users)
    .where(eq(users.id, claims.userId))
    .limit(1);

  if (!user || !user.isActive) {
    res.status(401).json({
      success: false,
      message: "User account is unavailable",
    });
    return;
  }

  req.auth = {
    userId: user.id,
    sessionId: session.id,
  };

  next();
};
