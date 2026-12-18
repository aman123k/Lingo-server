import { Request, Response } from "express";
import { Resend } from "resend";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../../shared/constants/messages";
import { userModel } from "../../users/user.model";
import { otpEmail } from "./otp.template";
import { normalizeEmail, escapeHtml } from "../../../shared/validate";
import { issueOtp } from "./otpStore.service";

/**
 * Sends a password-reset code.
 * The response is the same whether or not the account exists, so this endpoint can't be used
 * to discover which emails are registered.
 */
const sendOtp = async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_EMAIL });
    }

    const genericSuccess = () =>
      res.status(200).json({ status: true, message: SUCCESS_MESSAGES.OTP_SENT_TO_MAIL });

    const user = await userModel.findOne({ email });
    if (!user) return genericSuccess();

    const resend = new Resend(process.env.RESEND_API_KEY as string);
    const from = process.env.SENDER_EMAIL as string;

    // Google/GitHub accounts have no password: remind them how they signed up instead of sending a code.
    if (user.loginWith !== "PASSWORD") {
      const provider = user.loginWith === "GITHUB" ? "GitHub" : "Google";
      await resend.emails.send({
        from,
        to: email,
        subject: "Signing in to Lingo",
        html: `<p>Hi ${escapeHtml(user.name)},</p>
<p>Someone asked to reset the password for this email on Lingo. Your account uses <strong>${provider}</strong> sign-in,
so there is no password to reset — just use the "Continue with ${provider}" button on the login page.</p>
<p>If you didn't request this, you can ignore this email.</p>`,
      });
      return genericSuccess();
    }

    const otp = await issueOtp(email);

    const { error } = await resend.emails.send({
      from,
      to: email,
      subject: "Your OTP for Password Reset",
      html: otpEmail(user, otp),
    });

    if (error) {
      console.error(ERROR_MESSAGES.FAIL_TO_SEND_OTP, error);
      return res.status(500).json({
        status: false,
        message: ERROR_MESSAGES.FAIL_TO_SEND_OTP,
      });
    }

    return genericSuccess();
  } catch (err) {
    console.log(ERROR_MESSAGES.FAIL_TO_SEND_OTP, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.FAIL_TO_SEND_OTP,
    });
  }
};
export default sendOtp;
