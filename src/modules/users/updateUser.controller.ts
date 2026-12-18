import bcrypt from "bcrypt";
import { Request, Response } from "express";
import { userModel } from "./user.model";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { conversationModel } from "../conversations/conversation.model";
import { cleanString, isStrongPassword, PASSWORD_RULE_MESSAGE } from "../../shared/validate";
import { invalidateUserCache, SafeUser, toPublicUser, toSafeUser } from "./userCache.service";
import { startSession } from "../auth/session.service";

/**
 * Updates the profile (title === "Profile") or learning preferences (anything else).
 * - Email can't be changed here: that would need verification of the new address.
 * - Changing the password requires the current password and signs out other sessions.
 */
const updateUser = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const { title, currentPassword, updatePass } = req.body ?? {};
    const update: Record<string, unknown> = {};
    let passwordChanged = false;

    if (title === "Profile") {
      if (req.body?.name !== undefined) {
        const name = cleanString(req.body.name, 60);
        if (!name) {
          return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_NAME });
        }
        update.name = name;
      }

      if (updatePass) {
        if (user.loginWith !== "PASSWORD") {
          return res
            .status(400)
            .json({ status: false, message: ERROR_MESSAGES.PASSWORD_NOT_AVAILABLE });
        }
        if (!isStrongPassword(updatePass)) {
          return res.status(400).json({ status: false, message: PASSWORD_RULE_MESSAGE });
        }
        const withPassword = await userModel.findById(user._id).select("+password");
        const matches =
          typeof currentPassword === "string" &&
          !!withPassword?.password &&
          (await bcrypt.compare(currentPassword, withPassword.password));
        if (!matches) {
          return res
            .status(401)
            .json({ status: false, message: ERROR_MESSAGES.CURRENT_PASSWORD_WRONG });
        }
        update.password = await bcrypt.hash(updatePass, 10);
        passwordChanged = true;
      }
    } else {
      const translationLanguage = cleanString(req.body?.translationLanguage, 60);
      const languageLevel = cleanString(req.body?.languageLevel, 60);
      const learningStyle = cleanString(req.body?.learningStyle, 60);

      if (translationLanguage) update.translationLanguage = translationLanguage;
      if (languageLevel) update.languageLevel = languageLevel;
      if (learningStyle) update.learningStyle = learningStyle;
      if (typeof req.body?.showInLeague === "boolean") {
        update.showInLeague = req.body.showInLeague;
      }

      // Saved translations are in the old language: drop them so they're re-translated on demand.
      if (translationLanguage && translationLanguage !== user.translationLanguage) {
        await conversationModel.updateMany(
          { userId: user._id },
          { $unset: { translatedContent: "" } }
        );
      }
    }

    const updatedUser = await userModel.findByIdAndUpdate(
      user._id,
      passwordChanged ? { ...update, $inc: { tokenVersion: 1 } } : update,
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.USER_NOT_FOUND,
      });
    }

    await invalidateUserCache(user._id);

    // Other devices were signed out by the version bump; keep this one signed in.
    if (passwordChanged) startSession(res, updatedUser);

    return res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.PROFILE_UPDATE,
      data: toPublicUser(toSafeUser(updatedUser)),
    });
  } catch (error) {
    console.error(ERROR_MESSAGES.UPDATE_USER_ERROR, error);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

export default updateUser;
