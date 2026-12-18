import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { userModel } from "./user.model";
import { conversationModel } from "../conversations/conversation.model";
import { contactModel } from "../support/contact.model";
import { savedWordModel } from "../words/savedWord.model";
import { characterModel } from "../characters/character.model";
import { xpEventModel } from "../progress/xpEvent.model";
import { removeUserFromLeagues } from "../league/league.service";
import { clearAuthCookie } from "../auth/authCookie";
import { invalidateUserCache, SafeUser } from "./userCache.service";

const deleteUser = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;

    // Delete the account and everything tied to it.
    const [deletedUser] = await Promise.all([
      userModel.findByIdAndDelete(user._id),
      conversationModel.deleteMany({ userId: user._id }),
      contactModel.deleteMany({ userEmail: user.email }),
      savedWordModel.deleteMany({ userId: user._id }),
      characterModel.deleteMany({ ownerId: user._id }),
      xpEventModel.deleteMany({ userId: user._id }),
      removeUserFromLeagues(String(user._id)),
    ]);

    if (!deletedUser) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.USER_NOT_FOUND,
      });
    }

    clearAuthCookie(res);
    await invalidateUserCache(user._id);

    return res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.DELETE_USER,
      route: "/login",
    });
  } catch (error) {
    console.error(ERROR_MESSAGES.DELETE_USER_ERROR, error);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

export default deleteUser;
