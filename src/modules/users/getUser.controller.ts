import { Request, Response } from "express";
import { SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { SafeUser, toPublicUser } from "./userCache.service";

// The auth middleware has already loaded the current user (from Redis or MongoDB).
const getUserInfo = async (req: Request, res: Response) => {
  res.status(200).json({
    status: true,
    message: SUCCESS_MESSAGES.USER_RETRIEVED,
    data: toPublicUser(req.user as SafeUser),
  });
};

export default getUserInfo;
