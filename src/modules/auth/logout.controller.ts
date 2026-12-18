import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { userModel } from "../users/user.model";
import { clearAuthCookie } from "./authCookie";
import { invalidateUserCache, SafeUser } from "../users/userCache.service";

/**
 * Logs out by bumping tokenVersion, which revokes every token issued so far
 * (a stolen cookie stops working too), then clears the cookie.
 */
const logoutUser = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    await userModel.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
    await invalidateUserCache(user._id);
    clearAuthCookie(res);

    res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.LOGGED_OUT,
      route: "/login",
    });
  } catch (err) {
    console.log(ERROR_MESSAGES.LOGOUT_ERROR, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};
export default logoutUser;
