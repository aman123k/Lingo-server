import { Request, Response } from "express";
import { ERROR_MESSAGES } from "../../constants/messages";
import { invalidateUserCache, SafeUser } from "../../lib/userCache";
import { userModel } from "../../model/userModel";

const isValidTimezone = (tz: unknown): tz is string => {
  if (typeof tz !== "string" || !tz.trim() || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
};

export const updateTimezone = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const tz = req.body?.timezone;

  if (!isValidTimezone(tz)) {
    return res.status(400).json({
      status: false,
      message: "Invalid IANA timezone",
    });
  }

  const cleanTz = tz.trim();
  if (user.timezone === cleanTz) {
    return res.status(200).json({ status: true, timezone: cleanTz });
  }

  try {
    await userModel.findByIdAndUpdate(user._id, {
      $set: { timezone: cleanTz },
    });
    await invalidateUserCache(user._id);
    return res.status(200).json({ status: true, timezone: cleanTz });
  } catch (err) {
    console.error("Failed to update timezone:", err);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.UPDATE_USER_ERROR,
    });
  }
};
