import { Request, Response } from "express";
import { Type } from "@google/genai";
import client from "../../config/redis";
import { generate, generateJson, getLastConversations } from "../../ai/genaiClient";
import {
  DEFAULT_QUESTION_COUNT,
  INTERVIEW_SENIORITIES,
  interviewPrompt,
  interviewScorecardPrompt,
  InterviewRole,
  InterviewSeniority,
  MAX_QUESTION_COUNT,
  MIN_QUESTION_COUNT,
} from "../../ai/prompts/interview.prompt";
import { wrapTranscript } from "../../ai/prompts/sessionSummary.prompt";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { checkFeatureLimit } from "../../shared/plans";
import { cleanSessionId } from "../../shared/validate";
import { User } from "../users/user.model";
import { SafeUser } from "../users/userCache.service";
import { conversationModel } from "./conversation.model";
import { readUserMessage, runConversation } from "./runConversation.service";

export interface InterviewScorecard {
  overallScore: number;
  questions: Array<{ question: string; score: number; better_answer: string }>;
  tips: string[];
}

const SCORECARD_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overallScore: { type: Type.INTEGER },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          score: { type: Type.INTEGER },
          better_answer: { type: Type.STRING },
        },
        required: ["question", "score", "better_answer"],
      },
    },
    tips: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["overallScore", "questions", "tips"],
};

const SCORECARD_TTL = 60 * 60 * 24 * 7;

const parseRole = (val: unknown): InterviewRole | null => {
  if (typeof val !== "string") return null;
  const cleaned = val.replace(/·/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length < 2 || cleaned.length > 60) return null;
  return cleaned;
};

const parseQuestionCount = (val: unknown): number => {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_QUESTION_COUNT;
  return Math.max(MIN_QUESTION_COUNT, Math.min(MAX_QUESTION_COUNT, Math.round(n)));
};

const parseSeniority = (val: unknown): InterviewSeniority | null =>
  typeof val === "string" && (INTERVIEW_SENIORITIES as readonly string[]).includes(val)
    ? (val as InterviewSeniority)
    : null;

const parseTopic = (
  topic?: string
): { role: InterviewRole; seniority: InterviewSeniority; totalQuestions: number } => {
  if (topic) {
    const [rawRole, rawSen, rawCount] = topic.split("·").map((s) => s.trim());
    const role = parseRole(rawRole);
    const seniority = parseSeniority(rawSen);
    // Legacy topics saved as "Role · Seniority" had 6 questions.
    const parsedCount = Number(rawCount);
    const totalQuestions =
      Number.isFinite(parsedCount) &&
      parsedCount >= MIN_QUESTION_COUNT &&
      parsedCount <= MAX_QUESTION_COUNT
        ? Math.round(parsedCount)
        : 6;
    if (role && seniority) return { role, seniority, totalQuestions };
  }
  return {
    role: "Software Developer",
    seniority: "Fresher",
    totalQuestions: DEFAULT_QUESTION_COUNT,
  };
};

export const startInterview = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const role = parseRole(req.body?.role);
  const seniority = parseSeniority(req.body?.seniority);
  const totalQuestions = parseQuestionCount(req.body?.totalQuestions);

  if (!role || !seniority) {
    return res.status(400).json({
      status: false,
      message: "Please enter a valid interview role (2–60 characters) and seniority.",
    });
  }

  if (!(await checkFeatureLimit(req, res, "interview"))) return;

  const requestedId = cleanSessionId(req.body?.chatSessionId);
  const chatSessionId = requestedId !== "default" ? requestedId : `interview-${Date.now()}`;
  const topic = `${role} · ${seniority} · ${totalQuestions}`;

  try {
    const firstQuestion = (
      await generate(
        `Start the mock interview for a ${seniority} ${role} candidate.`,
        interviewPrompt(user as unknown as User, role, seniority, 1, totalQuestions),
        "chat"
      )
    ).trim();

    const firstMessage = await conversationModel.create({
      role: "model",
      conversationMode: "interview",
      content: firstQuestion,
      userId: user._id,
      chatSessionId,
      topic,
      timestamp: new Date(),
    });

    return res.status(200).json({
      status: true,
      data: {
        chatSessionId,
        topic,
        firstMessage,
      },
    });
  } catch (err) {
    console.error("Start interview failed:", err);
    return res.status(503).json({
      status: false,
      message: ERROR_MESSAGES.AI_BUSY,
    });
  }
};

export const interviewChat = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const chatSessionId = cleanSessionId(req.body?.chatSessionId);

  try {
    const existing = await conversationModel
      .find({
        userId: user._id,
        conversationMode: "interview",
        chatSessionId,
      })
      .select("role topic content")
      .sort({ timestamp: 1 })
      .lean();

    if (existing.length === 0 || existing[0]?.role !== "model") {
      return res.status(400).json({
        status: false,
        message: "Start an interview first.",
      });
    }

    const topicStr =
      existing[0]?.topic || (typeof req.query.topic === "string" ? req.query.topic : "");
    const { role, seniority, totalQuestions } = parseTopic(topicStr);
    const topic = `${role} · ${seniority} · ${totalQuestions}`;

    const userTurnsSoFar = existing.filter((m) => m.role === "user").length;
    const isFinished =
      userTurnsSoFar >= totalQuestions ||
      existing.some(
        (m) => m.role === "model" && m.content.includes("Your interview scorecard is ready")
      );
    if (isFinished) {
      let cachedScorecard: InterviewScorecard | null = null;
      try {
        const cached = await client.get(`interview_scorecard:${user._id}:${chatSessionId}`);
        if (cached) cachedScorecard = JSON.parse(cached) as InterviewScorecard;
      } catch {
        cachedScorecard = null;
      }
      return res.status(409).json({
        status: false,
        message: "This interview is already complete.",
        ...(cachedScorecard ? { scorecard: cachedScorecard } : {}),
      });
    }

    // Turns 1..(totalQuestions - 1) use the standard streaming conversation flow
    if (userTurnsSoFar < totalQuestions - 1) {
      const nextQ = userTurnsSoFar + 2;
      return await runConversation(req, res, {
        mode: "interview",
        systemInstruction: interviewPrompt(
          user as unknown as User,
          role,
          seniority,
          nextQ,
          totalQuestions
        ),
        fields: { topic },
        historyFilter: { chatSessionId },
      });
    }

    // Final turn: save answer, generate scorecard, and return closing message + scorecard
    const messageText = readUserMessage(req.body);
    if (!messageText) {
      return res.status(400).json({
        status: false,
        message: "Please provide your answer (1-1000 characters).",
      });
    }

    const userDoc = await conversationModel.create({
      role: "user",
      conversationMode: "interview",
      content: messageText,
      userId: user._id,
      chatSessionId,
      topic,
      timestamp: new Date(),
    });

    const history = await getLastConversations(
      String(user._id),
      "interview",
      { chatSessionId },
      40
    );
    const chronological = [...history].reverse();
    const transcript = chronological
      .map((m) => `${m.role === "user" ? "Candidate" : "Interviewer"}: ${m.content}`)
      .join("\n");

    const rawScorecard = await generateJson<InterviewScorecard>(
      wrapTranscript(transcript),
      interviewScorecardPrompt(role, seniority, totalQuestions),
      SCORECARD_SCHEMA,
      "utility"
    );

    const scorecard: InterviewScorecard = {
      overallScore: Math.max(0, Math.min(10, Math.round(Number(rawScorecard.overallScore) || 0))),
      questions: (Array.isArray(rawScorecard.questions) ? rawScorecard.questions : []).slice(
        0,
        totalQuestions
      ),
      tips: (Array.isArray(rawScorecard.tips) ? rawScorecard.tips : []).slice(0, 3),
    };

    try {
      await client.set(
        `interview_scorecard:${user._id}:${chatSessionId}`,
        JSON.stringify(scorecard),
        { EX: SCORECARD_TTL }
      );
    } catch (err) {
      console.error("Redis interview scorecard write failed:", err);
    }

    const closingText = `Thank you for a great conversation—we've covered all ${totalQuestions} questions! Your interview scorecard is ready.`;
    const replyDoc = await conversationModel.create({
      role: "model",
      conversationMode: "interview",
      content: closingText,
      userId: user._id,
      chatSessionId,
      topic,
      timestamp: new Date(),
    });

    const payload = {
      status: true,
      userMessage: { _id: String(userDoc._id) },
      reply: { _id: String(replyDoc._id), content: closingText },
      scorecard,
    };

    if (req.query.stream === "1") {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`event: done\ndata: ${JSON.stringify(payload)}\n\n`);
      return res.end();
    }

    return res.status(200).json(payload);
  } catch (err) {
    console.error("Interview chat failed:", err);
    return res.status(503).json({
      status: false,
      message: ERROR_MESSAGES.AI_BUSY,
    });
  }
};

export const getInterviewScorecard = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const chatSessionId = cleanSessionId(req.query.chatSessionId);

  try {
    const cached = await client.get(`interview_scorecard:${user._id}:${chatSessionId}`);
    if (!cached) {
      return res.status(404).json({ status: false, message: "Scorecard not found" });
    }
    return res.status(200).json({ status: true, data: JSON.parse(cached) });
  } catch (err) {
    console.error("Get interview scorecard failed:", err);
    return res.status(500).json({ status: false, message: "Could not load scorecard" });
  }
};
