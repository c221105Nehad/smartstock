import { Router, type RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../db/index.js";
import {
  businesses,
  businessMemberships,
  refreshSessions,
  users,
} from "../../db/schema.js";

import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/require-auth.js";

import { hashPassword, verifyPassword } from "./password.js";

import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_MS,
  clearAuthCookies,
  createAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  setAuthCookies,
  verifyAccessToken,
} from "./tokens.js";

const router = Router();

// Check browser requests against our trusted frontend origin.
const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");
  const expectedOrigin = new URL(env.APP_ORIGIN).origin;

  if (origin && origin !== expectedOrigin) {
    res.status(403).json({
      success: false,
      message: "Untrusted request origin",
    });
    return;
  }

  next();
};

// Authentication rate limits.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Try again later.",
  },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts.",
  },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const registerSchema = z.object({
  businessName: z.string().trim().min(2).max(150),
  fullName: z.string().trim().min(2).max(120),
  email: z
    .string()
    .trim()
    .email()
    .transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
});

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

// POST /api/auth/register
const registerHandler: RequestHandler = async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid registration data",
      errors: parsed.error.issues,
    });
    return;
  }

  const { businessName, fullName, email, password } = parsed.data;

  const existingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser.length > 0) {
    res.status(409).json({
      success: false,
      message: "An account with this email already exists",
    });
    return;
  }

  const passwordHash = await hashPassword(password);
  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  try {
    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          fullName,
          email,
          passwordHash,
        })
        .returning({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
        });

      const [business] = await tx
        .insert(businesses)
        .values({
          name: businessName,
          currency: "USD",
        })
        .returning({
          id: businesses.id,
          name: businesses.name,
          currency: businesses.currency,
        });

      await tx.insert(businessMemberships).values({
        userId: user.id,
        businessId: business.id,
        role: "owner",
      });

      const [session] = await tx
        .insert(refreshSessions)
        .values({
          userId: user.id,
          tokenHash: hashRefreshToken(refreshToken),
          expiresAt,
        })
        .returning({
          id: refreshSessions.id,
        });

      if (!user || !business || !session) {
        throw new Error("Registration transaction failed");
      }

      return {
        user,
        business,
        sessionId: session.id,
      };
    });

    const accessToken = await createAccessToken(
      result.user.id,
      result.sessionId,
    );

    setAuthCookies(res, accessToken, refreshToken);

    res.status(201).json({
      success: true,
      message: "Business registered successfully",
      user: result.user,
      business: result.business,
    });
  } catch (error) {
    const pgError = error as { code?: string };

    if (pgError.code === "23505") {
      res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
      return;
    }

    throw error;
  }
};

// POST /api/auth/login
const loginHandler: RequestHandler = async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid login data",
    });
    return;
  }

  const { email, password } = parsed.data;

  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      passwordHash: users.passwordHash,
      isActive: users.isActive,
    })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user || !user.isActive) {
    res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
    return;
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);

  if (!passwordMatches) {
    res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
    return;
  }

  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  const [session] = await db
    .insert(refreshSessions)
    .values({
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt,
    })
    .returning({
      id: refreshSessions.id,
    });

  if (!session) {
    throw new Error("Could not create login session");
  }

  const accessToken = await createAccessToken(user.id, session.id);

  setAuthCookies(res, accessToken, refreshToken);

  res.status(200).json({
    success: true,
    message: "Login successful",
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
    },
  });
};

// POST /api/auth/refresh
const refreshHandler: RequestHandler = async (req, res) => {
  const oldRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as
    | string
    | undefined;

  if (!oldRefreshToken) {
    clearAuthCookies(res);

    res.status(401).json({
      success: false,
      message: "Refresh token missing",
    });
    return;
  }

  const now = new Date();
  const newRefreshToken = generateRefreshToken();

  // Atomic token rotation: only one request can consume
  // the old token successfully.
  const [session] = await db
    .update(refreshSessions)
    .set({
      tokenHash: hashRefreshToken(newRefreshToken),
      expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
    })
    .where(
      and(
        eq(refreshSessions.tokenHash, hashRefreshToken(oldRefreshToken)),
        isNull(refreshSessions.revokedAt),
        gt(refreshSessions.expiresAt, now),
      ),
    )
    .returning({
      id: refreshSessions.id,
      userId: refreshSessions.userId,
    });

  if (!session) {
    clearAuthCookies(res);

    res.status(401).json({
      success: false,
      message: "Invalid or expired refresh token",
    });
    return;
  }

  const [user] = await db
    .select({
      id: users.id,
      isActive: users.isActive,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user || !user.isActive) {
    await db
      .update(refreshSessions)
      .set({ revokedAt: now })
      .where(eq(refreshSessions.id, session.id));

    clearAuthCookies(res);

    res.status(401).json({
      success: false,
      message: "User account is unavailable",
    });
    return;
  }

  const accessToken = await createAccessToken(user.id, session.id);

  setAuthCookies(res, accessToken, newRefreshToken);

  res.status(200).json({
    success: true,
    message: "Session refreshed",
  });
};

// POST /api/auth/logout
const logoutHandler: RequestHandler = async (req, res) => {
  const now = new Date();

  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;

  const accessToken = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;

  if (refreshToken) {
    await db
      .update(refreshSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(refreshSessions.tokenHash, hashRefreshToken(refreshToken)),
          isNull(refreshSessions.revokedAt),
        ),
      );
  }

  if (accessToken) {
    const claims = await verifyAccessToken(accessToken);

    if (claims) {
      await db
        .update(refreshSessions)
        .set({ revokedAt: now })
        .where(
          and(
            eq(refreshSessions.id, claims.sessionId),
            isNull(refreshSessions.revokedAt),
          ),
        );
    }
  }

  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

// GET /api/auth/me
const meHandler: RequestHandler = async (req, res) => {
  const userId = req.auth!.userId;

  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    res.status(404).json({
      success: false,
      message: "User not found",
    });
    return;
  }

  const memberships = await db
    .select({
      businessId: businessMemberships.businessId,
      businessName: businesses.name,
      currency: businesses.currency,
      role: businessMemberships.role,
    })
    .from(businessMemberships)
    .innerJoin(businesses, eq(businessMemberships.businessId, businesses.id))
    .where(eq(businessMemberships.userId, userId));

  res.status(200).json({
    success: true,
    user,
    businesses: memberships,
  });
};

// Register API routes
router.post(
  "/register",
  registerLimiter,
  requireTrustedOrigin,
  registerHandler,
);

router.post("/login", loginLimiter, requireTrustedOrigin, loginHandler);

router.post("/refresh", refreshLimiter, requireTrustedOrigin, refreshHandler);

router.post("/logout", requireTrustedOrigin, logoutHandler);

router.get("/me", requireAuth, meHandler);

export default router;
