import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../constants/messages";
import { userModel } from "../model/userModel";
import { pickSurvey } from "../lib/validate";
import { startSession } from "../lib/session";
import { invalidateUserCache } from "../lib/userCache";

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

    startSession(res, user);
    return res.status(200).json({
      status: true,
      message: successMessage,
      route: user.isSurveyComplete ? "/" : "/survey",
    });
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
