import { config } from "dotenv";
config(); // Must be called before any other imports read process.env

import cors from "cors";
import cookieParser from "cookie-parser";
import express, { Request, Response, NextFunction, Application } from "express";
import compression from "compression";
import connectDb from "./config/db";
import web from "./routes/index";
import client from "./config/redis";
import { warmKokoro } from "./modules/tts/kokoro.service";
import { stopWorker } from "./modules/tts/kokoroWorker";
import { startGuestCleanup } from "./shared/guestCleanup";
import { startCronJobs, stopCronJobs } from "./shared/cron";
import { assertTokenKey } from "./modules/auth/jwt";
import { paymentWebhook } from "./modules/payments/payment.controller";

const startServer = async () => {
  try {
    // Refuse to start with a missing/weak JWT secret.
    assertTokenKey();

    const app: Application = express();

    // Hide Express signature and trust first proxy (e.g. Render, Heroku)
    app.disable("x-powered-by");
    app.set("trust proxy", 1);

    // Security headers (this server only returns JSON, so a locked-down CSP is safe).
    app.use((req: Request, res: Response, next: NextFunction) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
      res.setHeader("Cross-Origin-Resource-Policy", "same-site");
      res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
      if (process.env.NODE_ENV === "production") {
        res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      }
      next();
    });

    app.get("/status", (req: Request, res: Response) => {
      res.json({ status: "ok" });
    });

    // Razorpay webhook needs the raw body to check its signature, so it's mounted before express.json().
    app.post(
      "/api/payment/webhook",
      express.raw({ type: "application/json", limit: "1mb" }),
      paymentWebhook
    );

    app.use(cookieParser());
    app.use(
      compression({
        filter: (req, res) => {
          if (req.query.stream === "1") return false;
          const ct = res.getHeader("Content-Type");
          if (typeof ct === "string" && ct.includes("text/event-stream")) return false;
          return compression.filter(req, res);
        },
      })
    );
    app.use(express.json({ limit: "100kb" }));
    app.use(express.urlencoded({ extended: false, limit: "100kb" }));

    const allowedOrigins = (process.env.REQUEST_URL || "http://localhost:3000")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);

    // CSRF protection: the auth cookie is sent cross-site (SameSite=None in production), so any
    // state-changing request coming from a browser must carry an allowed Origin.
    app.use((req: Request, res: Response, next: NextFunction) => {
      const origin = req.headers.origin;
      if (
        ["GET", "HEAD", "OPTIONS"].includes(req.method) ||
        !origin ||
        allowedOrigins.includes(origin)
      ) {
        return next();
      }
      return res.status(403).json({ status: false, message: "Origin not allowed" });
    });

    app.use(
      cors({
        credentials: true,
        origin: (origin, callback) => {
          // Requests without Origin (server-to-server, curl) carry no browser cookies to abuse.
          callback(null, !origin || allowedOrigins.includes(origin));
        },
      })
    );

    // Connect to MongoDB and Redis before accepting traffic.
    await connectDb(process.env.DATABASE_URL as string);
    await client.connect();

    app.use("/", web);

    app.use((req: Request, res: Response) => {
      res.status(404).json({ status: false, message: "Not found" });
    });

    // Last-resort error handler: never leak stack traces to clients.
    app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
      if (err?.type === "entity.parse.failed") {
        return res.status(400).json({ status: false, message: "Invalid JSON body" });
      }
      if (err?.type === "entity.too.large") {
        return res.status(413).json({ status: false, message: "Request body too large" });
      }
      console.error("Unhandled error:", err);
      res.status(500).json({ status: false, message: "Internal Server Error" });
    });

    const port: number = parseInt(process.env.PORT || "4000", 10);
    const server = app.listen(port, () => {
      console.log(`server is running on  http://localhost:${port}`);
      warmKokoro();
    });

    const cleanupTimer = startGuestCleanup();
    startCronJobs();

    // Clean shutdown (nodemon restarts send SIGTERM): stop the TTS worker before exiting,
    // otherwise the ONNX runtime can abort and leave the port half-closed.
    let shuttingDown = false;
    const shutdown = async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      clearInterval(cleanupTimer);
      stopCronJobs();
      server.close();
      await stopWorker();
      await client.quit().catch(() => undefined);
      process.exit(0);
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
  } catch (err) {
    console.error("Error while server is getting started:", err);
    process.exit(1);
  }
};
startServer();
