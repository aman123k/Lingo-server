import { Request, Response } from "express";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { SafeUser } from "../users/userCache.service";
import { getXpSummary } from "./xp.service";

export const getProgressXp = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const summary = await getXpSummary(user._id);
    if (!summary) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.USER_NOT_FOUND,
      });
    }
    return res.status(200).json({
      status: true,
      data: summary,
    });
  } catch (err) {
    console.error("Failed to fetch XP progress:", err);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};
