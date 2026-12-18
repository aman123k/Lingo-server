import express from "express";
import web from "../src/routes/index";
import { paymentWebhook } from "../src/modules/payments/payment.controller";

const app = express();
app.get("/status", (_req, res) => res.json({ status: "ok" }));
app.post(
  "/api/payment/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  paymentWebhook
);
app.use("/", web);

const collectRoutes = (stack: any[], prefix = ""): string[] => {
  const out: string[] = [];
  for (const layer of stack || []) {
    if (layer.route) {
      const path = (prefix + layer.route.path).replace(/\/+/g, "/") || "/";
      const methods = Object.keys(layer.route.methods)
        .filter((m) => layer.route.methods[m])
        .map((m) => m.toUpperCase());
      const handlers = (layer.route.stack || []).map(
        (s: any) => s.handle?.name || s.name || "anonymous"
      );
      for (const method of methods) {
        out.push(`${method} ${path} [${handlers.join(", ")}]`);
      }
    } else if (layer.name === "router" && layer.handle?.stack) {
      const raw = layer.regexp?.source || "";
      const subPrefix =
        raw === "^\\/?(?=\\/|$)" || raw === "^\\/"
          ? ""
          : raw.replace("^\\", "").replace("\\/?(?=\\/|$)", "").replace(/\\\//g, "/");
      out.push(...collectRoutes(layer.handle.stack, prefix + subPrefix));
    }
  }
  return out;
};

const routes = collectRoutes((app as any)._router?.stack || []);
for (const r of routes) {
  console.log(r);
}
