import { NextFunction, Request, Response } from "express";
import { ERROR_MESSAGES } from "../shared/constants/messages";

/** Blocks guest accounts from accessing full-account or paid-only endpoints. */
const blockGuests = (req: Request, res: Response, next: NextFunction) => {
  if (req.user?.isGuest) {
    return res.status(403).json({
      status: false,
      message: ERROR_MESSAGES.GUEST_ACTION_BLOCKED,
    });
  }
  return next();
};

export default blockGuests;
