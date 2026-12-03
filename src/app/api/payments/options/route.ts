import { NextResponse } from "next/server";
import { detectBuyerCountry, countryLabel } from "@/lib/payment-country";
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

export async function GET() {
  const buyer = await detectBuyerCountry();
  const gateways = [
    {
      id: "payhere",
      name: "PayHere",
      merchantCountry: (
        process.env.PAYHERE_MERCHANT_COUNTRY || "LK"
      ).toUpperCase(),
      configured: Boolean(
        process.env.PAYHERE_MERCHANT_ID && process.env.PAYHERE_MERCHANT_SECRET,
      ),
      currency: ["LKR", "USD"],
    },
    {
      id: "razorpay",
      name: "Razorpay",
      merchantCountry: (
        process.env.RAZORPAY_MERCHANT_COUNTRY || "IN"
      ).toUpperCase(),
      configured: Boolean(
        process.env.RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET &&
        process.env.RAZORPAY_WEBHOOK_SECRET &&
        ((process.env.RAZORPAY_SANDBOX !== "false" &&
          process.env.RAZORPAY_KEY_ID.startsWith("rzp_test_")) ||
          (process.env.RAZORPAY_SANDBOX === "false" &&
            process.env.RAZORPAY_KEY_ID.startsWith("rzp_live_"))),
      ),
      currency: ["INR"],
    },
    {
      id: "stripe",
      name: "Stripe",
      merchantCountry: (
        process.env.STRIPE_MERCHANT_COUNTRY || ""
      ).toUpperCase(),
      configured:
        stripeSupported.has(
          (process.env.STRIPE_MERCHANT_COUNTRY || "").toUpperCase(),
        ) &&
        Boolean(
          process.env.STRIPE_SECRET_KEY &&
          process.env.STRIPE_WEBHOOK_SECRET &&
          ((process.env.STRIPE_SANDBOX !== "false" &&
            process.env.STRIPE_SECRET_KEY.startsWith("sk_test_")) ||
            (process.env.STRIPE_SANDBOX === "false" &&
              process.env.STRIPE_SECRET_KEY.startsWith("sk_live_"))),
        ),
      currency: ["multiple"],
    },
  ].filter((g) => g.configured);
  const preferred =
    buyer.country === "LK"
      ? "payhere"
      : buyer.country === "IN"
        ? "razorpay"
        : "stripe";
  const available =
    gateways.find((g) => g.id === preferred) ||
    gateways.find((g) => g.id === "stripe") ||
    gateways[0] ||
    null;
  const shownGateways = available ? [available] : [];
  return NextResponse.json({
    buyerCountry: buyer.country,
    buyerCountryName: countryLabel(buyer.country),
    detectionSource: buyer.source,
    provider: available?.id ?? null,
    availableGateways: shownGateways,
    configured: shownGateways.length > 0,
    reason: shownGateways.length
      ? "Showing gateways for which merchant credentials are configured. Buyer IP country is only a routing hint; it does not establish merchant eligibility."
      : "No payment gateway credentials are configured yet.",
    note: "Each gateway must belong to a legally eligible merchant entity. Buyer IP country never overrides merchant-country eligibility.",
  });
}
