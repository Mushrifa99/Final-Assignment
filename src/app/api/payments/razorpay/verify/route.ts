import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import { markPaymentPaid, verifyRazorpaySignature } from "@/lib/payments/core";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  let body: {
    orderId?: number;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid verification request." },
      { status: 400 },
    );
  }
  const orderId = Number(body.orderId);
  const gatewayOrderId = String(body.razorpay_order_id || "");
  const paymentId = String(body.razorpay_payment_id || "");
  const signature = String(body.razorpay_signature || "");
  if (!Number.isInteger(orderId) || !gatewayOrderId || !paymentId || !signature)
    return NextResponse.json(
      { error: "Missing payment verification fields." },
      { status: 400 },
    );
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret)
    return NextResponse.json(
      { error: "Razorpay is not configured." },
      { status: 503 },
    );
  try {
    const [rows] = await db().execute<
      (RowDataPacket & {
        id: number;
        buyer_id: number;
        total: string;
        currency: string;
        gateway_order_id: string | null;
      })[]
    >(
      "SELECT o.id,o.buyer_id,o.total,o.currency,p.gateway_order_id FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=? AND p.provider='razorpay' ORDER BY p.id DESC LIMIT 1",
      [orderId],
    );
    const order = rows[0];
    if (
      !order ||
      order.buyer_id !== user.id ||
      !order.gateway_order_id ||
      order.gateway_order_id !== gatewayOrderId
    )
      return NextResponse.json(
        {
          error:
            "Order does not belong to this account or gateway reference does not match.",
        },
        { status: 403 },
      );
    if (
      !verifyRazorpaySignature(
        order.gateway_order_id,
        paymentId,
        signature,
        secret,
      )
    )
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 },
      );
    const auth = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${secret}`,
    ).toString("base64");
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
      { headers: { Authorization: `Basic ${auth}` }, cache: "no-store" },
    );
    const remote = await response.json();
    if (
      !response.ok ||
      remote.status !== "captured" ||
      remote.order_id !== gatewayOrderId ||
      Number(remote.amount) !== Math.round(Number(order.total) * 100) ||
      remote.currency !== order.currency
    )
      return NextResponse.json(
        {
          error:
            "Razorpay has not confirmed a captured payment for this exact order.",
        },
        { status: 409 },
      );
    await markPaymentPaid({
      provider: "razorpay",
      orderId,
      gatewayOrderId,
      providerPaymentId: paymentId,
      amount: Number(order.total),
      currency: order.currency,
      rawEvent: remote,
    });
    return NextResponse.json({
      ok: true,
      orderId,
      status: "paid",
      redirectTo: `/order-success?order=${orderId}`,
    });
  } catch (error) {
    console.error("Razorpay verification error", error);
    return NextResponse.json(
      { error: "Unable to verify payment with Razorpay." },
      { status: 500 },
    );
  }
}
