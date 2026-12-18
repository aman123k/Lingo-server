import { Response } from "express";

const isProd = process.env.NODE_ENV === "production";

/**
 * Sets authentication cookie with JWT token
 */
const setAuthCookie = (res: Response, token: string) => {
  res.cookie("Lingo", token, {
    httpOnly: true,
    secure: isProd,
    path: "/",
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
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
