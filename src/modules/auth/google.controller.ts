import { Request, Response } from "express";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { normalizeEmail } from "../../shared/validate";
import { oauthSignIn } from "./oauthSignIn.service";

interface GoogleTokenInfo {
  aud?: string;
  azp?: string;
  email?: string;
  email_verified?: string | boolean;
  expires_in?: string;
  error_description?: string;
}

interface GoogleUserInfo {
  name?: string;
  email?: string;
}

/**
 * Google OAuth authentication handler.
 * The browser sends a Google access token. Before trusting it we confirm with Google that it was issued
 * to OUR client id (so a token obtained by some other app can't be replayed here) and that the email is verified.
 */
const googleAuth = async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
      console.error("GOOGLE_CLIENT_ID is not set on the server.");
      return res
        .status(500)
        .json({ status: false, message: ERROR_MESSAGES.GOOGLE_AUTH_SERVER_ERROR });
    }
    if (!token) {
      return res.status(401).json({ status: false, message: ERROR_MESSAGES.GOOGLE_TOKEN_INVALID });
    }

    const infoResponse = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`
    );
    const info = (await infoResponse.json()) as GoogleTokenInfo;

    const issuedToUs = info.aud === clientId || info.azp === clientId;
    const emailVerified = info.email_verified === true || info.email_verified === "true";
    const email = normalizeEmail(info.email);

    if (!infoResponse.ok || !issuedToUs || !emailVerified || !email) {
      return res.status(401).json({ status: false, message: ERROR_MESSAGES.GOOGLE_TOKEN_INVALID });
    }

    // tokeninfo has no display name; fetch it from the userinfo endpoint (token sent in a header, not the URL).
    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const profile = profileResponse.ok ? ((await profileResponse.json()) as GoogleUserInfo) : {};

    return await oauthSignIn(req, res, "GOOGLE", email, profile.name ?? "");
  } catch (err) {
    console.log(ERROR_MESSAGES.GOOGLE_AUTH_SERVER_ERROR, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.GOOGLE_AUTH_SERVER_ERROR,
    });
  }
};

export default googleAuth;
