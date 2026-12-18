import express, { Router } from "express";
import googleAuth from "../modules/auth/google.controller";
import GitHubAuth from "../modules/auth/github.controller";
import getUserInfo from "../modules/users/getUser.controller";
import updateSurvey from "../modules/users/survey.controller";
import registerUser from "../modules/auth/register.controller";
import loginUser from "../modules/auth/login.controller";
import logoutUser from "../modules/auth/logout.controller";
import deleteUser from "../modules/users/deleteUser.controller";
import updateUser from "../modules/users/updateUser.controller";
import exportData from "../modules/users/exportData.controller";
import { createOrder, verifyPayment } from "../modules/payments/payment.controller";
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
} from "../middleware/rateLimit.middleware";
import blockGuests from "../middleware/blockGuests.middleware";
import { createGuest, upgradeGuest } from "../modules/auth/guest.controller";
import getTtsAudio from "../modules/tts/tts.controller";
import { getVoices, previewVoice, updateUserVoice } from "../modules/tts/voice.controller";
import { updateTimezone } from "../modules/users/updateTimezone.controller";
import { getProgressXp } from "../modules/progress/xp.controller";
import { getLeague } from "../modules/league/league.controller";
import { rephraseMessage, rephraseTts } from "../modules/conversations/rephrase.controller";
import { getHints } from "../modules/conversations/hints.controller";
import { getSessionSummary } from "../modules/conversations/sessionSummary.controller";
import {
  checkPronunciation,
  getPronunciationTargetText,
  getPronunciationTts,
} from "../modules/conversations/pronunciation.controller";
import {
  getInterviewScorecard,
  interviewChat,
  startInterview,
} from "../modules/conversations/interview.controller";
import {
  deleteWord,
  getReviewWords,
  listWords,
  lookupVocab,
  reviewWord,
  saveWord,
} from "../modules/words/words.controller";
import { getWordOfDay, getWordOfDayTts } from "../modules/word-of-day/wordOfDay.controller";
import verifyTokenMiddleware from "../middleware/auth.middleware";
import sendOtp from "../modules/auth/password-reset/sendOtp.controller";
import verifyOtp from "../modules/auth/password-reset/verifyOtp.controller";
import chatHistory from "../modules/conversations/history.controller";
import chatService from "../modules/conversations/chat.controller";
import translateLanguage from "../modules/translate/translate.controller";
import allCharacters from "../modules/characters/listCharacters.controller";
import {
  createCharacter,
  deleteCharacter,
  updateCharacter,
} from "../modules/characters/customCharacters.controller";
import characterService from "../modules/characters/characterChat.controller";
import allDebates from "../modules/debates/listDebates.controller";
import { getDebateScorecard } from "../modules/debates/debateScorecard.controller";
import allRoleplays from "../modules/roleplays/listRoleplays.controller";
import allTravels from "../modules/travels/listTravels.controller";
import debateService from "../modules/debates/debateChat.controller";
import roleplayService from "../modules/roleplays/roleplayChat.controller";
import travelsService from "../modules/travels/travelChat.controller";
import getFeedback from "../modules/feedback/feedback.controller";
import contact from "../modules/support/contact.controller";
import getProgress from "../modules/progress/progress.controller";
import clearChat from "../modules/conversations/clearChat.controller";
import getChatSessions from "../modules/conversations/sessions.controller";
import learningModeService from "../modules/conversations/learningMode.controller";

const router: Router = express.Router();
const auth = verifyTokenMiddleware;

// ── Authentication (public) ──
router.post("/api/googleAuth", authLimiter, googleAuth);
router.post("/api/githubAuth", authLimiter, GitHubAuth);
router.post("/api/register", authLimiter, registerUser);
router.post("/api/login", authLimiter, loginUser);
router.post("/api/auth/guest", guestLimiter, createGuest);
router.post("/api/auth/guest/upgrade", auth, authLimiter, upgradeGuest);
router.post("/api/forgot-password", otpLimiter, sendOtp);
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
router.post("/api/interview/start", auth, assistLimiter, startInterview);
router.post("/api/interview/chat", auth, chatLimiter, interviewChat);
router.get("/api/interview/scorecard", auth, getInterviewScorecard);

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
router.get("/api/league", auth, getLeague);
router.post("/api/rephrase", auth, assistLimiter, rephraseMessage);
router.get("/api/tts/rephrase", auth, ttsLimiter, rephraseTts);
router.post("/api/hints", auth, assistLimiter, getHints);
router.post("/api/session-summary", auth, assistLimiter, getSessionSummary);
router.post("/api/debate/scorecard", auth, assistLimiter, getDebateScorecard);
router.post("/api/pronunciation", auth, assistLimiter, checkPronunciation);
router.get("/api/pronunciation/target", auth, getPronunciationTargetText);
router.get("/api/tts/pronunciation", auth, ttsLimiter, getPronunciationTts);
router.post("/api/vocab/lookup", auth, assistLimiter, lookupVocab);
router.get("/api/words", auth, listWords);
router.post("/api/words", auth, assistLimiter, saveWord);
router.delete("/api/words/:id", auth, deleteWord);
router.get("/api/words/review", auth, getReviewWords);
router.post("/api/words/:id/review", auth, assistLimiter, reviewWord);
router.get("/api/word-of-day", auth, getWordOfDay);
router.get("/api/tts/word", auth, ttsLimiter, getWordOfDayTts);

// ── Content + history ──
router.get("/api/chatHistory", auth, chatHistory);
router.get("/api/chatSessions", auth, getChatSessions);
router.delete("/api/clearChat", auth, clearChat);
router.get("/api/allCharacter", auth, allCharacters);
router.post("/api/characters", auth, blockGuests, assistLimiter, createCharacter);
router.patch("/api/characters/:id", auth, blockGuests, assistLimiter, updateCharacter);
router.delete("/api/characters/:id", auth, blockGuests, deleteCharacter);
router.get("/api/allDebates", auth, allDebates);
router.get("/api/allRoleplays", auth, allRoleplays);
router.get("/api/allTravels", auth, allTravels);
router.get("/api/userProgress", auth, getProgress);

export default router;
