import { Request, Response } from "express";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { normalizeEmail } from "../../shared/validate";
import { oauthSignIn } from "./oauthSignIn.service";

type GitHubToken = {
  access_token?: string;
  error?: string;
};

type GitHubUser = {
  name?: string | null;
  login?: string;
};

type GitHubEmail = {
  email: string;
  primary: boolean;
  verified: boolean;
};

/**
 * GitHub OAuth handler. The browser sends the OAuth "code"; we exchange it for an access token,
 * then use the account's PRIMARY + VERIFIED email (the public profile email can be empty or unverified).
 */
const GitHubAuth = async (req: Request, res: Response) => {
  try {
    const code = req.headers.authorization?.split(" ")[1];
    if (!code) {
      return res.status(401).json({ status: false, message: ERROR_MESSAGES.GITHUB_TOKEN_INVALID });
    }

    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_KEY,
        code,
      }),
    });
    const tokenData = (await tokenResponse.json()) as GitHubToken;
    const accessToken = tokenData?.access_token;

    if (!accessToken) {
      return res.status(401).json({ status: false, message: ERROR_MESSAGES.GITHUB_TOKEN_INVALID });
    }

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "lingo-app",
    };

    const [userResponse, emailsResponse] = await Promise.all([
      fetch("https://api.github.com/user", { headers }),
      fetch("https://api.github.com/user/emails", { headers }),
    ]);

    if (!userResponse.ok || !emailsResponse.ok) {
      return res.status(401).json({ status: false, message: ERROR_MESSAGES.GITHUB_TOKEN_INVALID });
    }

    const profile = (await userResponse.json()) as GitHubUser;
    const emails = (await emailsResponse.json()) as GitHubEmail[];
    const primary = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified) : undefined;
    const email = normalizeEmail(primary?.email);

    if (!email) {
      return res
        .status(400)
        .json({ status: false, message: ERROR_MESSAGES.GITHUB_NO_VERIFIED_EMAIL });
    }

    return await oauthSignIn(req, res, "GITHUB", email, profile.name || profile.login || "");
  } catch (err) {
    console.log(ERROR_MESSAGES.GITHUB_AUTH_SERVER_ERROR, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.GITHUB_AUTH_SERVER_ERROR,
    });
  }
};

export default GitHubAuth;
