import ExcelJS from "exceljs";
import { Request, Response } from "express";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { conversationModel } from "../conversations/conversation.model";
import { contactModel } from "../support/contact.model";
import { savedWordModel } from "../words/savedWord.model";
import { characterModel } from "../characters/character.model";
import { SafeUser, toPublicUser } from "./userCache.service";

/** Neutralizes leading formula characters so exported cells cannot trigger Excel formula execution. */
const safeCell = (value: unknown): string => {
  const str = value == null ? "" : String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
};

/** Lets a user download everything Lingo stores about them as an Excel (.xlsx) workbook. */
const exportData = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const publicUser = toPublicUser(user) as Record<string, any>;

    const [conversations, supportRequests, savedWords, customCharacters] = await Promise.all([
      conversationModel
        .find({ userId: user._id })
        .select("-__v -userId")
        .sort({ timestamp: 1 })
        .lean(),
      contactModel.find({ userEmail: user.email }).select("-__v").lean(),
      savedWordModel
        .find({ userId: user._id })
        .select("-__v -userId")
        .sort({ createdAt: -1 })
        .lean(),
      characterModel
        .find({ ownerId: user._id })
        .select("-__v -ownerId")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Lingo";
    workbook.created = new Date();

    // 1. Profile sheet
    const profileSheet = workbook.addWorksheet("Profile");
    profileSheet.columns = [
      { header: "Field", key: "field", width: 26 },
      { header: "Value", key: "value", width: 48 },
    ];
    profileSheet.getRow(1).font = { bold: true };
    const profileRows: Array<[string, unknown]> = [
      ["Exported At", new Date().toISOString()],
      ["Name", publicUser.name],
      ["Email", publicUser.email],
      ["Login Method", publicUser.loginWith],
      ["Language Level", publicUser.languageLevel],
      ["Learning Goal", publicUser.learningGoal],
      ["Learning Reason", publicUser.learningReason],
      ["Learning Style", publicUser.learningStyle],
      ["Translation Language", publicUser.translationLanguage],
      ["Subscription Plan", publicUser.subscriptionPlan],
      ["Timezone", publicUser.timezone],
      ["Total XP", publicUser.xpTotal ?? 0],
      ["Current Streak", publicUser.streak?.current ?? 0],
      ["Longest Streak", publicUser.streak?.longest ?? 0],
      ["Created At", publicUser.createdAt],
    ];
    for (const [field, value] of profileRows) {
      profileSheet.addRow({ field, value: safeCell(value) });
    }

    // 2. Conversations sheet
    const convSheet = workbook.addWorksheet("Conversations");
    convSheet.columns = [
      { header: "Timestamp", key: "timestamp", width: 24 },
      { header: "Mode", key: "mode", width: 14 },
      { header: "Role", key: "role", width: 10 },
      { header: "Content", key: "content", width: 55 },
      { header: "Correction", key: "correction", width: 45 },
      { header: "Feedback", key: "feedback", width: 45 },
      { header: "Translation", key: "translation", width: 45 },
      { header: "Session ID", key: "sessionId", width: 26 },
    ];
    convSheet.getRow(1).font = { bold: true };
    for (const msg of conversations as Record<string, any>[]) {
      convSheet.addRow({
        timestamp: msg.timestamp ? new Date(msg.timestamp).toISOString() : "",
        mode: safeCell(msg.conversationMode),
        role: safeCell(msg.role),
        content: safeCell(msg.content),
        correction: safeCell(msg.correction),
        feedback: safeCell(msg.feedback),
        translation: safeCell(msg.translatedContent),
        sessionId: safeCell(msg.chatSessionId || "default"),
      });
    }

    // 3. Support Requests sheet
    const supportSheet = workbook.addWorksheet("Support Requests");
    supportSheet.columns = [
      { header: "Created At", key: "createdAt", width: 24 },
      { header: "Subject", key: "subject", width: 32 },
      { header: "Message", key: "message", width: 60 },
    ];
    supportSheet.getRow(1).font = { bold: true };
    for (const item of supportRequests as Record<string, any>[]) {
      supportSheet.addRow({
        createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : "",
        subject: safeCell(item.subject || item.subTitle),
        message: safeCell(item.message || item.subDescription),
      });
    }

    // 4. Saved Words sheet
    const wordsSheet = workbook.addWorksheet("Saved Words");
    wordsSheet.columns = [
      { header: "Word", key: "word", width: 22 },
      { header: "Meaning", key: "meaning", width: 45 },
      { header: "Example", key: "example", width: 45 },
      { header: "Translation", key: "translation", width: 24 },
      { header: "Source", key: "source", width: 14 },
      { header: "Interval Days", key: "intervalDays", width: 14 },
      { header: "Created At", key: "createdAt", width: 24 },
    ];
    wordsSheet.getRow(1).font = { bold: true };
    for (const w of savedWords as Record<string, any>[]) {
      wordsSheet.addRow({
        word: safeCell(w.word),
        meaning: safeCell(w.meaning),
        example: safeCell(w.example),
        translation: safeCell(w.translation),
        source: safeCell(w.source),
        intervalDays: w.intervalDays ?? 1,
        createdAt: w.createdAt ? new Date(w.createdAt).toISOString() : "",
      });
    }

    // 5. Custom Characters sheet
    const charSheet = workbook.addWorksheet("Custom Characters");
    charSheet.columns = [
      { header: "Name", key: "name", width: 24 },
      { header: "Role", key: "role", width: 28 },
      { header: "Gender", key: "gender", width: 12 },
      { header: "Voice", key: "voice", width: 16 },
      { header: "Traits", key: "traits", width: 32 },
      { header: "Backstory", key: "backstory", width: 55 },
    ];
    charSheet.getRow(1).font = { bold: true };
    for (const c of customCharacters as Record<string, any>[]) {
      charSheet.addRow({
        name: safeCell(c.name),
        role: safeCell(c.role),
        gender: safeCell(c.gender),
        voice: safeCell(c.voice),
        traits: safeCell(Array.isArray(c.personalityTraits) ? c.personalityTraits.join(", ") : ""),
        backstory: safeCell(c.backstory),
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const fileName = `lingo-data-${new Date().toISOString().slice(0, 10)}.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.status(200).send(Buffer.from(buffer));
  } catch (err) {
    console.error("Data export failed:", err);
    res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

export default exportData;
