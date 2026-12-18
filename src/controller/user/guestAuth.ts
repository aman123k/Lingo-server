import bcrypt from "bcrypt";
import crypto from "crypto";
import { Request, Response } from "express";
import { Resend } from "resend";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../constants/messages";
import { startSession } from "../../lib/session";
import {
  invalidateUserCache,
  toPublicUser,
  toSafeUser,
} from "../../lib/userCache";
import {
  cleanString,
  escapeHtml,
  isStrongPassword,
  normalizeEmail,
  PASSWORD_RULE_MESSAGE,
} from "../../lib/validate";
import { userModel } from "../../model/userModel";
import client from "../../redis/redisClient";
import { verifyToken } from "../../token/jwtToken";

const GUEST_TTL_MS = 24 * 60 * 60 * 1000;

const getGuestHourlyCap = (): number => {
  const parsed = Number(process.env.GUEST_HOURLY_CAP ?? "500");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 500;
};

/**
 * Extracts a valid, currently active guest user's `_id` from the request's auth cookie,
 * if the caller is currently signed in as a guest.
 */
export const readGuestIdFromRequest = async (
  req: Request
): Promise<string | null> => {
  const token = req.cookies?.Lingo;
  if (!token) return null;

  const decoded = verifyToken(token) as { _id?: string; v?: number } | null;
  if (!decoded?._id) return null;

  const user = await userModel
    .findById(decoded._id)
    .select("isGuest tokenVersion")
    .lean();
  if (!user || !user.isGuest) return null;
  if ((decoded.v ?? 0) !== (user.tokenVersion ?? 0)) return null;

  return String(user._id);
};

/** Creates a 24-hour guest session with no email/password/survey required. */
export const createGuest = async (req: Request, res: Response) => {
  try {
    const cap = getGuestHourlyCap();
    const hourKey = `guest:count:${new Date().toISOString().slice(0, 13)}`;
    try {
      const count = await client.incr(hourKey);
      if (count === 1) {
        await client.expire(hourKey, 3600);
      }
      if (count > cap) {
        return res.status(429).json({
          status: false,
          message: ERROR_MESSAGES.GUEST_BUSY,
        });
      }
    } catch (err) {
      console.error("Redis guest cap check failed:", err);
    }

    const guest = await userModel.create({
      name: "Guest",
      email: `guest-${crypto.randomUUID()}@guest.invalid`,
      loginWith: "GUEST",
      isGuest: true,
      guestExpiresAt: new Date(Date.now() + GUEST_TTL_MS),
      isSurveyComplete: true,
      languageLevel: "Beginner",
      translationLanguage: "Hindi",
      subscriptionPlan: "free",
    });

    startSession(res, guest, GUEST_TTL_MS);

    return res.status(201).json({
      status: true,
      data: toPublicUser(toSafeUser(guest)),
      route: "/learning-modes/chat",
    });
  } catch (err) {
    console.error("Failed to create guest session:", err);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.USER_CREATION_ERROR,
    });
  }
};

const sendWelcomeEmail = async (email: string, name: string) => {
  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.SENDER_EMAIL;
  if (!apiKey || !sender || apiKey === "re_your_resend_api_key") return;

  try {
    const resend = new Resend(apiKey);
    await resend.emails.send({
      from: sender,
      to: email,
      subject: "Welcome to Lingo!",
      html: `<p>Hi ${escapeHtml(name)},</p><p>Your Lingo account is ready and your guest chat history has been saved.</p>`,
    });
  } catch (err) {
    console.warn("Welcome email failed:", err);
  }
};

/** Converts the current guest user document into a full PASSWORD account in place. */
export const upgradeGuest = async (req: Request, res: Response) => {
  try {
    if (!req.user?.isGuest) {
      return res.status(403).json({
        status: false,
        message: ERROR_MESSAGES.GUEST_ONLY,
      });
    }

    const name = cleanString(req.body?.name, 60);
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!name) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_NAME });
    }
    if (!email) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_EMAIL });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({ status: false, message: PASSWORD_RULE_MESSAGE });
    }

    const existing = await userModel.findOne({
      email,
      _id: { $ne: req.user._id },
    });
    if (existing) {
      return res.status(409).json({
        status: false,
        message:
          existing.loginWith === "PASSWORD"
            ? ERROR_MESSAGES.EMAIL_TAKEN
            : `${ERROR_MESSAGES.USER_EXISTS} ${existing.loginWith}`,
      });
    }

    const hashPassword = await bcrypt.hash(password, 10);

    const updated = await userModel.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          name,
          email,
          password: hashPassword,
          loginWith: "PASSWORD",
          isGuest: false,
          subscriptionPlan: "free",
        },
        $unset: { guestExpiresAt: "" },
        $inc: { tokenVersion: 1 },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.USER_NOT_FOUND,
      });
    }

    await invalidateUserCache(String(updated._id));
    startSession(res, updated);
    void sendWelcomeEmail(email, name);

    return res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.REGISTER_SUCCESS,
      data: toPublicUser(toSafeUser(updated)),
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({
        status: false,
        message: ERROR_MESSAGES.EMAIL_TAKEN,
      });
    }
    console.error("Guest upgrade failed:", err);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.USER_CREATION_ERROR,
    });
  }
};
