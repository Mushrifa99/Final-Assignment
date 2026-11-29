import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { detectBuyerCountry } from "@/lib/payment-country";
import {
  createDatabaseOrder,
  payHereRequestHash,
  setGatewayOrder,
  type CheckoutLine,
  type CustomerDetails,
  type Gateway,
} from "@/lib/payments/core";
export const runtime = "nodejs";

const stripeSupported = new Set([
  "AU",
  "AT",
  "BE",
  "BR",
  "BG",
  "CA",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GI",
  "GR",
  "HK",
  "HU",
  "IE",
  "IT",
  "JP",
  "LV",
  "LI",
  "LT",
  "LU",
  "MY",
  "MT",
  "MX",
  "NL",
  "NZ",
  "NO",
  "PL",
  "PT",
  "RO",
  "SG",
  "SK",
  "SI",
  "ES",
  "SE",
  "CH",
  "TH",
  "AE",
  "GB",
  "US",
]);

function configuredGateway(gateway: Gateway) {
  if (gateway === "payhere")
    return (
      (process.env.PAYHERE_MERCHANT_COUNTRY || "LK").toUpperCase() === "LK" &&
      Boolean(
        process.env.PAYHERE_MERCHANT_ID && process.env.PAYHERE_MERCHANT_SECRET,
      )
    );
  if (gateway === "razorpay")
    return (
      (process.env.RAZORPAY_MERCHANT_COUNTRY || "IN").toUpperCase() === "IN" &&
      Boolean(
        process.env.RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET &&
        process.env.RAZORPAY_WEBHOOK_SECRET &&
        ((process.env.RAZORPAY_SANDBOX !== "false" &&
          process.env.RAZORPAY_KEY_ID.startsWith("rzp_test_")) ||
          (process.env.RAZORPAY_SANDBOX === "false" &&
            process.env.RAZORPAY_KEY_ID.startsWith("rzp_live_"))),
      )
    );
  const country = (process.env.STRIPE_MERCHANT_COUNTRY || "").toUpperCase();
  return (
    stripeSupported.has(country) &&
    Boolean(
      process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_WEBHOOK_SECRET &&
      ((process.env.STRIPE_SANDBOX !== "false" &&
        process.env.STRIPE_SECRET_KEY.startsWith("sk_test_")) ||
        (process.env.STRIPE_SANDBOX === "false" &&
          process.env.STRIPE_SECRET_KEY.startsWith("sk_live_"))),
    )
  );
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Please sign in before checkout." },
      { status: 401 },
    );
  if (!user.roles.includes("buyer") && !user.roles.includes("seller"))
    return NextResponse.json(
      { error: "Buyer or seller access is required." },
      { status: 403 },
    );
  let body: {
    items?: CheckoutLine[];
    provider?: Gateway;
    customer?: CustomerDetails;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid checkout request." },
      { status: 400 },
    );
  }
  const buyerLocation = await detectBuyerCountry();
  const preferred: Gateway =
    buyerLocation.country === "LK"
      ? "payhere"
      : buyerLocation.country === "IN"
        ? "razorpay"
        : "stripe";
  const provider = body.provider || preferred;
  if (
    !["payhere", "razorpay", "stripe"].includes(provider) ||
    !configuredGateway(provider)
  )
    return NextResponse.json(
      {
        error:
          "This payment gateway is not configured for an eligible merchant account.",
      },
      { status: 400 },
    );
  if (
    provider === "payhere" &&
    (!body.customer?.phone?.trim() ||
      !body.customer?.address?.trim() ||
      !body.customer?.city?.trim() ||
      !body.customer?.country?.trim())
  ) {
    return NextResponse.json(
      {
        error:
          "PayHere requires a phone number, billing address, city and country.",
      },
      { status: 400 },
    );
  }
  let createdPaymentId: number | null = null;
  let createdOrderId: number | null = null;
  try {
    const order = await createDatabaseOrder(
      user.id,
      body.items || [],
      provider,
      buyerLocation.country,
    );
    createdPaymentId = order.paymentId;
    createdOrderId = order.orderId;
    const baseUrl = (
      process.env.APP_URL || new URL(request.url).origin
    ).replace(/\/$/, "");
    if (
      process.env.NODE_ENV === "production" &&
      !baseUrl.startsWith("https://")
    )
      throw new Error("APP_URL must use HTTPS in production.");

    if (provider === "payhere") {
      const customer = body.customer!;
      if (!/^[A-Z]{3}$/.test(order.currency)) {
        throw new Error("Invalid currency.");
      }
      const [firstName, ...lastParts] = (customer.name || user.name)
        .trim()
        .split(/\s+/);
      const lastName = lastParts.join(" ") || firstName;
      const merchantId = process.env.PAYHERE_MERCHANT_ID!;
      const amount = order.total.toFixed(2);
      const fields: Record<string, string> = {
        merchant_id: merchantId,
        return_url: `${baseUrl}/order-success?order=${encodeURIComponent(order.orderNumber)}`,
        cancel_url: `${baseUrl}/checkout?cancelled=1&order=${encodeURIComponent(order.orderNumber)}`,
        notify_url: `${baseUrl}/api/payments/webhooks/payhere`,
        first_name: firstName,
        last_name: lastName,
        email: user.email,
        phone: customer.phone.trim(),
        address: customer.address.trim(),
        city: customer.city.trim(),
        country: customer.country.trim(),
        order_id: order.orderNumber,
        items: order.lines
          .map((line) => line.title)
          .join(", ")
          .slice(0, 200),
        currency: order.currency,
        amount,
        hash: payHereRequestHash(
          merchantId,
          order.orderNumber,
          amount,
          order.currency,
          process.env.PAYHERE_MERCHANT_SECRET!,
        ),
      };
      await setGatewayOrder(
        order.paymentId,
        order.orderNumber,
        order.orderNumber,
      );
      return NextResponse.json({
        provider,
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        actionUrl:
          process.env.PAYHERE_SANDBOX === "false"
            ? "https://www.payhere.lk/pay/checkout"
            : "https://sandbox.payhere.lk/pay/checkout",
        formFields: fields,
      });
    }

    if (provider === "razorpay") {
      const keyId = process.env.RAZORPAY_KEY_ID!;
      const keySecret = process.env.RAZORPAY_KEY_SECRET!;
      if (order.currency !== "INR")
        throw new Error(
          "Razorpay requires INR-priced products and services. Add INR pricing before using this gateway.",
        );
      const amount = Math.round(order.total * 100);
      const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount,
          currency: "INR",
          receipt: order.orderNumber,
          notes: {
            greenmarket_order_id: String(order.orderId),
            buyer_id: String(user.id),
          },
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.id)
        throw new Error(
          result.error?.description ||
            "Razorpay could not create the payment order.",
        );
      await setGatewayOrder(order.paymentId, result.id, result.id);
      return NextResponse.json({
        provider,
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        keyId,
        razorpayOrderId: result.id,
        amount,
        currency: "INR",
        name: "GreenMarket",
        description: order.lines
          .map((line) => line.title)
          .join(", ")
          .slice(0, 200),
        prefill: { name: user.name, email: user.email },
      });
    }

    const stripeCountry = (
      process.env.STRIPE_MERCHANT_COUNTRY || ""
    ).toUpperCase();
    if (!stripeSupported.has(stripeCountry))
      throw new Error(
        "Stripe is only enabled when STRIPE_MERCHANT_COUNTRY is a currently supported merchant country.",
      );
    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set(
      "success_url",
      `${baseUrl}/order-success?order=${encodeURIComponent(order.orderNumber)}&session_id={CHECKOUT_SESSION_ID}`,
    );
    params.set(
      "cancel_url",
      `${baseUrl}/checkout?cancelled=1&order=${encodeURIComponent(order.orderNumber)}`,
    );
    params.set("customer_email", user.email);
    params.set("client_reference_id", order.orderNumber);
    params.set("metadata[greenmarket_order_id]", String(order.orderId));
    params.set("metadata[buyer_id]", String(user.id));
    order.lines.forEach((line, index) => {
      params.set(
        `line_items[${index}][price_data][currency]`,
        order.currency.toLowerCase(),
      );
      params.set(
        `line_items[${index}][price_data][product_data][name]`,
        line.title,
      );
      params.set(
        `line_items[${index}][price_data][unit_amount]`,
        String(Math.round(line.price * 100)),
      );
      params.set(`line_items[${index}][quantity]`, "1");
    });
    const response = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params,
      },
    );
    const result = await response.json();
    if (!response.ok || !result.id || !result.url)
      throw new Error(
        result.error?.message ||
          "Stripe could not create the checkout session.",
      );
    await setGatewayOrder(order.paymentId, result.id, result.id);
    return NextResponse.json({
      provider,
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      url: result.url,
    });
  } catch (error) {
    if (createdPaymentId) {
      try {
        await db().execute(
          "UPDATE payments SET status='failed' WHERE id=? AND status<>'paid'",
          [createdPaymentId],
        );
      } catch {
        /* keep original checkout error */
      }
    }
    if (createdOrderId) {
      try {
        await db().execute(
          "UPDATE orders SET status='cancelled' WHERE id=? AND status='pending'",
          [createdOrderId],
        );
      } catch {
        /* keep original checkout error */
      }
    }
    const message =
      error instanceof Error ? error.message : "Unable to start checkout.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
