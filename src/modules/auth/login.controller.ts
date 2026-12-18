import bcrypt from "bcrypt";
import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { userModel } from "../users/user.model";
import { normalizeEmail } from "../../shared/validate";
import { startSession } from "./session.service";
import { conversationModel } from "../conversations/conversation.model";
import { invalidateUserCache } from "../users/userCache.service";
import { readGuestIdFromRequest } from "./guest.controller";

// Compared against when the user doesn't exist, so response time doesn't reveal whether an email is registered.
const DUMMY_HASH = bcrypt.hashSync("lingo-timing-equaliser", 10);

const loginUser = async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({
        status: false,
        message: ERROR_MESSAGES.INVALID_CREDENTIALS,
      });
    }

    const user = await userModel.findOne({ email }).select("+password");

    // Social-login accounts have no password; tell the user which button to use.
    if (user && user.loginWith !== "PASSWORD") {
      return res.status(400).json({
        status: false,
        message: `${ERROR_MESSAGES.USER_EXISTS} ${user.loginWith}`,
      });
    }

    const isPasswordMatch = await bcrypt.compare(password, user?.password || DUMMY_HASH);

    if (!user || !isPasswordMatch) {
      return res.status(401).json({
        status: false,
        message: ERROR_MESSAGES.INVALID_CREDENTIALS,
      });
    }

    const guestId = await readGuestIdFromRequest(req);
    if (guestId && String(user._id) !== guestId) {
      await conversationModel.updateMany(
        { userId: guestId },
        { $set: { userId: user._id, importedFromGuest: true } }
      );
      await userModel.deleteOne({ _id: guestId, isGuest: true });
      await invalidateUserCache(guestId);
    }

    startSession(res, user);

    res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.LOGIN_SUCCESS,
      route: "/",
    });
  } catch (err) {
    console.log(ERROR_MESSAGES.USER_LOGIN_ERROR, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.USER_LOGIN_ERROR,
    });
  }
};

export default loginUser;
