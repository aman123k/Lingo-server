import { Response } from "express";

const isProd = process.env.NODE_ENV === "production";

const DEFAULT_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Sets authentication cookie with JWT token
 */
const setAuthCookie = (res: Response, token: string, maxAgeMs = DEFAULT_COOKIE_MAX_AGE_MS) => {
  res.cookie("Lingo", token, {
    httpOnly: true,
    secure: isProd,
    path: "/",
    expires: new Date(Date.now() + maxAgeMs),
    sameSite: isProd ? "none" : "lax",
  });
};

/**
 * delete authentication cookie
 */

export const clearAuthCookie = (res: Response) => {
  res.cookie("Lingo", "", {
    httpOnly: true,
    secure: isProd,
    path: "/",
    sameSite: isProd ? "none" : "lax",
    maxAge: 0, // 👈 immediately delete
  });
};

export default setAuthCookie;
