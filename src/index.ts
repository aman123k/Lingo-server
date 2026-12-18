import { config } from "dotenv";
config(); // Must be called before any other imports read process.env

import cors from "cors";
import cookieParser from "cookie-parser";
import express, { Request, Response, Application } from "express";
import compression from "compression";
import connectDb from "./db/connectDb";
import web from "./router/web";
import client from "./redis/redisClient";

const startServer = async () => {
  try {
    const app: Application = express();

    // Hide Express signature and trust first proxy (e.g. Render, Heroku)
    app.disable("x-powered-by");
    app.set("trust proxy", 1);

    // Security headers
    app.use((req: Request, res: Response, next) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()"
      );
      if (process.env.NODE_ENV === "production") {
        res.setHeader(
          "Strict-Transport-Security",
          "max-age=31536000; includeSubDomains"
        );
      }
      next();
    });

    app.get("/status", (req: Request, res: Response) => {
      res.json({ status: "ok" });
    });
    // Middleware setup
    app.use(cookieParser());
    app.use(compression());
    app.use(express.json({ limit: "1mb" }));
    app.use(express.urlencoded({ extended: true, limit: "1mb" }));
    // Enable CORS with credentials for configured origins
    const allowedOrigins = (process.env.REQUEST_URL || "http://localhost:3000")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
    app.use(
      cors({
        credentials: true,
        origin: (origin, callback) => {
          if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
          }
          return callback(new Error("Not allowed by CORS"));
        },
      })
    );

    // Connect to MongoDB
    await connectDb(process.env.DATABASE_URL as string);
    app.use("/", web);
    // Connect to Redis
    await client.connect();

    // Start the server
    const port: number = parseInt(process.env.PORT || "4000", 10);

    const server = app.listen(port, () => {
      console.log(`server is running on  http://localhost:${port}`);
    });
  } catch (err) {
    console.log(err);
    console.log("Error while server is getting started");
  }
};
startServer();
