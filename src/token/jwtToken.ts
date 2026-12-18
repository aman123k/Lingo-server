import Jwt from "jsonwebtoken";

export interface TokenPayload {
  _id: string;
  v: number; // must match user.tokenVersion
}

const getTokenKey = (): string => {
  const key = process.env.TOKEN_KEY;
  if (!key || key.length < 32) {
    throw new Error(
      "TOKEN_KEY must be set to a random secret of at least 32 characters (e.g. `openssl rand -base64 48`)."
    );
  }
  return key;
};

/** Fails fast at startup when the signing secret is missing or too weak. */
export const assertTokenKey = () => {
  getTokenKey();
};

/**
 * Signs a token containing only the user id and token version.
 * Profile data, plan and password hash are never put in the token: they are loaded fresh on each request.
 */
const createToken = (user: { _id: unknown; tokenVersion?: number }) => {
  const payload: TokenPayload = {
    _id: String(user._id),
    v: user.tokenVersion ?? 0,
  };
  return Jwt.sign(payload, getTokenKey(), {
    algorithm: "HS256",
    expiresIn: "30d",
  });
};

const verifyToken = (token: string): TokenPayload | null => {
  try {
    if (!token) return null;
    const decoded = Jwt.verify(token, getTokenKey(), {
      algorithms: ["HS256"],
    }) as Partial<TokenPayload>;
    if (typeof decoded?._id !== "string") return null;
    return { _id: decoded._id, v: typeof decoded.v === "number" ? decoded.v : 0 };
  } catch {
    return null;
  }
};

export { createToken, verifyToken };
