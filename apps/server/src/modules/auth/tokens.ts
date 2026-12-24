
import { createHash, randomBytes } from "node:crypto";
import type { Response } from "express";
import type { CookieOptions } from "express";
import { SignJWT, jwtVerify } from "jose";
import { env } from "../../config/env.js";

export const ACCESS_COOKIE_NAME = "smartstock_access";

export const REFRESH_COOKIE_NAME = "smartstock_refresh";

export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000;

export const REFRESH_TOKEN_TTL_MS =
  7 * 24 * 60 * 60 * 1000;

const jwtSecret = new TextEncoder().encode(
  env.ACCESS_TOKEN_SECRET
);

const ISSUER = "smartstock-api";
const AUDIENCE = "smartstock-web";

export interface AccessClaims {
  userId: string;
  sessionId: string;
}

export function generateRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export async function createAccessToken(
  userId: string,
  sessionId: string
): Promise<string> {
  return new SignJWT({
    sid: sessionId,
  })
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
    })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(jwtSecret);
}

export async function verifyAccessToken(
  token: string
): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(
      token,
      jwtSecret,
      {
        algorithms: ["HS256"],
        issuer: ISSUER,
        audience: AUDIENCE,
      }
    );

    if (
      typeof payload.sub !== "string" ||
      typeof payload.sid !== "string"
    ) {
      return null;
    }

    return {
      userId: payload.sub,
      sessionId: payload.sid,
    };
  } catch {
    return null;
  }
}

function baseCookieOptions(path: string): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path,
  };
}

export function setAuthCookies(
  response: Response,
  accessToken: string,
  refreshToken: string
): void {
  response.cookie(
    ACCESS_COOKIE_NAME,
    accessToken,
    {
      ...baseCookieOptions("/api"),
      maxAge: ACCESS_TOKEN_TTL_MS,
    }
  );

  response.cookie(
    REFRESH_COOKIE_NAME,
    refreshToken,
    {
      ...baseCookieOptions("/api/auth"),
      maxAge: REFRESH_TOKEN_TTL_MS,
    }
  );
}

export function clearAuthCookies(response: Response): void {
  response.clearCookie(
    ACCESS_COOKIE_NAME,
    baseCookieOptions("/api")
  );

  response.clearCookie(
    REFRESH_COOKIE_NAME,
    baseCookieOptions("/api/auth")
  );
}
