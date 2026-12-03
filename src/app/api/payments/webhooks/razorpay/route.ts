import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import { markPaymentPaid, verifyRazorpayWebhook } from "@/lib/payments/core";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") || "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !verifyRazorpayWebhook(rawBody, signature, secret))
    return new NextResponse("Invalid webhook signature", { status: 400 });
  try {
    const event = JSON.parse(rawBody);
    const eventId = String(event.id || "");
    if (!eventId) return new NextResponse("Missing event id", { status: 400 });
    if (event.event === "payment.captured") {
      const payment = event.payload?.payment?.entity;
      const gatewayOrderId = String(
        payment?.order_id || event.payload?.order?.entity?.id || "",
      );
      const paymentId = String(payment?.id || "");
      if (!gatewayOrderId || !paymentId || !payment)
        return new NextResponse("Payment details missing", { status: 400 });
      const [rows] = await db().execute<
        (RowDataPacket & { id: number; total: string; currency: string })[]
      >(
        "SELECT o.id,o.total,o.currency FROM orders o JOIN payments p ON p.order_id=o.id WHERE p.provider='razorpay' AND p.gateway_order_id=? LIMIT 1",
        [gatewayOrderId],
      );
      const order = rows[0];
      if (!order) return new NextResponse("Unknown order", { status: 404 });
      if (
        payment.status !== "captured" ||
        Number(payment.amount) !== Math.round(Number(order.total) * 100) ||
        payment.currency !== order.currency
      )
        return new NextResponse("Payment not captured or amount mismatch", {
          status: 400,
        });
      await markPaymentPaid({
        provider: "razorpay",
        orderId: order.id,
        gatewayOrderId,
        providerPaymentId: paymentId,
        amount: Number(order.total),
        currency: order.currency,
        eventId,
        rawEvent: event,
      });
    } else if (event.event === "payment.failed") {
      const payment = event.payload?.payment?.entity;
      if (payment?.order_id)
        await db().execute(
          "UPDATE payments SET status='failed',raw_event=? WHERE provider='razorpay' AND gateway_order_id=? AND status<>'paid'",
          [rawBody, payment.order_id],
        );
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook error", error);
    return new NextResponse("Webhook processing failed", { status: 500 });
  }
}
