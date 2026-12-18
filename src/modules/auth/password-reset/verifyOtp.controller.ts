import bcrypt from "bcrypt";
import { Request, Response } from "express";
import { userModel } from "../../users/user.model";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../../shared/constants/messages";
import { isStrongPassword, normalizeEmail, PASSWORD_RULE_MESSAGE } from "../../../shared/validate";
import { consumeOtp } from "./otpStore.service";
import { startSession } from "../session.service";
import { invalidateUserCache } from "../../users/userCache.service";

/**
 * Resets a password with the emailed code.
 * The code is bound to the email it was sent to, is single-use, and dies after 5 wrong attempts.
 * A successful reset signs out every other session (tokenVersion bump).
 */
const verifyOtp = async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const { otp, newPassword } = req.body ?? {};

    if (!email) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_EMAIL });
    }
    // Check the password rule before using up the code, so a weak password doesn't burn it.
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({ status: false, message: PASSWORD_RULE_MESSAGE });
    }

    const valid = await consumeOtp(email, otp);
    if (!valid) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.OTP_INVALID });
    }

    const user = await userModel.findOne({ email, loginWith: "PASSWORD" });
    if (!user) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.OTP_INVALID });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();
    await invalidateUserCache(String(user._id));

    startSession(res, user);

    res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.PASSWORD_RESET,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      status: false,
      message: "Failed to verify OTP",
    });
  }
};

export default verifyOtp;
