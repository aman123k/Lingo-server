import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../modules/auth/jwt";
import { ERROR_MESSAGES } from "../shared/constants/messages";
import { getCachedUser, SafeUser } from "../modules/users/userCache.service";
import { clearAuthCookie } from "../modules/auth/authCookie";

// Extend Express Request interface to include 'user'
declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

/**
 * Authenticates the request from the HTTP-only "Lingo" cookie.
 * The token only carries the user id + version; the current user record is loaded
 * (from Redis or MongoDB) so plan, profile and revocation are always up to date.
 */
const verifyTokenMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token: string = req.cookies?.Lingo;

    if (!token) {
      return res.status(401).json({
        status: false,
        message: ERROR_MESSAGES.UNAUTHORIZED,
      });
    }

    const payload = verifyToken(token);
    const user: SafeUser | null = payload ? await getCachedUser(payload._id) : null;

    const isExpiredGuest =
      Boolean(user?.isGuest) &&
      Boolean(user?.guestExpiresAt) &&
      new Date(user!.guestExpiresAt).getTime() < Date.now();

    // Unknown user, expired guest, or a token issued before the last logout / password change.
    if (!payload || !user || isExpiredGuest || (user.tokenVersion ?? 0) !== payload.v) {
      clearAuthCookie(res);
      return res.status(401).json({
        status: false,
        message: ERROR_MESSAGES.INVALID_TOKEN,
      });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

export default verifyTokenMiddleware;
