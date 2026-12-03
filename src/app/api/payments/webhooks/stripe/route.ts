import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";
import { markPaymentPaid, verifyStripeWebhook } from "@/lib/payments/core";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !verifyStripeWebhook(rawBody, signature, secret))
    return new NextResponse("Invalid webhook signature", { status: 400 });
  try {
    const event = JSON.parse(rawBody);
    if (!event.id || !event.type)
      return new NextResponse("Invalid event", { status: 400 });
    const session = event.data?.object;
    if (
      [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
      ].includes(event.type)
    ) {
      if (session?.payment_status !== "paid")
        return NextResponse.json({ received: true, pending: true });
      const orderId = Number(session.metadata?.greenmarket_order_id);
      if (!Number.isInteger(orderId))
        return new NextResponse("Missing GreenMarket order reference", {
          status: 400,
        });
      const [rows] = await db().execute<
        (RowDataPacket & { total: string; currency: string })[]
      >("SELECT total,currency FROM orders WHERE id=? LIMIT 1", [orderId]);
      const order = rows[0];
      if (!order) return new NextResponse("Unknown order", { status: 404 });
      const amount = Number(session.amount_total) / 100;
      if (
        Number(order.total).toFixed(2) !== amount.toFixed(2) ||
        order.currency.toLowerCase() !== String(session.currency).toLowerCase()
      )
        return new NextResponse("Amount or currency mismatch", { status: 400 });
      await markPaymentPaid({
        provider: "stripe",
        orderId,
        gatewayOrderId: String(session.id),
        providerPaymentId: String(session.payment_intent || session.id),
        amount,
        currency: String(session.currency).toUpperCase(),
        eventId: String(event.id),
        rawEvent: event,
      });
    } else if (event.type === "checkout.session.expired") {
      await db().execute(
        "UPDATE payments SET status='failed',raw_event=? WHERE provider='stripe' AND gateway_order_id=? AND status<>'paid'",
        [rawBody, session?.id || ""],
      );
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook error", error);
    return new NextResponse("Webhook processing failed", { status: 500 });
  }
}
