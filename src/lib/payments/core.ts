
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export type Gateway = "payhere" | "razorpay" | "stripe";

export type CheckoutLine = {
  kind: "product" | "service" | "course";
  slug: string;
  tier?: string;
};

export type CustomerDetails = {
  name: string;
  phone: string;
  address: string;
  city: string;
  country: string;
};

export function safeEqualHex(a: string, b: string): boolean {
  if (
    !/^[a-f0-9]+$/i.test(a) ||
    !/^[a-f0-9]+$/i.test(b) ||
    a.length !== b.length
  ) {
    return false;
  }

  const aa = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");

  return aa.length === bb.length && timingSafeEqual(aa, bb);
}

export function payHereRequestHash(
  merchantId: string,
  orderId: string,
  amount: string,
  currency: string,
  secret: string
): string {
  const secretHash = createHash("md5")
    .update(secret)
    .digest("hex")
    .toUpperCase();

  return createHash("md5")
    .update(`${merchantId}${orderId}${amount}${currency}${secretHash}`)
    .digest("hex")
    .toUpperCase();
}

export function verifyPayHereNotification(
  data: Record<string, string>,
  secret: string
): boolean {
  const expected = createHash("md5")
    .update(
      `${data.merchant_id}${data.order_id}${data.payhere_amount}${data.payhere_currency}${data.status_code}${createHash("md5")
        .update(secret)
        .digest("hex")
        .toUpperCase()}`
    )
    .digest("hex")
    .toUpperCase();

  return safeEqualHex(expected, data.md5sig || "");
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const expected = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  return safeEqualHex(expected, signature);
}

export function verifyRazorpayWebhook(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  const expected = createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  return safeEqualHex(expected, signature);
}

export function verifyStripeWebhook(
  rawBody: string,
  header: string,
  secret: string,
  toleranceSeconds = 300
): boolean {
  const parts = header.split(",").map((part) => part.split("=", 2));

  const timestamp = parts.find(([key]) => key === "t")?.[1];

  const signatures = parts
    .filter(([key]) => key === "v1")
    .map(([, value]) => value);

  if (
    !timestamp ||
    !/^\d+$/.test(timestamp) ||
    !signatures.length ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSeconds
  ) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  return signatures.some((signature) =>
    safeEqualHex(expected, signature)
  );
}

// CREATE DATABASE ORDER
export async function createDatabaseOrder(
  userId: number,
  lines: CheckoutLine[],
  gateway: Gateway,
  buyerCountry = "XX"
) {
  if (
    !Array.isArray(lines) ||
    lines.length < 1 ||
    lines.length > 20
  ) {
    throw new Error("Your cart is empty or contains too many items.");
  }

  const connection = await db().getConnection();

  try {
    await connection.beginTransaction();

    const resolved: Array<{
      productId: number | null;
      tierId: number | null;
      courseId: number | null;
      sellerId: number | null;
      title: string;
      price: number;
      currency: string;
    }> = [];

    for (const line of lines) {
      if (
        !line ||
        !["product", "service", "course"].includes(line.kind) ||
        typeof line.slug !== "string"
      ) {
        throw new Error("Invalid cart item.");
      }

      if (line.kind === "product") {
        const [rows] = await connection.execute<
          (RowDataPacket & {
            id: number;
            seller_id: number;
            title: string;
            price: string;
            currency: string;
          })[]
        >(
          "SELECT id,seller_id,title,price,currency FROM products WHERE slug=? AND status='approved' LIMIT 1",
          [line.slug]
        );

        const p = rows[0];

        if (!p) {
          throw new Error(
            "A product is unavailable or has not been approved."
          );
        }

        resolved.push({
          productId: p.id,
          tierId: null,
          courseId: null,
          sellerId: p.seller_id,
          title: p.title,
          price: Number(p.price),
          currency: p.currency,
        });
      } else if (line.kind === "service") {
        const [rows] = await connection.execute<
          (RowDataPacket & {
            tier_id: number;
            seller_id: number;
            title: string;
            price: string;
            currency: string;
          })[]
        >(
          "SELECT st.id AS tier_id,s.seller_id,s.title,st.price,st.currency FROM services s JOIN service_tiers st ON st.service_id=s.id WHERE s.slug=? AND s.status='approved' AND st.name=? LIMIT 1",
          [line.slug, line.tier || "Basic"]
        );

        const s = rows[0];

        if (!s) {
          throw new Error(
            "A service package is unavailable or has not been approved."
          );
        }

        resolved.push({
          productId: null,
          tierId: s.tier_id,
          courseId: null,
          sellerId: s.seller_id,
          title: `${s.title} (${line.tier || "Basic"})`,
          price: Number(s.price),
          currency: s.currency,
        });
      } else {
        const [rows] = await connection.execute<
          (RowDataPacket & {
            id: number;
            instructor_id: number;
            title: string;
            price: string;
            currency: string;
          })[]
        >(
          "SELECT id,instructor_id,title,price,currency FROM courses WHERE slug=? AND status='approved' LIMIT 1",
          [line.slug]
        );

        const c = rows[0];

        if (!c) {
          throw new Error(
            "This course is unavailable or has not been approved."
          );
        }

        resolved.push({
          productId: null,
          tierId: null,
          courseId: c.id,
          sellerId: c.instructor_id,
          title: c.title,
          price: Number(c.price),
          currency: c.currency,
        });
      }
    }

    const currencies = [
      ...new Set(
        resolved.map((item) => item.currency.toUpperCase())
      ),
    ];

    if (currencies.length !== 1) {
      throw new Error(
        "Please checkout items using the same currency in one order."
      );
    }

    const currency = currencies[0];

    if (gateway === "razorpay" && currency !== "INR") {
      throw new Error(
        "Razorpay checkout requires INR-priced items."
      );
    }

    if (
      gateway === "payhere" &&
      !["LKR", "USD"].includes(currency)
    ) {
      throw new Error(
        "PayHere checkout currently supports LKR or USD."
      );
    }

    const total = resolved.reduce(
      (sum, item) => sum + item.price,
      0
    );

    if (!Number.isFinite(total) || total <= 0) {
      throw new Error("Invalid order total.");
    }

    const orderNumber = `GM-${Date.now()}-${Math.floor(
      Math.random() * 9000 + 1000
    )}`;

    const [orderResult] = await connection.execute(
      "INSERT INTO orders (order_number,buyer_id,total,currency,buyer_country,status) VALUES (?,?,?,?,?,'pending')",
      [
        orderNumber,
        userId,
        total.toFixed(2),
        currency,
        buyerCountry,
      ]
    );

    const orderId = Number(
      (orderResult as { insertId: number }).insertId
    );

    for (const item of resolved) {
      await connection.execute(
        "INSERT INTO order_items (order_id,product_id,service_tier_id,course_id,seller_id,price,item_title) VALUES (?,?,?,?,?,?,?)",
        [
          orderId,
          item.productId,
          item.tierId,
          item.courseId,
          item.sellerId,
          item.price.toFixed(2),
          item.title,
        ]
      );
    }

    const [paymentResult] = await connection.execute(
      "INSERT INTO payments (order_id,provider,amount,currency,status) VALUES (?,?,?,?,'created')",
      [orderId, gateway, total.toFixed(2), currency]
    );

    const paymentId = Number(
      (paymentResult as { insertId: number }).insertId
    );

    await connection.commit();

    return {
      orderId,
      orderNumber,
      paymentId,
      total,
      currency,
      lines: resolved,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// SAVE GATEWAY ORDER
export async function setGatewayOrder(
  paymentId: number,
  gatewayOrderId: string,
  providerReference?: string | null
) {
  await db().execute(
    "UPDATE payments SET gateway_order_id=?, provider_reference=COALESCE(?,provider_reference), status='pending' WHERE id=?",
    [
      gatewayOrderId,
      providerReference || null,
      paymentId,
    ]
  );
}

// MARK PAYMENT AS PAID
export async function markPaymentPaid(args: {
  provider: Gateway;
  orderId: number;
  gatewayOrderId?: string | null;
  providerPaymentId: string;
  amount: number;
  currency: string;
  eventId?: string;
  rawEvent?: unknown;
}) {
  const connection = await db().getConnection();

  try {
    await connection.beginTransaction();

    // Prevent duplicate webhook processing
    if (args.eventId) {
      try {
        await connection.execute(
          "INSERT INTO payment_webhook_events (provider,event_id) VALUES (?,?)",
          [args.provider, args.eventId]
        );
      } catch (error) {
        if (
          (error as { code?: string }).code === "ER_DUP_ENTRY"
        ) {
          await connection.rollback();
          return { duplicate: true };
        }

        throw error;
      }
    }

    // Fetch order and buyer details
    const [orders] = await connection.execute<
      (RowDataPacket & {
        id: number;
        order_number: string;
        buyer_id: number;
        total: string;
        currency: string;
        status: string;
        buyer_name: string;
        buyer_email: string;
      })[]
    >(
      `SELECT
        o.id,
        o.order_number,
        o.buyer_id,
        o.total,
        o.currency,
        o.status,
        u.name AS buyer_name,
        u.email AS buyer_email
       FROM orders o
       JOIN users u ON u.id = o.buyer_id
       WHERE o.id = ?
       FOR UPDATE`,
      [args.orderId]
    );

    const order = orders[0];

    if (!order) {
      throw new Error("Order not found.");
    }

    // Verify amount and currency
    if (
      Number(order.total).toFixed(2) !==
        Number(args.amount).toFixed(2) ||
      order.currency.toUpperCase() !==
        args.currency.toUpperCase()
    ) {
      throw new Error(
        "Payment amount or currency does not match the order."
      );
    }

    // Fetch payment
    const [payments] = await connection.execute<
      (RowDataPacket & {
        id: number;
        status: string;
        gateway_order_id: string | null;
      })[]
    >(
      `SELECT id,status,gateway_order_id
       FROM payments
       WHERE order_id = ? AND provider = ?
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [args.orderId, args.provider]
    );

    const payment = payments[0];

    if (!payment) {
      throw new Error("Payment record not found.");
    }

    if (
      payment.status === "paid" ||
      order.status === "paid" ||
      order.status === "completed"
    ) {
      await connection.commit();
      return { duplicate: true };
    }

    if (
      args.gatewayOrderId &&
      payment.gateway_order_id &&
      args.gatewayOrderId !== payment.gateway_order_id
    ) {
      throw new Error("Gateway order reference mismatch.");
    }

    // Update payment and order
    await connection.execute(
      `UPDATE payments
       SET status='paid',
           provider_payment_id=?,
           provider_reference=?,
           raw_event=?
       WHERE id=?`,
      [
        args.providerPaymentId,
        args.providerPaymentId,
        JSON.stringify(args.rawEvent ?? null),
        payment.id,
      ]
    );

    await connection.execute(
      "UPDATE orders SET status='paid' WHERE id=?",
      [args.orderId]
    );

    // Fetch purchased items
    const [items] = await connection.execute<
      (RowDataPacket & {
        id: number;
        seller_id: number | null;
        product_id: number | null;
        course_id: number | null;
        price: string;
        item_title: string;
      })[]
    >(
      `SELECT id,seller_id,product_id,course_id,price,item_title
       FROM order_items
       WHERE order_id=?`,
      [args.orderId]
    );

    // Seller earnings and platform commission
    const commissionRate = Math.min(
      50,
      Math.max(
        0,
        Number(process.env.PLATFORM_COMMISSION_PERCENT || 10)
      )
    );

    for (const item of items) {
      if (item.seller_id) {
        const gross = Number(item.price);

        const commission = Number(
          (gross * commissionRate / 100).toFixed(2)
        );

        const net = Number(
          (gross - commission).toFixed(2)
        );

        await connection.execute(
          `INSERT IGNORE INTO seller_earnings
           (order_item_id,seller_id,gross_amount,commission_amount,net_amount,currency,status)
           VALUES (?,?,?,?,?,?, 'pending')`,
          [
            item.id,
            item.seller_id,
            gross.toFixed(2),
            commission.toFixed(2),
            net.toFixed(2),
            args.currency.toUpperCase(),
          ]
        );
      }

      // Course enrolment
      if (item.course_id) {
        await connection.execute(
          `INSERT INTO enrollments
           (course_id,student_id,payment_id,status)
           VALUES (?,?,?,'active')
           ON DUPLICATE KEY UPDATE
           payment_id=VALUES(payment_id),
           status='active'`,
          [
            item.course_id,
            order.buyer_id,
            payment.id,
          ]
        );
      }

      // Digital product download entitlement
      if (item.product_id) {
        const [fileRows] = await connection.execute<
          (RowDataPacket & {
            protected_file_key: string | null;
          })[]
        >(
          "SELECT protected_file_key FROM products WHERE id=? LIMIT 1",
          [item.product_id]
        );

        if (fileRows[0]?.protected_file_key) {
          await connection.execute(
            `INSERT INTO downloads
             (order_item_id,user_id,expires_at)
             VALUES (?,?,DATE_ADD(NOW(), INTERVAL 365 DAY))`,
            [item.id, order.buyer_id]
          );
        }
      }
    }

    // Commit payment BEFORE attempting to send email.
    await connection.commit();

    // ORDER CONFIRMATION EMAIL
    const itemList = items
      .map((item) => item.item_title || "Digital purchase")
      .join(", ");

    const escapeHtml = (value: string) =>
      value.replace(/[&<>"']/g, (char) => {
        const entities: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };

        return entities[char] || char;
      });

    const appUrl = (
      process.env.APP_URL || "http://localhost:3000"
    ).replace(/\/$/, "");

    const dashboardUrl = `${appUrl}/dashboard/buyer`;

    const emailHtml = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222;padding:24px;">
        <h2 style="color:#16a34a;">GreenMarket</h2>

        <h2>Order Confirmed!</h2>

        <p>Hello ${escapeHtml(order.buyer_name)},</p>

        <p>
          Thank you for shopping with GreenMarket.
          Your payment has been successfully verified.
        </p>

        <div style="background:#f0fdf4;padding:16px;border-radius:8px;">
          <p><strong>Order Number:</strong> ${escapeHtml(order.order_number)}</p>

          <p><strong>Payment Status:</strong> PAID</p>

          <p><strong>Payment Method:</strong> ${escapeHtml(args.provider.toUpperCase())}</p>

          <p><strong>Amount:</strong> ${escapeHtml(args.currency.toUpperCase())} ${Number(args.amount).toFixed(2)}</p>

          <p><strong>Purchased Items:</strong> ${escapeHtml(itemList)}</p>
        </div>

        <p>
          Your eligible course enrolments and digital download
          entitlements have been updated in your GreenMarket account.
        </p>

        <p style="margin:24px 0;">
          <a
            href="${escapeHtml(dashboardUrl)}"
            style="background:#16a34a;color:white;padding:12px 22px;text-decoration:none;border-radius:6px;"
          >
            View My Orders
          </a>
        </p>

        <p>Thank you for choosing GreenMarket!</p>

        <p style="color:#777;font-size:12px;">
          This is an automatic payment confirmation email.
        </p>
      </div>
    `;

    try {
      if (order.buyer_email) {
        await sendEmail(
          order.buyer_email,
          `GreenMarket Order Confirmed - ${order.order_number}`,
          emailHtml
        );
      } else {
        console.error(
          "Payment confirmation email skipped: buyer email missing."
        );
      }
    } catch (emailError) {
      // Do not undo a successful payment because email failed.
      console.error(
        "Payment confirmation email failed:",
        emailError
      );
    }

    return { duplicate: false };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
