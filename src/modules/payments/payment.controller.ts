import { Request, Response } from "express";
import Razorpay from "razorpay";
import crypto from "crypto";
import { userModel } from "../users/user.model";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import client from "../../config/redis";
import { nextExpiry, PLAN_CATALOG } from "../../shared/plans";
import { refreshUserCache, SafeUser, toPublicUser, toSafeUser } from "../users/userCache.service";

type PaidPlan = keyof typeof PLAN_CATALOG;

interface OrderRecord {
  userId: string;
  plan: PaidPlan;
  amount: number;
}

const ORDER_TTL_SECONDS = 24 * 60 * 60;
const orderKey = (orderId: string) => `order:${orderId}`;
const paymentKey = (paymentId: string) => `payment:${paymentId}`;

const getKeys = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
};

const safeEqualHex = (a: string, b: string) => {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const hmac = (secret: string, data: string | Buffer) =>
  crypto.createHmac("sha256", secret).update(data).digest("hex");

/**
 * Activates a plan for a paid order exactly once (the payment id is the idempotency key),
 * whether the confirmation comes from the browser or from the Razorpay webhook.
 * Returns the updated user, or null if this payment was already applied.
 */
const applyPayment = async (order: OrderRecord, paymentId: string) => {
  const firstTime = await client.set(paymentKey(paymentId), order.userId, {
    NX: true,
    EX: 400 * 24 * 60 * 60,
  });
  if (!firstTime) return null;

  const user = await userModel.findById(order.userId);
  if (!user) return null;

  user.subscriptionPlan = order.plan;
  user.subscriptionExpiresAt = nextExpiry(user, order.plan);
  await user.save();
  // Put the upgraded user straight into Redis so every request sees the new plan immediately.
  await refreshUserCache(user);
  return user;
};

/**
 * Creates a Razorpay order for the selected plan.
 * The price comes from the server-side catalog, and the order is remembered together with the
 * user and plan, so verification can't be used to claim a different (more expensive) plan.
 */
export const createOrder = async (req: Request, res: Response) => {
  try {
    const keys = getKeys();
    if (!keys) {
      return res
        .status(503)
        .json({ status: false, message: ERROR_MESSAGES.PAYMENT_NOT_CONFIGURED });
    }

    const plan = req.body?.plan as PaidPlan;
    if (!plan || !(plan in PLAN_CATALOG)) {
      return res.status(400).json({
        status: false,
        message: "Plan type ('gold' or 'platinum') is required",
      });
    }

    const user = req.user as SafeUser;
    const amount = PLAN_CATALOG[plan].amountInPaise;

    const razorpay = new Razorpay({ key_id: keys.keyId, key_secret: keys.keySecret });
    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `rcpt_${plan}_${Date.now()}`,
      notes: { userId: user._id, plan },
    });

    const record: OrderRecord = { userId: user._id, plan, amount };
    await client.set(orderKey(order.id), JSON.stringify(record), { EX: ORDER_TTL_SECONDS });

    return res.status(200).json({
      status: true,
      message: "Order created successfully",
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: keys.keyId,
      },
    });
  } catch (error) {
    console.error("Error creating Razorpay order:", error);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

/**
 * Verifies the checkout signature and activates the plan stored with the order.
 * Any `plan` sent by the browser is ignored.
 */
export const verifyPayment = async (req: Request, res: Response) => {
  try {
    const keys = getKeys();
    if (!keys) {
      return res
        .status(503)
        .json({ status: false, message: ERROR_MESSAGES.PAYMENT_NOT_CONFIGURED });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string"
    ) {
      return res.status(400).json({
        status: false,
        message: "Missing payment verification parameters",
      });
    }

    const expected = hmac(keys.keySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (!safeEqualHex(expected, razorpay_signature)) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.PAYMENT_INVALID });
    }

    const user = req.user as SafeUser;
    const raw = await client.get(orderKey(razorpay_order_id));
    const order = raw ? (JSON.parse(raw) as OrderRecord) : null;

    if (!order || order.userId !== user._id) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.PAYMENT_ORDER_UNKNOWN });
    }

    const updated = await applyPayment(order, razorpay_payment_id);
    // null = already applied (e.g. the webhook got there first): return the current state.
    const current = updated ?? (await userModel.findById(user._id));
    if (!current) {
      return res.status(404).json({ status: false, message: ERROR_MESSAGES.USER_NOT_FOUND });
    }

    return res.status(200).json({
      status: true,
      message: `Successfully subscribed to ${order.plan.toUpperCase()} plan!`,
      data: toPublicUser(toSafeUser(current)),
    });
  } catch (error) {
    console.error("Error verifying Razorpay payment:", error);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

/**
 * Razorpay webhook (configure the "order.paid" event in the Razorpay dashboard and set
 * RAZORPAY_WEBHOOK_SECRET). Activates the plan even if the user closed the browser before
 * the checkout callback ran. Mounted with a raw body parser so the signature can be checked.
 */
export const paymentWebhook = async (req: Request, res: Response) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) return res.status(503).json({ status: false });

    const signature = req.headers["x-razorpay-signature"];
    const body = req.body as Buffer;
    if (typeof signature !== "string" || !Buffer.isBuffer(body)) {
      return res.status(400).json({ status: false });
    }
    if (!safeEqualHex(hmac(secret, body), signature)) {
      return res.status(400).json({ status: false });
    }

    const event = JSON.parse(body.toString("utf8"));
    if (event?.event === "order.paid") {
      const orderEntity = event.payload?.order?.entity;
      const paymentEntity = event.payload?.payment?.entity;
      const raw = orderEntity?.id ? await client.get(orderKey(orderEntity.id)) : null;
      const order: OrderRecord | null = raw
        ? JSON.parse(raw)
        : orderEntity?.notes?.userId && orderEntity?.notes?.plan in PLAN_CATALOG
          ? {
              userId: String(orderEntity.notes.userId),
              plan: orderEntity.notes.plan,
              amount: Number(orderEntity.amount),
            }
          : null;

      // Only activate when the amount actually paid matches the plan price.
      if (
        order &&
        paymentEntity?.id &&
        Number(orderEntity.amount_paid) >= PLAN_CATALOG[order.plan].amountInPaise
      ) {
        await applyPayment(order, paymentEntity.id);
      }
    }

    return res.status(200).json({ status: true });
  } catch (error) {
    console.error("Razorpay webhook error:", error);
    return res.status(500).json({ status: false });
  }
};
