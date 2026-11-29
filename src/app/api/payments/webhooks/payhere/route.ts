
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import {
  markPaymentPaid,
  verifyPayHereNotification,
} from "@/lib/payments/core";

export const runtime = "nodejs";

type PayHereOrder = RowDataPacket & {
  id: number;
  order_number: string;
  total: string | number;
  currency: string;
};

export async function POST(request: Request) {
  try {
    // Read PayHere form notification.
    const form = new URLSearchParams(await request.text());
    const data = Object.fromEntries(form.entries());

    const merchantId = process.env.PAYHERE_MERCHANT_ID;
    const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;

    if (!merchantId || !merchantSecret) {
      console.error("PayHere merchant configuration is missing.");
      return new NextResponse("Payment configuration error", {
        status: 500,
      });
    }

    // Check required notification fields.
    const requiredFields = [
      "merchant_id",
      "order_id",
      "payhere_amount",
      "payhere_currency",
      "status_code",
      "md5sig",
    ];

    for (const field of requiredFields) {
      if (!data[field]) {
        return new NextResponse("Missing notification fields", {
          status: 400,
        });
      }
    }

    // Verify merchant ID.
    if (data.merchant_id !== merchantId) {
      return new NextResponse("Invalid merchant", {
        status: 400,
      });
    }

    // Verify PayHere notification signature.
    if (!verifyPayHereNotification(data, merchantSecret)) {
      return new NextResponse("Invalid signature", {
        status: 400,
      });
    }

    // Validate amount.
    const notificationAmount = Number(data.payhere_amount);

    if (
      !Number.isFinite(notificationAmount) ||
      notificationAmount <= 0
    ) {
      return new NextResponse("Invalid payment amount", {
        status: 400,
      });
    }

    // Find the matching GreenMarket order and PayHere payment.
    const [rows] = await db().execute<PayHereOrder[]>(
      `SELECT
         o.id,
         o.order_number,
         o.total,
         o.currency
       FROM orders o
       INNER JOIN payments p ON p.order_id = o.id
       WHERE o.order_number = ?
         AND p.provider = 'payhere'
       ORDER BY p.id DESC
       LIMIT 1`,
      [data.order_id]
    );

    const order = rows[0];

    if (!order) {
      return new NextResponse("Unknown order", {
        status: 404,
      });
    }

    // Verify amount and currency against the database.
    const databaseAmount = Number(order.total);

    if (
      databaseAmount.toFixed(2) !== notificationAmount.toFixed(2) ||
      order.currency.toUpperCase() !==
        data.payhere_currency.toUpperCase()
    ) {
      console.error("PayHere amount or currency mismatch.", {
        orderNumber: order.order_number,
        databaseAmount,
        notificationAmount,
        databaseCurrency: order.currency,
        notificationCurrency: data.payhere_currency,
      });

      return new NextResponse("Amount or currency mismatch", {
        status: 400,
      });
    }

    // PayHere status code 2 = successful payment.
    if (data.status_code === "2") {
      await markPaymentPaid({
        provider: "payhere",
        orderId: order.id,
        gatewayOrderId: data.order_id,
        providerPaymentId: data.payment_id || data.order_id,
        amount: notificationAmount,
        currency: data.payhere_currency,
        eventId:
          data.payment_id ||
          `${data.order_id}:${data.status_code}`,
        rawEvent: data,
      });
    }

    // PayHere status code 0 = pending payment.
    else if (data.status_code === "0") {
      await db().execute(
        `UPDATE payments
         SET status = 'pending',
             raw_event = ?
         WHERE order_id = ?
           AND provider = 'payhere'
           AND status <> 'paid'`,
        [JSON.stringify(data), order.id]
      );
    }

    // PayHere status codes -1 and -2 = cancelled or failed.
    else if (
      data.status_code === "-1" ||
      data.status_code === "-2"
    ) {
      await db().execute(
        `UPDATE payments
         SET status = 'failed',
             raw_event = ?
         WHERE order_id = ?
           AND provider = 'payhere'
           AND status <> 'paid'`,
        [JSON.stringify(data), order.id]
      );

      await db().execute(
        `UPDATE orders
         SET status = 'cancelled'
         WHERE id = ?
           AND status = 'pending'`,
        [order.id]
      );
    }

    // PayHere status code -3 = chargeback.
    // This records the refund/chargeback status only.
    // Seller earnings and download/enrollment entitlements
    // need a separate reversal process.
    else if (data.status_code === "-3") {
      await db().execute(
        `UPDATE payments
         SET status = 'refunded',
             raw_event = ?
         WHERE order_id = ?
           AND provider = 'payhere'
           AND status = 'paid'`,
        [JSON.stringify(data), order.id]
      );

      await db().execute(
        `UPDATE orders
         SET status = 'refunded'
         WHERE id = ?
           AND status = 'paid'`,
        [order.id]
      );
    }

    // Unknown status code.
    else {
      console.warn("Unknown PayHere status code:", data.status_code);
    }

    return new NextResponse("OK", {
      status: 200,
    });
  } catch (error) {
    console.error("PayHere webhook error:", error);

    return new NextResponse("Webhook processing failed", {
      status: 500,
    });
  }
}
