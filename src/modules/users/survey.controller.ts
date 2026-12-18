import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { userModel } from "./user.model";
import { pickSurvey } from "../../shared/validate";
import { invalidateUserCache, SafeUser } from "./userCache.service";

const updateSurvey = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const survey = pickSurvey(req.body);

    // Guests may only change their translationLanguage; all other survey edits are blocked.
    if (user.isGuest) {
      if (!survey.translationLanguage) {
        return res.status(403).json({
          status: false,
          message: ERROR_MESSAGES.GUEST_ACTION_BLOCKED,
        });
      }
      await userModel.findByIdAndUpdate(user._id, {
        $set: { translationLanguage: survey.translationLanguage },
      });
      await invalidateUserCache(user._id);
      return res.status(201).json({
        status: true,
        message: SUCCESS_MESSAGES.SURVEY_COMPLETED_SUCCESS,
      });
    }

    const updatedUser = await userModel.findByIdAndUpdate(
      user._id,
      { ...survey, isSurveyComplete: Boolean(survey.languageLevel) },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.SURVEY_UPDATE_ERROR,
      });
    }

    await invalidateUserCache(user._id);

    return res.status(201).json({
      status: true,
      message: SUCCESS_MESSAGES.SURVEY_COMPLETED_SUCCESS,
    });
  } catch (err) {
    console.error(ERROR_MESSAGES.SURVEY_UPDATE_ERROR, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.SURVEY_UPDATE_ERROR,
    });
  }
};

export default updateSurvey;
