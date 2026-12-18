import { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { ERROR_MESSAGES } from "../shared/constants/messages";

// Logged-in routes are limited per user (so users behind one NAT/Wi-Fi don't share a bucket);
// anonymous routes are limited per IP.
const userOrIpKey = (req: Request) =>
  req.user?._id ? `user:${req.user._id}` : ipKeyGenerator(req.ip ?? "");

const tooMany = (message: string) => ({ status: false, message });

// Login / register: 20 attempts per 15 minutes per IP.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany(ERROR_MESSAGES.AUTH_REQUEST_ERROR),
});

// Sending a reset code: 3 per hour per IP.
export const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany(ERROR_MESSAGES.OTP_REQUEST_ERROR),
});

// Checking a reset code: 10 per 15 minutes per IP (each code also dies after 5 wrong tries).
export const verifyOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany(ERROR_MESSAGES.OTP_VERIFY_LIMIT),
});

// AI conversation replies: burst protection only. Daily plan quotas are enforced per mode in runConversation.
export const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: tooMany(ERROR_MESSAGES.TOO_MANY_MESSAGES),
});

// Translation + grammar feedback: separate bucket so they never eat into chat replies.
export const assistLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: tooMany(ERROR_MESSAGES.TOO_MANY_MESSAGES),
});

// Support requests send email: 5 per hour per user.
export const supportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: tooMany(ERROR_MESSAGES.SUPPORT_LIMIT),
});

// Data export is heavy: 3 per hour per user.
export const exportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: tooMany(ERROR_MESSAGES.TOO_MANY_MESSAGES),
});

// Server-side TTS synthesis: 90 requests per minute per user
// (each reply is fetched in a few sentence-sized parts).
export const ttsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 90,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: tooMany(ERROR_MESSAGES.TOO_MANY_MESSAGES),
});

// Guest session creation: 3 per hour per IP.
export const guestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: tooMany(ERROR_MESSAGES.GUEST_BUSY),
});
