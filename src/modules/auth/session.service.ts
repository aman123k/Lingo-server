import { Response } from "express";
import { createToken } from "./jwt";
import setAuthCookie from "./authCookie";

/** Signs a token for the user and stores it in the HTTP-only auth cookie. */
export const startSession = (
  res: Response,
  user: { _id: unknown; tokenVersion?: number },
  maxAgeMs?: number
) => {
  setAuthCookie(res, createToken(user), maxAgeMs);
};
