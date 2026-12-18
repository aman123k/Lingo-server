import bcrypt from "bcrypt";
import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { userModel } from "../users/user.model";
import {
  cleanString,
  isStrongPassword,
  normalizeEmail,
  pickSurvey,
  PASSWORD_RULE_MESSAGE,
} from "../../shared/validate";

const registerUser = async (req: Request, res: Response) => {
  try {
    const name = cleanString(req.body?.name, 60);
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!name) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_NAME });
    }
    if (!email) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_EMAIL });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({ status: false, message: PASSWORD_RULE_MESSAGE });
    }

    const existing = await userModel.findOne({ email });
    if (existing) {
      return res.status(409).json({
        status: false,
        message:
          existing.loginWith === "PASSWORD"
            ? ERROR_MESSAGES.EMAIL_TAKEN
            : `${ERROR_MESSAGES.USER_EXISTS} ${existing.loginWith}`,
      });
    }

    const hashPassword = await bcrypt.hash(password, 10);

    await userModel.create({
      name,
      email,
      password: hashPassword,
      loginWith: "PASSWORD",
      isSurveyComplete: true,
      ...pickSurvey(req.body),
    });

    res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.REGISTER_SUCCESS,
      route: "/",
    });
  } catch (err: any) {
    // Two simultaneous sign-ups with the same email hit the unique index.
    if (err?.code === 11000) {
      return res.status(409).json({ status: false, message: ERROR_MESSAGES.EMAIL_TAKEN });
    }
    console.log(ERROR_MESSAGES.USER_CREATION_ERROR, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.USER_CREATION_ERROR,
    });
  }
};

export default registerUser;
