import express, { Router } from "express";
import googleAuth from "../auth/googleAuth";
import GitHubAuth from "../auth/githubAuth";
import getUserInfo from "../controller/user/getUser";
import updateSurvey from "../controller/survey/updateSurvey";
import registerUser from "../controller/user/registerUser";
import loginUser from "../controller/user/loginUser";
import logoutUser from "../controller/user/logoutUser";
import deleteUser from "../controller/user/deleteUser";
import updateUser from "../controller/user/updateUser";
import exportData from "../controller/user/exportData";
import { createOrder, verifyPayment } from "../controller/payment/paymentController";
import {
  assistLimiter,
  authLimiter,
  chatLimiter,
  exportLimiter,
  guestLimiter,
  otpLimiter,
  supportLimiter,
  ttsLimiter,
  verifyOtpLimiter,
} from "../middleware/rateLimiter";
import blockGuests from "../middleware/blockGuests";
import { createGuest, upgradeGuest } from "../controller/user/guestAuth";
import getTtsAudio from "../controller/tts/ttsController";
import {
  getVoices,
  previewVoice,
  updateUserVoice,
} from "../controller/tts/voiceController";
import { updateTimezone } from "../controller/user/updateTimezone";
import { getProgressXp } from "../controller/progress/xpController";
import { rephraseMessage, rephraseTts } from "../controller/chats/rephraseController";
import { getHints } from "../controller/chats/hintsController";
import { getWordOfDay, getWordOfDayTts } from "../controller/wordOfDay/wordOfDayController";
import verifyTokenMiddleware from "../middleware/verifyToken";
import sentOtp from "../controller/otp/sentOtp";
import verifyOtp from "../controller/otp/verifyOtp";
import chatHistory from "../controller/chats/chatHistory";
import chatService from "../controller/chats/chatService";
import translateLanguage from "../controller/translate/translateLanguage";
import allCharacters from "../controller/characters/allCharacters";
import characterService from "../controller/characters/characterService";
import allDebates from "../controller/debates/allDebates";
import allRoleplays from "../controller/roleplays/allRoleplays";
import allTravels from "../controller/travels/allTravels";
import debateService from "../controller/debates/debatesService";
import roleplayService from "../controller/roleplays/roleplaysService";
import travelsService from "../controller/travels/travelsService";
import getFeedback from "../controller/feedback/getFeedback";
import contact from "../controller/support/contact";
import getProgress from "../controller/progress/getProgress";
import clearChat from "../controller/chats/clearChat";
import getChatSessions from "../controller/chats/getChatSessions";
import learningModeService from "../controller/chats/learningModeService";

const router: Router = express.Router();
const auth = verifyTokenMiddleware;

// ── Authentication (public) ──
router.post("/api/googleAuth", authLimiter, googleAuth);
router.post("/api/githubAuth", authLimiter, GitHubAuth);
router.post("/api/register", authLimiter, registerUser);
router.post("/api/login", authLimiter, loginUser);
router.post("/api/auth/guest", guestLimiter, createGuest);
router.post("/api/auth/guest/upgrade", auth, authLimiter, upgradeGuest);
router.post("/api/forgot-password", otpLimiter, sentOtp);
router.post("/api/verify-otp", verifyOtpLimiter, verifyOtp);

// ── Account ──
router.get("/api/userInformation", auth, getUserInfo);
router.post("/api/survey", auth, updateSurvey);
router.post("/api/updateUserInfo", auth, blockGuests, updateUser);
router.post("/api/logoutUser", auth, logoutUser);
router.delete("/api/deleteUser", auth, blockGuests, deleteUser);
router.get("/api/exportData", auth, blockGuests, exportLimiter, exportData);
router.post("/api/addSupport", auth, blockGuests, supportLimiter, contact);

// ── Payments (the webhook is mounted in index.ts with a raw body parser) ──
router.post("/api/payment/order", auth, blockGuests, createOrder);
router.post("/api/payment/verify", auth, blockGuests, verifyPayment);

// ── AI conversations (limiter runs after auth so it can count per user) ──
router.post("/api/chatService", auth, chatLimiter, chatService);
router.post("/api/characterService", auth, chatLimiter, characterService);
router.post("/api/debateService", auth, chatLimiter, debateService);
router.post("/api/roleplayService", auth, chatLimiter, roleplayService);
router.post("/api/travelsService", auth, chatLimiter, travelsService);
router.post("/api/learningModeService", auth, chatLimiter, learningModeService);

// ── Translation + grammar feedback (separate quota from conversations) ──
router.post("/api/translate", auth, assistLimiter, translateLanguage);
router.post("/api/get-feedback", auth, assistLimiter, getFeedback);

// ── Server-side Kokoro TTS ──
router.get("/api/tts", auth, ttsLimiter, getTtsAudio);
router.get("/api/voices", auth, getVoices);
router.get("/api/voices/preview", auth, ttsLimiter, previewVoice);
router.patch("/api/user/voice", auth, blockGuests, assistLimiter, updateUserVoice);
router.patch("/api/user/timezone", auth, updateTimezone);

// ── Phase 1: XP, Rephrase, Hints, Word of the Day ──
router.get("/api/progress/xp", auth, getProgressXp);
router.post("/api/rephrase", auth, assistLimiter, rephraseMessage);
router.get("/api/tts/rephrase", auth, ttsLimiter, rephraseTts);
router.post("/api/hints", auth, assistLimiter, getHints);
router.get("/api/word-of-day", auth, getWordOfDay);
router.get("/api/tts/word", auth, ttsLimiter, getWordOfDayTts);

// ── Content + history ──
router.get("/api/chatHistory", auth, chatHistory);
router.get("/api/chatSessions", auth, getChatSessions);
router.delete("/api/clearChat", auth, clearChat);
router.get("/api/allCharacter", auth, allCharacters);
router.get("/api/allDebates", auth, allDebates);
router.get("/api/allRoleplays", auth, allRoleplays);
router.get("/api/allTravels", auth, allTravels);
router.get("/api/userProgress", auth, getProgress);

export default router;
