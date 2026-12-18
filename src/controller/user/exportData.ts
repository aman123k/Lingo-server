import { Request, Response } from "express";
import { ERROR_MESSAGES } from "../../constants/messages";
import { conversationModel } from "../../model/conversationModel";
import { contactModel } from "../../model/contactModel";
import { SafeUser, toPublicUser } from "../../lib/userCache";

/** Lets a user download everything Lingo stores about them as a JSON file. */
const exportData = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;

    const [conversations, supportRequests] = await Promise.all([
      conversationModel
        .find({ userId: user._id })
        .select("-__v -userId")
        .sort({ timestamp: 1 })
        .lean(),
      contactModel.find({ userEmail: user.email }).select("-__v").lean(),
    ]);

    const fileName = `lingo-data-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.status(200).send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          profile: toPublicUser(user),
          conversations,
          supportRequests,
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error("Data export failed:", err);
    res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

export default exportData;
