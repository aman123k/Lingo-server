import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { userModel } from "../users/user.model";
import { pickSurvey } from "../../shared/validate";
import { startSession } from "./session.service";
import { invalidateUserCache } from "../users/userCache.service";
import { conversationModel } from "../conversations/conversation.model";
import { readGuestIdFromRequest } from "./guest.controller";

type Provider = "GOOGLE" | "GITHUB";

/**
 * Shared login/registration for OAuth providers, called only with an email the provider has verified.
 * Finds the user by exact email, refuses accounts registered with a different method,
 * fills in the survey if it wasn't completed, and starts a session.
 */
export const oauthSignIn = async (
  req: Request,
  res: Response,
  provider: Provider,
  email: string,
  name: string
) => {
  const survey = pickSurvey(req.body);
  const successMessage =
    provider === "GOOGLE"
      ? SUCCESS_MESSAGES.GOOGLE_LOGIN_SUCCESS
      : SUCCESS_MESSAGES.GITHUB_LOGIN_SUCCESS;

  const guestId = await readGuestIdFromRequest(req);
  const user = await userModel.findOne({ email });

  if (user) {
    if (user.loginWith !== provider) {
      return res.status(400).json({
        status: false,
        message: `${ERROR_MESSAGES.USER_EXISTS} ${user.loginWith}`,
      });
    }

    if (!user.isSurveyComplete && survey.languageLevel) {
      user.set({ ...survey, isSurveyComplete: true });
      await user.save();
      await invalidateUserCache(String(user._id));
    }

    // Merge guest conversations into the existing account and remove the guest user.
    if (guestId && String(user._id) !== guestId) {
      await conversationModel.updateMany(
        { userId: guestId },
        { $set: { userId: user._id, importedFromGuest: true } }
      );
      await userModel.deleteOne({ _id: guestId, isGuest: true });
      await invalidateUserCache(guestId);
    }

    startSession(res, user);
    return res.status(200).json({
      status: true,
      message: successMessage,
      route: user.isSurveyComplete ? "/" : "/survey",
    });
  }

  // Convert the guest user in place so their chat history is preserved.
  if (guestId) {
    const converted = await userModel.findByIdAndUpdate(
      guestId,
      {
        $set: {
          name: name || email.split("@")[0],
          email,
          loginWith: provider,
          isGuest: false,
          isSurveyComplete: true,
          ...survey,
          subscriptionPlan: "free",
        },
        $unset: { guestExpiresAt: "" },
        $inc: { tokenVersion: 1 },
      },
      { new: true }
    );
    if (converted) {
      await invalidateUserCache(guestId);
      startSession(res, converted);
      return res.status(200).json({
        status: true,
        message: SUCCESS_MESSAGES.REGISTER_SUCCESS,
        route: "/",
      });
    }
  }

  const newUser = await userModel.create({
    name: name || email.split("@")[0],
    email,
    loginWith: provider,
    isSurveyComplete: Boolean(survey.languageLevel),
    ...survey,
    subscriptionPlan: "free",
  });

  startSession(res, newUser);
  return res.status(200).json({
    status: true,
    message: SUCCESS_MESSAGES.REGISTER_SUCCESS,
    route: newUser.isSurveyComplete ? "/" : "/survey",
  });
};
