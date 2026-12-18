import Jwt from "jsonwebtoken";
import { config } from "dotenv";
config();

const getTokenKey = (): string => {
  const key = process.env.TOKEN_KEY;
  if (!key) {
    throw new Error("Missing required TOKEN_KEY environment variable");
  }
  return key;
};

const createToken = (user: object) => {
  const token = Jwt.sign(user, getTokenKey(), {
    algorithm: "HS256",
    expiresIn: "30d",
  });
  return token;
};

const verifyToken = (token: string) => {
  try {
    if (!token) return null;
    const userInfo = Jwt.verify(token, getTokenKey(), {
      algorithms: ["HS256"],
    });
    return userInfo;
  } catch {
    return null;
  }
};

export { createToken, verifyToken };
